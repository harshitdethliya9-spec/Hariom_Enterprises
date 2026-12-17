import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
import {
  createEmptyAppData,
  createSampleAppData,
  loadAppData,
  saveAppData,
} from '@/storage/siteStorage';
import { createId, getTodayISO } from '@/utils/format';

interface SiteContextValue {
  loading: boolean;
  data: AppData;
  activeSite: Site;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  setActiveSiteId: (siteId: string) => void;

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
  resetToSampleData: () => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createEmptyAppData());
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());

  useEffect(() => {
    let mounted = true;
    loadAppData().then((loaded) => {
      if (mounted) {
        setData(loaded);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      saveAppData(next).catch((err) => console.warn('Save failed:', err));
      return next;
    });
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

  const resetToSampleData = useCallback(() => {
    updateData(() => createSampleAppData());
  }, [updateData]);

  const value = useMemo<SiteContextValue>(
    () => ({
      loading,
      data,
      activeSite,
      selectedDate,
      setSelectedDate,
      setActiveSiteId,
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
      resetToSampleData,
    }),
    [
      loading,
      data,
      activeSite,
      selectedDate,
      setActiveSiteId,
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
      resetToSampleData,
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
