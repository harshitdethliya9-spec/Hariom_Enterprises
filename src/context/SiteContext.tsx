import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { firebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import {
  createCloudSnapshot,
  fetchCloudState,
  fetchUserProfile,
  pushCloudState,
  upsertUserProfile,
  UserProfile,
} from '@/storage/cloudSync';
import {
  clearLocalEnvelope,
  createEmptyAppData,
  hasMeaningfulRecords,
  loadLocalEnvelope,
  saveLocalEnvelope,
} from '@/storage/siteStorage';
import {
  AppData,
  AttendanceRecord,
  AttendanceStatus,
  CivilWorkEntry,
  ConnectionEntry,
  JcbDieselEntry,
  JcbMachine,
  JcbRunningEntry,
  LedgerEntry,
  PipeLayingEntry,
  Site,
  Worker,
} from '@/types/site';
import { createId, getTodayISO } from '@/utils/format';

export type SyncStatus = 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface AuthResult {
  error?: string;
}

function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Invalid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please Sign In.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/network-request-failed':
      return 'No internet connection. Please check mobile data or Wi-Fi and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    default:
      return err instanceof Error ? err.message : String(err);
  }
}

interface SiteContextValue {
  loading: boolean;
  authLoading: boolean;
  firebaseConfigured: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  hasPendingChanges: boolean;

  data: AppData;
  activeSite: Site;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  setActiveSiteId: (siteId: string) => void;

