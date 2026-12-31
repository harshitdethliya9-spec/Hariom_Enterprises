import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { firestoreDb } from '@/lib/firebase';
import { AppData } from '@/types/site';

export interface CloudStateRow {
  user_id: string;
  data: AppData;
  updated_at: string;
  device_label?: string | null;
}

export interface CloudSnapshotRow {
  id: string;
  label: string;
  data: AppData;
  created_at: string;
}

export interface UserProfile {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function normalizeAppData(raw: Partial<AppData> | null | undefined): AppData | null {
  if (!raw || !Array.isArray(raw.sites) || raw.sites.length === 0) {
    return null;
  }
  return {
    version: raw.version ?? 1,
    activeSiteId: raw.activeSiteId || raw.sites[0].id,
    sites: raw.sites,
    workers: raw.workers ?? [],
    attendance: raw.attendance ?? [],
    civilWorks: raw.civilWorks ?? [],
    pipeLayings: raw.pipeLayings ?? [],
    connections: raw.connections ?? [],
    jcbMachines: raw.jcbMachines ?? [],
    jcbRunning: raw.jcbRunning ?? [],
    jcbDiesel: raw.jcbDiesel ?? [],
    ledger: raw.ledger ?? [],
  };
}

export async function upsertUserProfile(profile: {
  id: string;
  fullName?: string;
  phone?: string;
  email?: string;
}): Promise<void> {
  if (!firestoreDb) return;
  try {
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (profile.fullName) payload.full_name = profile.fullName;
    if (profile.phone) payload.phone = profile.phone;
    if (profile.email) payload.email = profile.email;

    await setDoc(doc(firestoreDb, 'users', profile.id), payload, { merge: true });
  } catch (err) {
    console.warn('Profile sync warning:', err);
  }
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!firestoreDb) return null;
  try {
    const snap = await getDoc(doc(firestoreDb, 'users', userId));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<UserProfile>;
    return {
      id: userId,
      full_name: d.full_name ?? null,
      phone: d.phone ?? null,
      email: d.email ?? null,
    };
  } catch (err) {
    console.warn('Fetch profile warning:', err);
    return null;
  }
}

export async function fetchCloudState(userId: string): Promise<CloudStateRow | null> {
  if (!firestoreDb) return null;
  const snap = await getDoc(doc(firestoreDb, 'users', userId, 'app', 'cloud_state'));
  if (!snap.exists()) return null;
  const raw = snap.data() as {
    data?: Partial<AppData>;
    updated_at?: string;
    device_label?: string;
  };
  const normalized = normalizeAppData(raw.data);
  if (!normalized) return null;

  return {
    user_id: userId,
    data: normalized,
    updated_at: raw.updated_at || new Date().toISOString(),
    device_label: raw.device_label ?? null,
  };
}

export async function pushCloudState(
  userId: string,
  appData: AppData,
  updatedAt: string
): Promise<void> {
  if (!firestoreDb) {
    throw new Error('Firebase is not configured.');
  }
  await setDoc(doc(firestoreDb, 'users', userId, 'app', 'cloud_state'), {
    data: stripUndefined(appData),
    updated_at: updatedAt,
    device_label: `${Platform.OS}-app`,
  });
}

export async function createCloudSnapshot(
  userId: string,
  appData: AppData,
  label = 'Manual Cloud Backup'
): Promise<void> {
  if (!firestoreDb) {
    throw new Error('Firebase is not configured.');
  }
  await addDoc(collection(firestoreDb, 'users', userId, 'snapshots'), {
    label,
    data: stripUndefined(appData),
    created_at: new Date().toISOString(),
  });
}

export async function listCloudSnapshots(userId: string): Promise<CloudSnapshotRow[]> {
  if (!firestoreDb) return [];
  const q = query(
    collection(firestoreDb, 'users', userId, 'snapshots'),
    orderBy('created_at', 'desc'),
    limit(10)
  );
  const snap = await getDocs(q);
  const rows: CloudSnapshotRow[] = [];
  snap.forEach((docSnap) => {
    const raw = docSnap.data() as {
      label?: string;
      data?: Partial<AppData>;
      created_at?: string;
    };
    const normalized = normalizeAppData(raw.data);
    if (!normalized) return;
    rows.push({
      id: docSnap.id,
      label: raw.label || 'Backup Snapshot',
      data: normalized,
      created_at: raw.created_at || new Date().toISOString(),
    });
  });
  return rows;
}
