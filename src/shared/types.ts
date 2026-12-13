export type UserRole = 'super_admin' | 'custodian' | 'scanner' | 'guest';

export type ItemStatus =
  | 'Available'
  | 'In Use'
  | 'Needs Maintenance'
  | 'Broken'
  | 'Missing';

export const ITEM_STATUSES: ItemStatus[] = [
  'Available',
  'In Use',
  'Needs Maintenance',
  'Broken',
  'Missing',
];

export const ATTENTION_STATUSES: ItemStatus[] = [
  'Needs Maintenance',
  'Broken',
  'Missing',
];

export const ITEM_CATEGORIES = [
  'Electronics',
  'Furniture',
  'IT Equipment',
  'Lab Equipment',
  'Office Equipment',
] as const;

export interface SchoolYear {
  id: string;
  name: string;
  semester: string;
  is_current: boolean;
  start_date: string;
  end_date: string;
}

export interface Person {
  id: string;
  full_name: string;
  email: string;
  role: 'super_admin' | 'custodian';
  is_active: boolean;
  has_password?: boolean;
  last_login_at?: string | null;
}

export interface Room {
  id: string;
  school_year_id: string;
  person_in_charge_id: string;
  name: string;
  building: string;
}

export interface Item {
  id: string;
  room_id: string;
  code: string;
  name: string;
  category: string;
  serial_number: string;
  quantity: number;
  image_url?: string;
  status: ItemStatus;
  notes: string;
  qr_code_value: string;
  updated_at: string;
}

export interface StatusLog {
  id: string;
  item_id: string;
  changed_by_id: string;
  changed_by_name: string;
  old_status: ItemStatus | null;
  new_status: ItemStatus;
  timestamp: string;
  notes: string;
}

export type FeedbackType = 'problem' | 'feedback';
export type FeedbackStatus = 'Open' | 'In Review' | 'Resolved';

export const FEEDBACK_STATUSES: FeedbackStatus[] = ['Open', 'In Review', 'Resolved'];

export interface FeedbackReport {
  id: string;
  type: FeedbackType;
  subject: string;
  message: string;
  room_id?: string;
  item_code?: string;
  reporter_name: string;
  reporter_contact?: string;
  reporter_role: UserRole;
  submitted_by_id?: string;
  status: FeedbackStatus;
  admin_note?: string;
  created_at: string;
  updated_at: string;
}

export interface RoomMarkDatabase {
  school_years: SchoolYear[];
  persons: Person[];
  rooms: Room[];
  items: Item[];
  status_logs: StatusLog[];
  feedback_reports: FeedbackReport[];
}

export interface ActiveActor {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface InventoryHealthSummary {
  total: number;
  itemRecords?: number;
  available: number;
  inUse: number;
  needsMaintenance: number;
  broken: number;
  missing: number;
  needsAttention: number;
  operationalRate: number;
}
