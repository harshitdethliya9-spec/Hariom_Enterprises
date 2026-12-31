import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { AppData } from '@/types/site';
import { createId, csvEscape, getTodayISO } from '@/utils/format';

const LEGACY_STORAGE_KEY = '@hariom_site_manager_v1';
const ENVELOPE_KEY_PREFIX = '@hariom_site_cloud_v2_';

export interface LocalEnvelope {
  userId?: string;
  data: AppData;
  updatedAt: string;
  dirty: boolean;
  lastSyncedAt?: string;
}

export function hasMeaningfulRecords(data: AppData): boolean {
  return (
    data.sites.length > 1 ||
    data.workers.length > 0 ||
    data.attendance.length > 0 ||
    data.civilWorks.length > 0 ||
    data.pipeLayings.length > 0 ||
    data.connections.length > 0 ||
    data.jcbRunning.length > 0 ||
    data.jcbDiesel.length > 0 ||
    data.ledger.length > 0
  );
}

export function createEmptyAppData(siteName = 'My Construction Site'): AppData {
  const today = getTodayISO();
  const siteId = createId('site');
  const jcbId = createId('jcb');
  return {
    version: 1,
    activeSiteId: siteId,
    sites: [
      {
        id: siteId,
        name: siteName,
        location: 'Main Site',
        clientName: 'Hariom Enterprises',
        startDate: today,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
    ],
    workers: [],
    attendance: [],
    civilWorks: [],
    pipeLayings: [],
    connections: [],
    jcbMachines: [
      {
        id: jcbId,
        siteId,
        name: 'JCB 3DX #1',
        hourlyRate: 1100,
      },
    ],
    jcbRunning: [],
    jcbDiesel: [],
    ledger: [],
  };
}

function envelopeKey(userId?: string): string {
  return `${ENVELOPE_KEY_PREFIX}${userId || 'local'}`;
}

function normalizeParsedAppData(parsed: Partial<AppData> | null | undefined): AppData | null {
  if (!parsed || !Array.isArray(parsed.sites) || parsed.sites.length === 0) {
    return null;
  }
  return {
    version: parsed.version ?? 1,
    activeSiteId: parsed.activeSiteId || parsed.sites[0].id,
    sites: parsed.sites,
    workers: parsed.workers ?? [],
    attendance: parsed.attendance ?? [],
    civilWorks: parsed.civilWorks ?? [],
    pipeLayings: parsed.pipeLayings ?? [],
    connections: parsed.connections ?? [],
    jcbMachines: parsed.jcbMachines ?? [],
    jcbRunning: parsed.jcbRunning ?? [],
    jcbDiesel: parsed.jcbDiesel ?? [],
    ledger: parsed.ledger ?? [],
  };
}

export async function loadLocalEnvelope(userId?: string): Promise<LocalEnvelope> {
  try {
    const raw = await AsyncStorage.getItem(envelopeKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalEnvelope>;
      const normalized = normalizeParsedAppData(parsed.data);
      if (normalized) {
        return {
          userId,
          data: normalized,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          dirty: Boolean(parsed.dirty),
          lastSyncedAt: parsed.lastSyncedAt,
        };
      }
    }

    // One-time migration from legacy v1 storage if user had existing real entries
    if (userId) {
      const legacyRaw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyData = normalizeParsedAppData(JSON.parse(legacyRaw) as Partial<AppData>);
        if (legacyData && hasMeaningfulRecords(legacyData)) {
          // Only migrate if it wasn't the untouched default sample site
          const isUntouchedSample =
            legacyData.sites.some((s) => s.id === 'site_ward12') &&
            legacyData.workers.length === 6 &&
            legacyData.ledger.length === 4;
          if (!isUntouchedSample) {
            const migrated: LocalEnvelope = {
              userId,
              data: legacyData,
              updatedAt: new Date().toISOString(),
              dirty: true,
            };
            await saveLocalEnvelope(migrated);
            await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
            return migrated;
          }
        }
      }
    }
  } catch (err) {
    console.warn('Failed to load local site data:', err);
  }

  return {
    userId,
    data: createEmptyAppData(),
    updatedAt: new Date(0).toISOString(),
    dirty: false,
  };
}

export async function saveLocalEnvelope(envelope: LocalEnvelope): Promise<void> {
  await AsyncStorage.setItem(envelopeKey(envelope.userId), JSON.stringify(envelope));
}

export async function clearLocalEnvelope(userId?: string): Promise<void> {
  await AsyncStorage.removeItem(envelopeKey(userId));
}

export async function loadAppData(): Promise<AppData> {
  const env = await loadLocalEnvelope();
  return env.data;
}

export async function saveAppData(data: AppData): Promise<void> {
  await saveLocalEnvelope({
    data,
    updatedAt: new Date().toISOString(),
    dirty: false,
  });
}

async function shareTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, filename);
  if (file.exists) {
    file.delete();
  }
  file.create();
  await file.write(content);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error(`File saved to ${file.uri}, but sharing is unavailable on this device.`);
  }
  await Sharing.shareAsync(file.uri, {
    dialogTitle: `Export ${filename}`,
    mimeType,
  });
}

