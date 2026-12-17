import {
  AttendanceRecord,
  CivilWorkEntry,
  ConnectionEntry,
  JcbDieselEntry,
  JcbRunningEntry,
  LedgerEntry,
  PipeLayingEntry,
  Site,
  Worker,
} from '@/types/site';

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateISO(dateISO: string, deltaDays: number): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return getTodayISO();
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateISO;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  try {
    return `${sign}₹${abs.toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    })}`;
  } catch {
    return `${sign}₹${abs.toFixed(0)}`;
  }
}

export function formatNumber(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val) ? String(val) : val.toFixed(decimals).replace(/\.?0+$/, '');
}

export function parsePositiveNumber(text: string): number {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function csvEscape(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface DailyReportPayload {
  site: Site;
  date: string;
  workers: Worker[];
  attendance: AttendanceRecord[];
  civilWorks: CivilWorkEntry[];
  pipeLayings: PipeLayingEntry[];
  connections: ConnectionEntry[];
  jcbRunning: JcbRunningEntry[];
  jcbDiesel: JcbDieselEntry[];
  ledgerDay: LedgerEntry[];
  allSiteLedger: LedgerEntry[];
}

export function buildWhatsAppDailyReport(payload: DailyReportPayload): string {
  const {
    site,
    date,
    workers,
    attendance,
    civilWorks,
    pipeLayings,
    connections,
    jcbRunning,
    jcbDiesel,
    ledgerDay,
    allSiteLedger,
  } = payload;

  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const halfCount = attendance.filter((a) => a.status === 'half').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;
  const manDays = presentCount + halfCount * 0.5;
  const workerMap = new Map(workers.map((w) => [w.id, w]));
  const dailyWages = attendance.reduce((sum, rec) => {
    const w = workerMap.get(rec.workerId);
    if (!w) return sum;
    const mult = rec.status === 'present' ? 1 : rec.status === 'half' ? 0.5 : 0;
    return sum + w.dailyWage * mult;
  }, 0);
  const dailyAdvances = attendance.reduce((sum, rec) => sum + (rec.advancePaid || 0), 0);

  const ccCutting = civilWorks
    .filter((c) => c.category === 'cc_cutting')
    .reduce((s, c) => s + c.meters, 0);
  const ccBreaking = civilWorks
    .filter((c) => c.category === 'cc_breaking')
    .reduce((s, c) => s + c.meters, 0);

  const pipeByDia = new Map<string, number>();
  let totalPipeMeters = 0;
  for (const p of pipeLayings) {
    const key = `${p.diameterLabel} (${p.material})`;
    pipeByDia.set(key, (pipeByDia.get(key) || 0) + p.meters);
    totalPipeMeters += p.meters;
  }

  const connByType = new Map<string, number>();
  let totalConns = 0;
  for (const c of connections) {
    connByType.set(c.connectionType, (connByType.get(c.connectionType) || 0) + c.count);
    totalConns += c.count;
  }

  const jcbHours = jcbRunning.reduce((s, j) => s + j.hours, 0);
  const dieselLiters = jcbDiesel.reduce((s, d) => s + d.liters, 0);
  const dieselAmount = jcbDiesel.reduce((s, d) => s + d.totalAmount, 0);

  const dayCredit = ledgerDay
    .filter((l) => l.type === 'credit')
    .reduce((s, l) => s + l.amount, 0);
  const dayDebit = ledgerDay
    .filter((l) => l.type === 'debit')
    .reduce((s, l) => s + l.amount, 0);

  const totalCredit = allSiteLedger
    .filter((l) => l.type === 'credit')
    .reduce((s, l) => s + l.amount, 0);
  const totalDebit = allSiteLedger
    .filter((l) => l.type === 'debit')
    .reduce((s, l) => s + l.amount, 0);

  const lines: string[] = [
    `*DAILY SITE REPORT - ${site.name.toUpperCase()}*`,
    `Date: ${formatDisplayDate(date)} (${date})`,
    site.location ? `Location: ${site.location}` : '',
    '',
    '*1. ATTENDANCE*',
    `• Present: ${presentCount} | Half: ${halfCount} | Absent: ${absentCount}`,
    `• Total Man-days: ${formatNumber(manDays)} | Est. Wage: ${formatCurrency(dailyWages)}`,
    dailyAdvances > 0 ? `• Advances Paid: ${formatCurrency(dailyAdvances)}` : '',
    '',
    '*2. WORK PROGRESS (METERS & CONNECTIONS)*',
    `• CC Cutting: ${formatNumber(ccCutting)} m`,
    `• CC Breaking: ${formatNumber(ccBreaking)} m`,
    `• Pipe Laying Total: ${formatNumber(totalPipeMeters)} m`,
  ];

  for (const [label, m] of pipeByDia.entries()) {
    lines.push(`   - ${label}: ${formatNumber(m)} m`);
  }

  lines.push(`• Connections Total: ${totalConns} nos`);
  for (const [label, cnt] of connByType.entries()) {
    lines.push(`   - ${label}: ${cnt}`);
  }

  lines.push(
    '',
    '*3. JCB & DIESEL LOG*',
    `• JCB Running Time: ${formatNumber(jcbHours)} hrs`,
    `• Diesel Filled: ${formatNumber(dieselLiters)} L (${formatCurrency(dieselAmount)})`,
    '',
    '*4. ACCOUNTS (CREDITS & DEBITS)*',
    `• Today Credit (+): ${formatCurrency(dayCredit)}`,
    `• Today Debit (-): ${formatCurrency(dayDebit)}`,
    `• Site Net Balance: ${formatCurrency(totalCredit - totalDebit)}`
  );

  return lines.filter((line, idx, arr) => {
    if (line === '' && arr[idx - 1] === '') return false;
    return line !== '' || idx > 0;
  }).join('\n');
}
