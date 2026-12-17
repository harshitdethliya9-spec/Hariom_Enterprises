export type AttendanceStatus = 'present' | 'half' | 'absent';

export type WorkerRole =
  | 'Mason'
  | 'Helper'
  | 'Fitter'
  | 'Plumber'
  | 'Operator'
  | 'Supervisor'
  | 'Welder'
  | 'Other';

export type PipeMaterial = 'HDPE' | 'DI' | 'PVC' | 'GI' | 'RCC' | 'OPVC' | 'Other';

export type LedgerType = 'credit' | 'debit';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank' | 'Cheque';

export interface Site {
  id: string;
  name: string;
  location: string;
  clientName: string;
  startDate: string; // YYYY-MM-DD
  status: 'active' | 'completed';
  notes?: string;
  createdAt: string;
}

export interface Worker {
  id: string;
  siteId: string;
  name: string;
  role: WorkerRole;
  dailyWage: number;
  phone?: string;
  active: boolean;
}

export interface AttendanceRecord {
  id: string;
  siteId: string;
  date: string; // YYYY-MM-DD
  workerId: string;
  status: AttendanceStatus;
  overtimeHours: number;
  advancePaid: number;
  note?: string;
}

export interface CivilWorkEntry {
  id: string;
  siteId: string;
  date: string;
  category: 'cc_cutting' | 'cc_breaking';
  meters: number;
  chainage?: string;
  note?: string;
  createdAt: string;
}

export interface PipeLayingEntry {
  id: string;
  siteId: string;
  date: string;
  diameterMm: number;
  diameterLabel: string; // e.g., "160 mm" or custom label
  material: PipeMaterial;
  meters: number;
  chainage?: string;
  note?: string;
  createdAt: string;
}

export interface ConnectionEntry {
  id: string;
  siteId: string;
  date: string;
  connectionType: string;
  diameterLabel?: string;
  count: number;
  note?: string;
  createdAt: string;
}

export interface JcbMachine {
  id: string;
  siteId: string;
  name: string; // e.g., "JCB 3DX #1"
  registrationNo?: string;
  hourlyRate: number;
}

export interface JcbRunningEntry {
  id: string;
  siteId: string;
  date: string;
  machineId: string;
  machineName: string;
  startHmr?: number;
  endHmr?: number;
  hours: number;
  hourlyRate: number;
  operatorName?: string;
  workDescription?: string;
  createdAt: string;
}

export interface JcbDieselEntry {
  id: string;
  siteId: string;
  date: string;
  machineId: string;
  machineName: string;
  liters: number;
  ratePerLiter: number;
  totalAmount: number;
  hmrAtFill?: number;
  paymentMode: PaymentMode;
  vendorOrSlip?: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  siteId: string;
  date: string;
  type: LedgerType;
  category: string;
  partyName: string;
  amount: number;
  paymentMode: PaymentMode;
  note?: string;
  createdAt: string;
}

export interface AppData {
  version: number;
  activeSiteId: string;
  sites: Site[];
  workers: Worker[];
  attendance: AttendanceRecord[];
  civilWorks: CivilWorkEntry[];
  pipeLayings: PipeLayingEntry[];
  connections: ConnectionEntry[];
  jcbMachines: JcbMachine[];
  jcbRunning: JcbRunningEntry[];
  jcbDiesel: JcbDieselEntry[];
  ledger: LedgerEntry[];
}

export const WORKER_ROLES: WorkerRole[] = [
  'Mason',
  'Helper',
  'Fitter',
  'Plumber',
  'Operator',
  'Supervisor',
  'Welder',
  'Other',
];

export const PIPE_DIAMETERS_MM: number[] = [63, 75, 90, 110, 140, 160, 200, 250, 315, 400, 500, 600];

export const PIPE_MATERIALS: PipeMaterial[] = ['HDPE', 'DI', 'PVC', 'GI', 'RCC', 'OPVC', 'Other'];

export const CONNECTION_TYPES: string[] = [
  'House Service Connection (HSC)',
  'Sluice Valve',
  'Air Valve',
  'Tee / Junction',
  'Reducer / Coupling',
  'Ferrule / Saddle',
  'End Cap / Chamber',
  'Hydrant',
  'Other',
];

export const CREDIT_CATEGORIES: string[] = [
  'Client Bill Payment',
  'Owner / Office Advance',
  'Cash Received',
  'Material Refund',
  'Other Credit',
];

export const DEBIT_CATEGORIES: string[] = [
  'Labour Wage / Advance',
  'Diesel / Fuel',
  'JCB / Machine Rent',
  'Pipes & Fittings',
  'Cement / Sand / Aggregate',
  'Hardware & Tools',
  'Transport / Freight',
  'Food / Site Misc',
  'Other Expense',
];

export const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Bank', 'Cheque'];