export async function exportFullBackupJson(data: AppData): Promise<void> {
  const filename = `hariom-site-backup-${getTodayISO()}.json`;
  await shareTextFile(filename, JSON.stringify(data, null, 2), 'application/json');
}

export async function pickAndParseBackupJson(): Promise<AppData | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.length) {
    return null;
  }
  const asset = res.assets[0];
  let text = '';
  if (Platform.OS === 'web' && asset.file) {
    text = await asset.file.text();
  } else {
    const file = new File(asset.uri);
    text = await file.text();
  }
  const parsed = JSON.parse(text) as Partial<AppData>;
  if (!parsed || !Array.isArray(parsed.sites) || parsed.sites.length === 0) {
    throw new Error('Invalid backup file: missing sites data.');
  }
  return {
    version: parsed.version ?? 1,
    activeSiteId: parsed.activeSiteId || parsed.sites[0].id,
    sites: parsed.sites,
    workers: parsed.workers ?? [],
    attendance: parsed.attendance ?? [],
    civilWorks: parsed.civilWorks ?? [],
    pipeLayings: parsed.pipeLayings ?? [],
    connections: parsed.connections ?? [],
    jcbMachines: parsed.jcbMachines ?? [],
    jcbRunning: parsed.jcbRunning ?? [],
    jcbDiesel: parsed.jcbDiesel ?? [],
    ledger: parsed.ledger ?? [],
  };
}

export async function exportSiteCsvReport(data: AppData, siteId: string): Promise<void> {
  const site = data.sites.find((s) => s.id === siteId);
  const siteName = site?.name || 'Site';
  const workerMap = new Map(data.workers.map((w) => [w.id, w]));

  const rows: string[] = [];
  rows.push(['SECTION', 'DATE', 'ITEM / NAME', 'CATEGORY / ROLE', 'QTY / HOURS / STATUS', 'UNIT / MODE', 'AMOUNT (INR)', 'NOTES'].map(csvEscape).join(','));

  for (const a of data.attendance.filter((x) => x.siteId === siteId)) {
    const w = workerMap.get(a.workerId);
    const mult = a.status === 'present' ? 1 : a.status === 'half' ? 0.5 : 0;
    const wage = (w?.dailyWage ?? 0) * mult;
    rows.push(
      [
        'ATTENDANCE',
        a.date,
        w?.name || a.workerId,
        w?.role || '',
        a.status.toUpperCase(),
        `OT:${a.overtimeHours}h / Adv:${a.advancePaid}`,
        wage.toFixed(2),
        a.note || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  for (const cw of data.civilWorks.filter((x) => x.siteId === siteId)) {
    rows.push(
      [
        'CIVIL_WORK',
        cw.date,
        cw.category === 'cc_cutting' ? 'CC Cutting' : 'CC Breaking',
        cw.chainage || '',
        cw.meters,
        'meters',
        '',
        cw.note || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  for (const pl of data.pipeLayings.filter((x) => x.siteId === siteId)) {
    rows.push(
      [
        'PIPE_LAYING',
        pl.date,
        `${pl.diameterLabel} Pipe`,
        pl.material,
        pl.meters,
        'meters',
        '',
        [pl.chainage, pl.note].filter(Boolean).join(' | '),
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  for (const cn of data.connections.filter((x) => x.siteId === siteId)) {
    rows.push(
      [
        'CONNECTIONS',
        cn.date,
        cn.connectionType,
        cn.diameterLabel || '',
        cn.count,
        'nos',
        '',
        cn.note || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  for (const jr of data.jcbRunning.filter((x) => x.siteId === siteId)) {
    rows.push(
      [
        'JCB_RUNNING',
        jr.date,
        jr.machineName,
        jr.operatorName || '',
        jr.hours,
        `hrs (HMR ${jr.startHmr ?? '-'} -> ${jr.endHmr ?? '-'})`,
        (jr.hours * jr.hourlyRate).toFixed(2),
        jr.workDescription || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  for (const jd of data.jcbDiesel.filter((x) => x.siteId === siteId)) {
    rows.push(
      [
        'JCB_DIESEL',
        jd.date,
        jd.machineName,
        jd.vendorOrSlip || '',
        jd.liters,
        `L @ ${jd.ratePerLiter}/L (${jd.paymentMode})`,
        jd.totalAmount.toFixed(2),
        jd.hmrAtFill !== undefined ? `HMR: ${jd.hmrAtFill}` : '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  for (const le of data.ledger.filter((x) => x.siteId === siteId)) {
    rows.push(
      [
        le.type === 'credit' ? 'LEDGER_CREDIT' : 'LEDGER_DEBIT',
        le.date,
        le.partyName,
        le.category,
        le.type.toUpperCase(),
        le.paymentMode,
        le.type === 'credit' ? le.amount.toFixed(2) : (-le.amount).toFixed(2),
        le.note || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  const slug = siteName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
  const filename = `${slug || 'site'}-report-${getTodayISO()}.csv`;
  await shareTextFile(filename, rows.join('\n'), 'text/csv');
}
