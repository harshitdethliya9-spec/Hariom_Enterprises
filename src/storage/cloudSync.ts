import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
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
  if (!supabase) return;
  const { error } = await supabase.from('profiles').upsert(
    {
      id: profile.id,
      full_name: profile.fullName ?? null,
      phone: profile.phone ?? null,
      email: profile.email ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.warn('Profile sync warning:', error.message);
  }
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, email')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('Fetch profile warning:', error.message);
    return null;
  }
  return data;
}

export async function fetchCloudState(userId: string): Promise<CloudStateRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('site_cloud_state')
    .select('user_id, data, updated_at, device_label')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;
  const normalized = normalizeAppData(data.data as Partial<AppData>);
  if (!normalized) return null;

  return {
    user_id: data.user_id,
    data: normalized,
    updated_at: data.updated_at,
    device_label: data.device_label,
  };
}

export async function pushCloudState(
  userId: string,
  appData: AppData,
  updatedAt: string
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { error } = await supabase.from('site_cloud_state').upsert(
    {
      user_id: userId,
      data: appData,
      updated_at: updatedAt,
      device_label: `${Platform.OS}-app`,
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    throw new Error(error.message);
  }
}

export async function createCloudSnapshot(
  userId: string,
  appData: AppData,
  label = 'Manual Cloud Backup'
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { error } = await supabase.from('site_backup_snapshots').insert({
    user_id: userId,
    label,
    data: appData,
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function listCloudSnapshots(userId: string): Promise<CloudSnapshotRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('site_backup_snapshots')
    .select('id, label, data, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []).flatMap((row) => {
    const normalized = normalizeAppData(row.data as Partial<AppData>);
    if (!normalized) return [];
    return [
      {
        id: row.id as string,
        label: row.label as string,
        data: normalized,
        created_at: row.created_at as string,
      },
    ];
  });
}
