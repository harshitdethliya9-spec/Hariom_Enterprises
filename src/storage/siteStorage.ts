import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { AppData } from '@/types/site';
import { createId, csvEscape, getTodayISO, shiftDateISO } from '@/utils/format';

const STORAGE_KEY = '@hariom_site_manager_v1';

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

export function createSampleAppData(): AppData {
  const today = getTodayISO();
  const yesterday = shiftDateISO(today, -1);
  const nowIso = new Date().toISOString();

  const site1Id = 'site_ward12';
  const site2Id = 'site_sector4';
  const jcb1Id = 'jcb_3dx_1';
  const jcb2Id = 'jcb_3dx_2';

  const w1 = 'wrk_ramu';
  const w2 = 'wrk_suresh';
  const w3 = 'wrk_mahesh';
  const w4 = 'wrk_raju';
  const w5 = 'wrk_vijay';

  return {
    version: 1,
    activeSiteId: site1Id,
    sites: [
      {
        id: site1Id,
        name: 'Ward 12 Pipeline Project',
        location: 'Sector 12, Main Road',
        clientName: 'Municipal Water Board',
        startDate: shiftDateISO(today, -15),
        status: 'active',
        notes: 'HDPE & DI water distribution line + HSC connections',
        createdAt: nowIso,
      },
      {
        id: site2Id,
        name: 'NH-48 Cross Drain & Line',
        location: 'Industrial Phase II',
        clientName: 'PWD Civil Works',
        startDate: shiftDateISO(today, -30),
        status: 'active',
        notes: '200mm & 315mm main line',
        createdAt: nowIso,
      },
    ],
    workers: [
      { id: w1, siteId: site1Id, name: 'Ramu Yadav', role: 'Mason', dailyWage: 750, phone: '9876501001', active: true },
      { id: w2, siteId: site1Id, name: 'Suresh Kumar', role: 'Fitter', dailyWage: 800, phone: '9876501002', active: true },
      { id: w3, siteId: site1Id, name: 'Mahesh Patel', role: 'Helper', dailyWage: 550, phone: '9876501003', active: true },
      { id: w4, siteId: site1Id, name: 'Raju Verma', role: 'Helper', dailyWage: 550, active: true },
      { id: w5, siteId: site1Id, name: 'Vijay Singh', role: 'Plumber', dailyWage: 750, active: true },
      { id: 'wrk_anil', siteId: site2Id, name: 'Anil Sharma', role: 'Supervisor', dailyWage: 950, active: true },
    ],
    attendance: [
      { id: 'att_1', siteId: site1Id, date: today, workerId: w1, status: 'present', overtimeHours: 0, advancePaid: 0 },
      { id: 'att_2', siteId: site1Id, date: today, workerId: w2, status: 'present', overtimeHours: 1, advancePaid: 500 },
      { id: 'att_3', siteId: site1Id, date: today, workerId: w3, status: 'present', overtimeHours: 0, advancePaid: 0 },
      { id: 'att_4', siteId: site1Id, date: today, workerId: w4, status: 'half', overtimeHours: 0, advancePaid: 200 },
      { id: 'att_5', siteId: site1Id, date: today, workerId: w5, status: 'present', overtimeHours: 0, advancePaid: 0 },
      { id: 'att_y1', siteId: site1Id, date: yesterday, workerId: w1, status: 'present', overtimeHours: 0, advancePaid: 0 },
      { id: 'att_y2', siteId: site1Id, date: yesterday, workerId: w2, status: 'present', overtimeHours: 0, advancePaid: 0 },
      { id: 'att_y3', siteId: site1Id, date: yesterday, workerId: w3, status: 'present', overtimeHours: 0, advancePaid: 0 },
    ],
    civilWorks: [
      {
        id: 'cw_1',
        siteId: site1Id,
        date: today,
        category: 'cc_cutting',
        meters: 68,
        chainage: 'CH 120m - 188m',
        note: 'Road edge saw cutting',
        createdAt: nowIso,
      },
      {
        id: 'cw_2',
        siteId: site1Id,
        date: today,
        category: 'cc_breaking',
        meters: 52,
        chainage: 'CH 120m - 172m',
        note: 'Trench concrete breaking',
        createdAt: nowIso,
      },
      {
        id: 'cw_3',
        siteId: site1Id,
        date: yesterday,
        category: 'cc_cutting',
        meters: 55,
        chainage: 'CH 65m - 120m',
        createdAt: nowIso,
      },
    ],
    pipeLayings: [
      {
        id: 'pl_1',
        siteId: site1Id,
        date: today,
        diameterMm: 160,
        diameterLabel: '160 mm',
        material: 'HDPE',
        meters: 48,
        chainage: 'Lane 3',
        note: 'Jointing & pressure check ok',
        createdAt: nowIso,
      },
      {
        id: 'pl_2',
        siteId: site1Id,
        date: today,
        diameterMm: 110,
        diameterLabel: '110 mm',
        material: 'PVC',
        meters: 36,
        chainage: 'Cross Street B',
        createdAt: nowIso,
      },
      {
        id: 'pl_3',
        siteId: site1Id,
        date: yesterday,
        diameterMm: 200,
        diameterLabel: '200 mm',
        material: 'DI',
        meters: 42,
        chainage: 'Main Feeder',
        createdAt: nowIso,
      },
    ],
    connections: [
      {
        id: 'con_1',
        siteId: site1Id,
        date: today,
        connectionType: 'House Service Connection (HSC)',
        diameterLabel: '20 mm / 110 mm',
        count: 9,
        note: 'Lane 3 houses #14-#22',
        createdAt: nowIso,
      },
      {
        id: 'con_2',
        siteId: site1Id,
        date: today,
        connectionType: 'Sluice Valve',
        diameterLabel: '160 mm',
        count: 2,
        note: 'Junction chamber 2',
        createdAt: nowIso,
      },
    ],
    jcbMachines: [
      { id: jcb1Id, siteId: site1Id, name: 'JCB 3DX #1', registrationNo: 'RJ-14-EA-4821', hourlyRate: 1100 },
      { id: jcb2Id, siteId: site2Id, name: 'JCB 3DX #2', registrationNo: 'RJ-14-EA-9910', hourlyRate: 1150 },
    ],
    jcbRunning: [
      {
        id: 'jr_1',
        siteId: site1Id,
        date: today,
        machineId: jcb1Id,
        machineName: 'JCB 3DX #1',
        startHmr: 2410.5,
        endHmr: 2417.0,
        hours: 6.5,
        hourlyRate: 1100,
        operatorName: 'Karan',
        workDescription: 'Trench excavation & backfilling Lane 3',
        createdAt: nowIso,
      },
      {
        id: 'jr_2',
        siteId: site1Id,
        date: yesterday,
        machineId: jcb1Id,
        machineName: 'JCB 3DX #1',
        startHmr: 2403.0,
        endHmr: 2410.5,
        hours: 7.5,
        hourlyRate: 1100,
        operatorName: 'Karan',
        workDescription: 'Main road CC debris shifting',
        createdAt: nowIso,
      },
    ],
    jcbDiesel: [
      {
        id: 'jd_1',
        siteId: site1Id,
        date: today,
        machineId: jcb1Id,
        machineName: 'JCB 3DX #1',
        liters: 45,
        ratePerLiter: 94.5,
        totalAmount: 4252.5,
        hmrAtFill: 2412.0,
        paymentMode: 'Cash',
        vendorOrSlip: 'HP Pump #402',
        createdAt: nowIso,
      },
    ],
    ledger: [
      {
        id: 'led_1',
        siteId: site1Id,
        date: yesterday,
        type: 'credit',
        category: 'Owner / Office Advance',
        partyName: 'Hariom Head Office',
        amount: 50000,
        paymentMode: 'Bank',
        note: 'Weekly site working fund',
        createdAt: nowIso,
      },
      {
        id: 'led_2',
        siteId: site1Id,
        date: today,
        type: 'debit',
        category: 'Diesel / Fuel',
        partyName: 'HP Highway Pump',
        amount: 4252.5,
        paymentMode: 'Cash',
        note: 'JCB 45L diesel slip #402',
        createdAt: nowIso,
      },
      {
        id: 'led_3',
        siteId: site1Id,
        date: today,
        type: 'debit',
        category: 'Pipes & Fittings',
        partyName: 'Shree Balaji Hardware',
        amount: 6850,
        paymentMode: 'UPI',
        note: 'Saddle clamps, elbows & GI couplers',
        createdAt: nowIso,
      },
      {
        id: 'led_4',
        siteId: site1Id,
        date: today,
        type: 'credit',
        category: 'Client Bill Payment',
        partyName: 'Municipal Running Bill #1',
        amount: 25000,
        paymentMode: 'Bank',
        note: 'Part payment cleared',
        createdAt: nowIso,
      },
    ],
  };
}

export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createSampleAppData();
      await saveAppData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || !Array.isArray(parsed.sites) || parsed.sites.length === 0) {
      const fallback = createSampleAppData();
      await saveAppData(fallback);
      return fallback;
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
  } catch (err) {
    console.warn('Failed to load site data, using empty state:', err);
    return createEmptyAppData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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