  // Auth & Cloud Sync
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (input: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<AuthResult>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  saveCloudSnapshot: (label?: string) => Promise<void>;

  // Site management
  addSite: (input: Omit<Site, 'id' | 'createdAt'>) => string;
  updateSite: (site: Site) => void;
  deleteSite: (siteId: string) => void;

  // Workers & Attendance
  addWorker: (input: Omit<Worker, 'id' | 'siteId'>) => void;
  updateWorker: (worker: Worker) => void;
  deleteWorker: (workerId: string) => void;
  setAttendanceForWorker: (
    workerId: string,
    status: AttendanceStatus,
    overtimeHours?: number,
    advancePaid?: number,
    note?: string
  ) => void;
  markAllPresent: () => void;

  // Civil Work (CC Cutting / CC Breaking)
  addCivilWork: (input: Omit<CivilWorkEntry, 'id' | 'siteId' | 'createdAt'>) => void;
  deleteCivilWork: (id: string) => void;

  // Pipe Laying
  addPipeLaying: (input: Omit<PipeLayingEntry, 'id' | 'siteId' | 'createdAt'>) => void;
  deletePipeLaying: (id: string) => void;

  // Connections
  addConnection: (input: Omit<ConnectionEntry, 'id' | 'siteId' | 'createdAt'>) => void;
  deleteConnection: (id: string) => void;

  // JCB
  addJcbMachine: (input: Omit<JcbMachine, 'id' | 'siteId'>) => string;
  addJcbRunning: (input: Omit<JcbRunningEntry, 'id' | 'siteId' | 'createdAt'>) => void;
  deleteJcbRunning: (id: string) => void;
  addJcbDiesel: (
    input: Omit<JcbDieselEntry, 'id' | 'siteId' | 'createdAt'>,
    alsoRecordLedgerDebit?: boolean
  ) => void;
  deleteJcbDiesel: (id: string) => void;

  // Ledger (Credits & Debits)
  addLedgerEntry: (input: Omit<LedgerEntry, 'id' | 'siteId' | 'createdAt'>) => void;
  deleteLedgerEntry: (id: string) => void;

  // Backup / Reset
  replaceAllData: (nextData: AppData) => void;
  resetToEmptySite: (siteName?: string) => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createEmptyAppData());
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'idle' : 'unconfigured'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);

  const dataRef = useRef<AppData>(data);
  const updatedAtRef = useRef<string>(new Date(0).toISOString());
  const dirtyRef = useRef<boolean>(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userIdRef = useRef<string | undefined>(undefined);

  const pushToCloud = useCallback(async (uid: string, payload: AppData, updatedAt: string) => {
    if (!isFirebaseConfigured) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await pushCloudState(uid, payload, updatedAt);
      const syncedIso = new Date().toISOString();
      dirtyRef.current = false;
      setHasPendingChanges(false);
      setLastSyncedAt(syncedIso);
      setSyncStatus('synced');
      await saveLocalEnvelope({
        userId: uid,
        data: payload,
        updatedAt,
        dirty: false,
        lastSyncedAt: syncedIso,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSyncStatus('offline');
      setSyncError(msg);
    }
  }, []);

  const syncWithCloud = useCallback(
    async (uid: string) => {
      if (!isFirebaseConfigured) return;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const localEnv = await loadLocalEnvelope(uid);
        dataRef.current = localEnv.data;
        updatedAtRef.current = localEnv.updatedAt;
        dirtyRef.current = localEnv.dirty;

        const cloudRow = await fetchCloudState(uid);

        if (localEnv.dirty) {
          await pushToCloud(uid, localEnv.data, localEnv.updatedAt);
          return;
        }

        if (cloudRow) {
          const cloudTime = Date.parse(cloudRow.updated_at) || 0;
          const localTime = Date.parse(localEnv.updatedAt) || 0;
          const localIsEmpty = !hasMeaningfulRecords(localEnv.data);

          if (cloudTime > localTime || localIsEmpty) {
            const syncedIso = new Date().toISOString();
            dataRef.current = cloudRow.data;
            updatedAtRef.current = cloudRow.updated_at;
            dirtyRef.current = false;
            setData(cloudRow.data);
            setHasPendingChanges(false);
            setLastSyncedAt(syncedIso);
            setSyncStatus('synced');
            await saveLocalEnvelope({
              userId: uid,
              data: cloudRow.data,
              updatedAt: cloudRow.updated_at,
              dirty: false,
              lastSyncedAt: syncedIso,
            });
            return;
          }
        }

        if (hasMeaningfulRecords(localEnv.data)) {
          await pushToCloud(uid, localEnv.data, localEnv.updatedAt);
        } else {
          setSyncStatus('synced');
          setLastSyncedAt(localEnv.lastSyncedAt ?? new Date().toISOString());
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSyncStatus('offline');
        setSyncError(msg);
      }
    },
    [pushToCloud]
  );

  // Initialize Firebase Auth state listener
  useEffect(() => {
    let active = true;

    if (!isFirebaseConfigured || !firebaseAuth) {
      loadLocalEnvelope().then((env) => {
        if (!active) return;
        dataRef.current = env.data;
        updatedAtRef.current = env.updatedAt;
        dirtyRef.current = env.dirty;
        setData(env.data);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthLoading(false);

      if (!nextUser) {
        const empty = createEmptyAppData();
        setData(empty);
        dataRef.current = empty;
        dirtyRef.current = false;
        setUserProfile(null);
        setHasPendingChanges(false);
        setLastSyncedAt(null);
        setSyncStatus('idle');
        setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Load local data & trigger Firestore sync whenever authenticated user changes
  useEffect(() => {
    let mounted = true;
    const uid = user?.uid;
    userIdRef.current = uid;

    if (!isFirebaseConfigured || !uid) {
      return;
    }

    loadLocalEnvelope(uid).then(async (env) => {
      if (!mounted) return;
      dataRef.current = env.data;
      updatedAtRef.current = env.updatedAt;
      dirtyRef.current = env.dirty;
      setData(env.data);
      setHasPendingChanges(env.dirty);
      setLastSyncedAt(env.lastSyncedAt ?? null);
      setLoading(false);

      const profile = await fetchUserProfile(uid);
      if (mounted) {
        if (profile) {
          setUserProfile(profile);
        } else {
          const fallbackProfile: UserProfile = {
            id: uid,
            full_name: user?.displayName ?? null,
            phone: null,
            email: user?.email ?? null,
          };
          setUserProfile(fallbackProfile);
          upsertUserProfile({
            id: uid,
            fullName: user?.displayName ?? undefined,
            email: user?.email ?? undefined,
          });
        }
      }

      await syncWithCloud(uid);
    });

    return () => {
      mounted = false;
    };
  }, [user?.uid, user?.displayName, user?.email, syncWithCloud]);

  // Retry pending sync when app comes back to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const uid = userIdRef.current;
      if (state === 'active' && uid && dirtyRef.current) {
        pushToCloud(uid, dataRef.current, updatedAtRef.current);
      }
    });
    return () => sub.remove();
  }, [pushToCloud]);

  const updateData = useCallback(
    (updater: (prev: AppData) => AppData) => {
      setData((prev) => {
        const next = updater(prev);
        const nowIso = new Date().toISOString();
        const uid = userIdRef.current;
        dataRef.current = next;
        updatedAtRef.current = nowIso;
        dirtyRef.current = Boolean(uid && isFirebaseConfigured);
        setHasPendingChanges(Boolean(uid && isFirebaseConfigured));

        saveLocalEnvelope({
          userId: uid,
          data: next,
          updatedAt: nowIso,
          dirty: Boolean(uid && isFirebaseConfigured),
          lastSyncedAt: lastSyncedAt ?? undefined,
        }).catch((err) => console.warn('Local save failed:', err));

        if (uid && isFirebaseConfigured) {
          if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
          }
          syncTimerRef.current = setTimeout(() => {
            pushToCloud(uid, next, nowIso);
          }, 1200);
        }

        return next;
      });
    },
    [lastSyncedAt, pushToCloud]
  );

  const syncNow = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    await syncWithCloud(uid);
  }, [syncWithCloud]);

  const saveCloudSnapshot = useCallback(async (label?: string) => {
    const uid = userIdRef.current;
    if (!uid) {
      throw new Error('Sign in required to save a cloud backup snapshot.');
    }
    await pushCloudState(uid, dataRef.current, updatedAtRef.current);
    await createCloudSnapshot(uid, dataRef.current, label);
    const syncedIso = new Date().toISOString();
    dirtyRef.current = false;
    setHasPendingChanges(false);
    setLastSyncedAt(syncedIso);
    setSyncStatus('synced');
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!firebaseAuth) return { error: 'Cloud backend is not configured yet.' };
    try {
      await signInWithEmailAndPassword(firebaseAuth, email.trim().toLowerCase(), password);
      return {};
    } catch (err) {
      return { error: formatFirebaseAuthError(err) };
    }
  }, []);

  const signUpWithEmail = useCallback(
    async ({
      fullName,
      phone,
      email,
      password,
    }: {
      fullName: string;
      phone: string;
      email: string;
      password: string;
    }): Promise<AuthResult> => {
      if (!firebaseAuth) return { error: 'Cloud backend is not configured yet.' };
      try {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = fullName.trim();
        const cleanPhone = phone.trim();

        const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        await upsertUserProfile({
          id: cred.user.uid,
          fullName: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
        });
        setUserProfile({
          id: cred.user.uid,
          full_name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
        });
        return {};
      } catch (err) {
        return { error: formatFirebaseAuthError(err) };
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    if (!firebaseAuth) return { error: 'Cloud backend is not configured yet.' };
    try {
      await sendPasswordResetEmail(firebaseAuth, email.trim().toLowerCase());
      return {};
    } catch (err) {
      return { error: formatFirebaseAuthError(err) };
    }
  }, []);

  const signOut = useCallback(async () => {
    const uid = userIdRef.current;
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    if (uid && dirtyRef.current && isFirebaseConfigured) {
      try {
        await pushCloudState(uid, dataRef.current, updatedAtRef.current);
      } catch {
        // Proceed with sign out even if offline
      }
    }
    if (uid) {
      await clearLocalEnvelope(uid);
    }
    if (firebaseAuth) {
      await firebaseSignOut(firebaseAuth);
    }
    setUser(null);
    setUserProfile(null);
  }, []);

  const activeSite = useMemo<Site>(() => {
    return data.sites.find((s) => s.id === data.activeSiteId) || data.sites[0];
  }, [data.sites, data.activeSiteId]);

  const setActiveSiteId = useCallback(
    (siteId: string) => {
      updateData((prev) => ({ ...prev, activeSiteId: siteId }));
    },
    [updateData]
  );

  const addSite = useCallback(
    (input: Omit<Site, 'id' | 'createdAt'>) => {
      const id = createId('site');
      const now = new Date().toISOString();
      updateData((prev) => ({
        ...prev,
        activeSiteId: id,
        sites: [{ ...input, id, createdAt: now }, ...prev.sites],
        jcbMachines: [
          ...prev.jcbMachines,
          { id: createId('jcb'), siteId: id, name: 'JCB 3DX #1', hourlyRate: 1100 },
        ],
      }));
      return id;
    },
    [updateData]
  );

  const updateSite = useCallback(
    (site: Site) => {
      updateData((prev) => ({
        ...prev,
        sites: prev.sites.map((s) => (s.id === site.id ? site : s)),
      }));
    },
    [updateData]
  );

  const deleteSite = useCallback(
    (siteId: string) => {
      updateData((prev) => {
        if (prev.sites.length <= 1) return prev;
        const remainingSites = prev.sites.filter((s) => s.id !== siteId);
        const nextActive =
          prev.activeSiteId === siteId ? remainingSites[0].id : prev.activeSiteId;
        return {
          ...prev,
          activeSiteId: nextActive,
          sites: remainingSites,
          workers: prev.workers.filter((x) => x.siteId !== siteId),
          attendance: prev.attendance.filter((x) => x.siteId !== siteId),
          civilWorks: prev.civilWorks.filter((x) => x.siteId !== siteId),
          pipeLayings: prev.pipeLayings.filter((x) => x.siteId !== siteId),
          connections: prev.connections.filter((x) => x.siteId !== siteId),
          jcbMachines: prev.jcbMachines.filter((x) => x.siteId !== siteId),
          jcbRunning: prev.jcbRunning.filter((x) => x.siteId !== siteId),
          jcbDiesel: prev.jcbDiesel.filter((x) => x.siteId !== siteId),
          ledger: prev.ledger.filter((x) => x.siteId !== siteId),
        };
      });
    },
    [updateData]
  );

  const addWorker = useCallback(
    (input: Omit<Worker, 'id' | 'siteId'>) => {
      updateData((prev) => ({
        ...prev,
        workers: [
          { ...input, id: createId('wrk'), siteId: prev.activeSiteId },
          ...prev.workers,
        ],
      }));
    },
    [updateData]
  );

  const updateWorker = useCallback(
    (worker: Worker) => {
      updateData((prev) => ({
        ...prev,
        workers: prev.workers.map((w) => (w.id === worker.id ? worker : w)),
      }));
    },
    [updateData]
  );

  const deleteWorker = useCallback(
    (workerId: string) => {
      updateData((prev) => ({
        ...prev,
        workers: prev.workers.filter((w) => w.id !== workerId),
        attendance: prev.attendance.filter((a) => a.workerId !== workerId),
      }));
    },
    [updateData]
  );

  const setAttendanceForWorker = useCallback(
    (
      workerId: string,
      status: AttendanceStatus,
      overtimeHours?: number,
      advancePaid?: number,
      note?: string
    ) => {
      updateData((prev) => {
        const siteId = prev.activeSiteId;
        const existingIdx = prev.attendance.findIndex(
          (a) => a.siteId === siteId && a.date === selectedDate && a.workerId === workerId
        );
        if (existingIdx >= 0) {
          const existing = prev.attendance[existingIdx];
          const updated: AttendanceRecord = {
            ...existing,
            status,
            overtimeHours: overtimeHours ?? existing.overtimeHours,
            advancePaid: advancePaid ?? existing.advancePaid,
            note: note !== undefined ? note : existing.note,
          };
          const nextList = [...prev.attendance];
          nextList[existingIdx] = updated;
          return { ...prev, attendance: nextList };
        }
        const created: AttendanceRecord = {
          id: createId('att'),
          siteId,
          date: selectedDate,
          workerId,
          status,
          overtimeHours: overtimeHours ?? 0,
          advancePaid: advancePaid ?? 0,
          note,
        };
        return { ...prev, attendance: [created, ...prev.attendance] };
      });
    },
    [selectedDate, updateData]
  );

  const markAllPresent = useCallback(() => {
    updateData((prev) => {
      const siteId = prev.activeSiteId;
      const activeWorkers = prev.workers.filter((w) => w.siteId === siteId && w.active);
      const nextAttendance = [...prev.attendance];

      for (const worker of activeWorkers) {
        const idx = nextAttendance.findIndex(
          (a) => a.siteId === siteId && a.date === selectedDate && a.workerId === worker.id
        );
        if (idx >= 0) {
          nextAttendance[idx] = { ...nextAttendance[idx], status: 'present' };
        } else {
          nextAttendance.push({
            id: createId('att'),
            siteId,
            date: selectedDate,
            workerId: worker.id,
            status: 'present',
            overtimeHours: 0,
            advancePaid: 0,
          });
        }
      }
      return { ...prev, attendance: nextAttendance };
    });
  }, [selectedDate, updateData]);

  const addCivilWork = useCallback(
    (input: Omit<CivilWorkEntry, 'id' | 'siteId' | 'createdAt'>) => {
      updateData((prev) => ({
        ...prev,
        civilWorks: [
          {
            ...input,
            id: createId('cw'),
            siteId: prev.activeSiteId,
            createdAt: new Date().toISOString(),
          },
          ...prev.civilWorks,
        ],
      }));
    },
    [updateData]
  );

  const deleteCivilWork = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        civilWorks: prev.civilWorks.filter((c) => c.id !== id),
      }));
    },
    [updateData]
  );

  const addPipeLaying = useCallback(
    (input: Omit<PipeLayingEntry, 'id' | 'siteId' | 'createdAt'>) => {
      updateData((prev) => ({
        ...prev,
        pipeLayings: [
          {
            ...input,
            id: createId('pl'),
            siteId: prev.activeSiteId,
            createdAt: new Date().toISOString(),
          },
          ...prev.pipeLayings,
        ],
      }));
    },
    [updateData]
  );

  const deletePipeLaying = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        pipeLayings: prev.pipeLayings.filter((p) => p.id !== id),
      }));
    },
    [updateData]
  );

  const addConnection = useCallback(
    (input: Omit<ConnectionEntry, 'id' | 'siteId' | 'createdAt'>) => {
      updateData((prev) => ({
        ...prev,
        connections: [
          {
            ...input,
            id: createId('con'),
            siteId: prev.activeSiteId,
            createdAt: new Date().toISOString(),
          },
          ...prev.connections,
        ],
      }));
    },
    [updateData]
  );

  const deleteConnection = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        connections: prev.connections.filter((c) => c.id !== id),
      }));
    },
    [updateData]
  );

  const addJcbMachine = useCallback(
    (input: Omit<JcbMachine, 'id' | 'siteId'>) => {
      const id = createId('jcb');
      updateData((prev) => ({
        ...prev,
        jcbMachines: [...prev.jcbMachines, { ...input, id, siteId: prev.activeSiteId }],
      }));
      return id;
    },
    [updateData]
  );

  const addJcbRunning = useCallback(
    (input: Omit<JcbRunningEntry, 'id' | 'siteId' | 'createdAt'>) => {
      updateData((prev) => ({
        ...prev,
        jcbRunning: [
          {
            ...input,
            id: createId('jr'),
            siteId: prev.activeSiteId,
            createdAt: new Date().toISOString(),
          },
          ...prev.jcbRunning,
        ],
      }));
    },
    [updateData]
  );

  const deleteJcbRunning = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        jcbRunning: prev.jcbRunning.filter((r) => r.id !== id),
      }));
    },
    [updateData]
  );

  const addJcbDiesel = useCallback(
    (input: Omit<JcbDieselEntry, 'id' | 'siteId' | 'createdAt'>, alsoRecordLedgerDebit = false) => {
      const now = new Date().toISOString();
      updateData((prev) => {
        const siteId = prev.activeSiteId;
        const dieselEntry: JcbDieselEntry = {
          ...input,
          id: createId('jd'),
          siteId,
          createdAt: now,
        };
        const nextLedger = alsoRecordLedgerDebit
          ? [
              {
                id: createId('led'),
                siteId,
                date: input.date,
                type: 'debit' as const,
                category: 'Diesel / Fuel',
                partyName: input.vendorOrSlip || input.machineName,
                amount: input.totalAmount,
                paymentMode: input.paymentMode,
                note: `${input.machineName} - ${input.liters}L @ ₹${input.ratePerLiter}/L`,
                createdAt: now,
              },
              ...prev.ledger,
            ]
          : prev.ledger;

        return {
          ...prev,
          jcbDiesel: [dieselEntry, ...prev.jcbDiesel],
          ledger: nextLedger,
        };
      });
    },
    [updateData]
  );

  const deleteJcbDiesel = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        jcbDiesel: prev.jcbDiesel.filter((d) => d.id !== id),
      }));
    },
    [updateData]
  );

  const addLedgerEntry = useCallback(
    (input: Omit<LedgerEntry, 'id' | 'siteId' | 'createdAt'>) => {
      updateData((prev) => ({
        ...prev,
        ledger: [
          {
            ...input,
            id: createId('led'),
            siteId: prev.activeSiteId,
            createdAt: new Date().toISOString(),
          },
          ...prev.ledger,
        ],
      }));
    },
    [updateData]
  );

  const deleteLedgerEntry = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        ledger: prev.ledger.filter((l) => l.id !== id),
      }));
    },
    [updateData]
  );

  const replaceAllData = useCallback(
    (nextData: AppData) => {
      updateData(() => nextData);
    },
    [updateData]
  );

  const resetToEmptySite = useCallback(
    (siteName?: string) => {
      updateData(() => createEmptyAppData(siteName));
    },
    [updateData]
  );

  const value = useMemo<SiteContextValue>(
    () => ({
      loading,
      authLoading,
      firebaseConfigured: isFirebaseConfigured,
      user,
      userProfile,
      syncStatus,
      syncError,
      lastSyncedAt,
      hasPendingChanges,
      data,
      activeSite,
      selectedDate,
      setSelectedDate,
      setActiveSiteId,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOut,
      syncNow,
      saveCloudSnapshot,
      addSite,
      updateSite,
      deleteSite,
      addWorker,
      updateWorker,
      deleteWorker,
      setAttendanceForWorker,
      markAllPresent,
      addCivilWork,
      deleteCivilWork,
      addPipeLaying,
      deletePipeLaying,
      addConnection,
      deleteConnection,
      addJcbMachine,
      addJcbRunning,
      deleteJcbRunning,
      addJcbDiesel,
      deleteJcbDiesel,
      addLedgerEntry,
      deleteLedgerEntry,
      replaceAllData,
      resetToEmptySite,
    }),
    [
      loading,
      authLoading,
      user,
      userProfile,
      syncStatus,
      syncError,
      lastSyncedAt,
      hasPendingChanges,
      data,
      activeSite,
      selectedDate,
      setActiveSiteId,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOut,
      syncNow,
      saveCloudSnapshot,
      addSite,
      updateSite,
      deleteSite,
      addWorker,
      updateWorker,
      deleteWorker,
      setAttendanceForWorker,
      markAllPresent,
      addCivilWork,
      deleteCivilWork,
      addPipeLaying,
      deletePipeLaying,
      addConnection,
      deleteConnection,
      addJcbMachine,
      addJcbRunning,
      deleteJcbRunning,
      addJcbDiesel,
      deleteJcbDiesel,
      addLedgerEntry,
      deleteLedgerEntry,
      replaceAllData,
      resetToEmptySite,
    ]
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) {
    throw new Error('useSite must be used inside SiteProvider');
  }
  return ctx;
}
