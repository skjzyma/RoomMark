import {
  ATTENTION_STATUSES,
  FEEDBACK_STATUSES,
  ITEM_STATUSES,
  type ActiveActor,
  type FeedbackReport,
  type FeedbackStatus,
  type FeedbackType,
  type InventoryHealthSummary,
  type Item,
  type ItemStatus,
  type Person,
  type Room,
  type SchoolYear,
} from './types';

export function isAttentionStatus(status: ItemStatus): boolean {
  return ATTENTION_STATUSES.includes(status);
}

export function isValidItemStatus(status: string): status is ItemStatus {
  return (ITEM_STATUSES as string[]).includes(status);
}

export function canManageStructure(actor: ActiveActor, schoolYear?: SchoolYear): boolean {
  if (actor.role !== 'super_admin') {
    return false;
  }
  if (schoolYear && !schoolYear.is_current) {
    return false;
  }
  return true;
}

export function canCreateRoom(actor: ActiveActor, schoolYear?: SchoolYear): boolean {
  if (schoolYear && !schoolYear.is_current) {
    return false;
  }
  return actor.role === 'super_admin' || actor.role === 'custodian';
}

export function canManageRoom(
  actor: ActiveActor,
  room: Room | undefined,
  schoolYear?: SchoolYear,
): boolean {
  if (!room) {
    return false;
  }
  if (schoolYear && !schoolYear.is_current) {
    return false;
  }
  if (actor.role === 'super_admin') {
    return true;
  }
  if (actor.role === 'custodian') {
    return room.person_in_charge_id === actor.id;
  }
  return false;
}

export function canViewRoom(actor: ActiveActor, room: Room): boolean {
  if (actor.role === 'super_admin' || actor.role === 'guest') {
    return true;
  }
  if (actor.role === 'custodian') {
    return room.person_in_charge_id === actor.id;
  }
  // General scanner can view scanned item details, but room management list is restricted
  return false;
}

export function canEditItemStatus(
  actor: ActiveActor,
  room: Room | undefined,
  schoolYear?: SchoolYear,
): boolean {
  if (!room) {
    return false;
  }
  if (schoolYear && !schoolYear.is_current) {
    return false;
  }
  if (actor.role === 'super_admin') {
    return true;
  }
  if (actor.role === 'custodian') {
    return room.person_in_charge_id === actor.id;
  }
  return false;
}

export const MAX_ITEM_QUANTITY = 100000;

export function normalizeItemQuantity(value: unknown): number {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_ITEM_QUANTITY) {
    return value;
  }
  return 1;
}

export function validateItemQuantity(
  value: unknown,
): { valid: true; value: number } | { valid: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { valid: false, error: 'Quantity is required.' };
  }
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^-?\d+$/.test(value.trim())
        ? Number.parseInt(value.trim(), 10)
        : Number.NaN;
  if (!Number.isInteger(num) || num < 0 || num > MAX_ITEM_QUANTITY) {
    return {
      valid: false,
      error: `Quantity must be a whole number between 0 and ${MAX_ITEM_QUANTITY.toLocaleString()}.`,
    };
  }
  return { valid: true, value: num };
}

export function isSafeItemImageUrl(url: string | undefined | null): boolean {
  if (!url) {
    return true;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return true;
  }
  return /^\/api\/uploads\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|gif)$/.test(trimmed);
}

export function canManageItem(
  actor: ActiveActor,
  room: Room | undefined,
  schoolYear?: SchoolYear,
): boolean {
  if (!room) {
    return false;
  }
  if (schoolYear && !schoolYear.is_current) {
    return false;
  }
  if (actor.role === 'super_admin') {
    return true;
  }
  if (actor.role === 'custodian') {
    return room.person_in_charge_id === actor.id;
  }
  return false;
}

export function canAddItemToRoom(
  actor: ActiveActor,
  room: Room | undefined,
  schoolYear?: SchoolYear,
): boolean {
  return canManageItem(actor, room, schoolYear);
}

export function canActorAddItemsInRooms(
  actor: ActiveActor,
  rooms: Room[],
  schoolYear?: SchoolYear,
): boolean {
  if (schoolYear && !schoolYear.is_current) {
    return false;
  }
  if (actor.role === 'super_admin') {
    return true;
  }
  if (actor.role === 'custodian') {
    return rooms.some((r) => r.person_in_charge_id === actor.id);
  }
  return false;
}

export function computeInventoryHealth(items: Item[]): InventoryHealthSummary {
  let available = 0;
  let inUse = 0;
  let needsMaintenance = 0;
  let broken = 0;
  let missing = 0;

  for (const item of items) {
    const qty = normalizeItemQuantity(item.quantity);
    switch (item.status) {
      case 'Available':
        available += qty;
        break;
      case 'In Use':
        inUse += qty;
        break;
      case 'Needs Maintenance':
        needsMaintenance += qty;
        break;
      case 'Broken':
        broken += qty;
        break;
      case 'Missing':
        missing += qty;
        break;
    }
  }

  const total = available + inUse + needsMaintenance + broken + missing;
  const needsAttention = needsMaintenance + broken + missing;
  const operationalRate =
    total === 0 ? 100 : Math.round(((available + inUse) / total) * 100);

  return {
    total,
    itemRecords: items.length,
    available,
    inUse,
    needsMaintenance,
    broken,
    missing,
    needsAttention,
    operationalRate,
  };
}

export type ScannedTarget =
  | { kind: 'room'; value: string }
  | { kind: 'item'; value: string };

export function buildRoomQrValue(origin: string, roomId: string): string {
  const cleanRoomId = roomId.trim();
  const cleanOrigin = origin.trim().replace(/\/$/, '');
  return cleanOrigin
    ? `${cleanOrigin}/scan/room/${encodeURIComponent(cleanRoomId)}`
    : `ROOM:${cleanRoomId}`;
}

export function parseScannedTarget(rawInput: string): ScannedTarget | null {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return null;
  }

  // Direct prefix such as ROOM:room-conf-a
  if (/^room:/i.test(trimmed)) {
    const id = trimmed.slice(5).trim();
    return id ? { kind: 'room', value: id } : null;
  }

  // Handle full URLs or paths like https://.../scan/room/room-conf-a, /scan?room=room-conf-a, /scan/RM-1005
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.includes('/scan') ||
    trimmed.includes('?room=') ||
    trimmed.includes('?item=') ||
    trimmed.includes('?code=')
  ) {
    try {
      const url = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, 'https://roommark.local');
      const queryRoom = url.searchParams.get('room');
      if (queryRoom && queryRoom.trim()) {
        return { kind: 'room', value: queryRoom.trim() };
      }
      const queryItem = url.searchParams.get('item') || url.searchParams.get('code');
      if (queryItem && queryItem.trim()) {
        return { kind: 'item', value: queryItem.trim().toUpperCase() };
      }

      const segments = url.pathname.split('/').filter(Boolean);
      const scanIndex = segments.lastIndexOf('scan');
      if (scanIndex !== -1) {
        const nextSeg = segments[scanIndex + 1];
        if (nextSeg && nextSeg.toLowerCase() === 'room' && segments[scanIndex + 2]) {
          return {
            kind: 'room',
            value: decodeURIComponent(segments[scanIndex + 2]).trim(),
          };
        }
        if (nextSeg && nextSeg.toLowerCase() !== 'room') {
          return {
            kind: 'item',
            value: decodeURIComponent(nextSeg).trim().toUpperCase(),
          };
        }
      }
      const roomIndex = segments.lastIndexOf('room');
      if (roomIndex !== -1 && segments[roomIndex + 1]) {
        return {
          kind: 'room',
          value: decodeURIComponent(segments[roomIndex + 1]).trim(),
        };
      }
      const last = segments[segments.length - 1];
      if (last && last.toLowerCase() !== 'scan' && last.toLowerCase() !== 'room') {
        return {
          kind: 'item',
          value: decodeURIComponent(last).trim().toUpperCase(),
        };
      }
      return null;
    } catch {
      // Fallback to raw parsing below
    }
  }

  // Raw room ID such as room-conf-a or room-lab-2
  if (/^room-/i.test(trimmed)) {
    return { kind: 'room', value: trimmed };
  }

  return { kind: 'item', value: trimmed.toUpperCase() };
}

export function parseScannedCode(rawInput: string): string {
  const target = parseScannedTarget(rawInput);
  if (!target || target.kind !== 'item') {
    return '';
  }
  return target.value;
}

export const MAX_BULK_DELETE_ITEMS = 500;

export function validateBulkItemIds(
  raw: unknown,
): { valid: true; ids: string[] } | { valid: false; error: string } {
  if (!Array.isArray(raw)) {
    return { valid: false, error: 'A list of item IDs is required.' };
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') {
      return { valid: false, error: 'Each selected item ID must be a valid text identifier.' };
    }
    const clean = entry.trim();
    if (!clean) {
      continue;
    }
    if (!seen.has(clean)) {
      seen.add(clean);
      ids.push(clean);
    }
  }
  if (ids.length === 0) {
    return { valid: false, error: 'Select at least one item to delete.' };
  }
  if (ids.length > MAX_BULK_DELETE_ITEMS) {
    return {
      valid: false,
      error: `You can delete up to ${MAX_BULK_DELETE_ITEMS} items at once.`,
    };
  }
  return { valid: true, ids };
}

export function generateNextItemCode(items: Item[]): string {
  let maxNumber = 1000;
  for (const item of items) {
    const match = item.code.match(/^RM-(\d+)$/i);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > maxNumber) {
        maxNumber = num;
      }
    }
  }
  return `RM-${maxNumber + 1}`;
}

export function formatShortTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function validateAccountInput(input: {
  full_name?: string;
  email?: string;
  role?: string;
  password?: string;
  requirePassword: boolean;
}): string | null {
  const name = input.full_name?.trim() || '';
  const email = input.email?.trim() || '';
  if (!name) {
    return 'Full name is required.';
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'A valid institutional email address is required.';
  }
  if (input.role !== 'super_admin' && input.role !== 'custodian') {
    return 'Role must be either Super Admin or Custodian.';
  }
  if (input.requirePassword) {
    if (!input.password || input.password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
  } else if (input.password && input.password.length > 0 && input.password.length < 6) {
    return 'New password must be at least 6 characters long.';
  }
  return null;
}

export function canDeletePerson(
  target: Person,
  currentActorId: string,
  allPersons: Person[],
  allRooms: Room[],
  schoolYears?: SchoolYear[],
): { allowed: boolean; reason?: string } {
  if (target.id === currentActorId) {
    return { allowed: false, reason: 'You cannot delete the account you are currently signed in with.' };
  }

  if (target.role === 'super_admin' && target.is_active) {
    const otherActiveAdmins = allPersons.filter(
      (p) => p.id !== target.id && p.role === 'super_admin' && p.is_active,
    );
    if (otherActiveAdmins.length === 0) {
      return {
        allowed: false,
        reason: 'At least one active Super Admin account must remain.',
      };
    }
  }

  const activeSchoolYearIds = schoolYears
    ? new Set(schoolYears.filter((sy) => sy.is_current).map((sy) => sy.id))
    : null;
  const assignedRooms = allRooms.filter(
    (r) =>
      r.person_in_charge_id === target.id &&
      (!activeSchoolYearIds || activeSchoolYearIds.has(r.school_year_id)),
  );
  if (assignedRooms.length > 0) {
    return {
      allowed: false,
      reason: `Cannot delete ${target.full_name} while assigned to ${assignedRooms.length} active room(s). Reassign their rooms first.`,
    };
  }

  return { allowed: true };
}

export function canClearPersonPassword(
  target: Person,
  currentActorId: string,
  allPersons: Person[],
  hasEnvAdminPasscode = false,
): { allowed: boolean; reason?: string } {
  if (target.id === currentActorId) {
    return {
      allowed: false,
      reason: 'You cannot remove the login password from the account you are currently signed in with.',
    };
  }

  if (target.role === 'super_admin' && target.is_active !== false && !hasEnvAdminPasscode) {
    const otherActiveAdminsWithPassword = allPersons.filter(
      (p) =>
        p.id !== target.id &&
        p.role === 'super_admin' &&
        p.is_active !== false &&
        Boolean(p.has_password),
    );
    if (otherActiveAdminsWithPassword.length === 0) {
      return {
        allowed: false,
        reason: 'At least one active Super Admin account must keep a login password.',
      };
    }
  }

  return { allowed: true };
}

export function isValidFeedbackStatus(status: string): status is FeedbackStatus {
  return (FEEDBACK_STATUSES as string[]).includes(status);
}

export function validateFeedbackInput(input: {
  type?: unknown;
  subject?: unknown;
  message?: unknown;
  reporter_name?: unknown;
  reporter_contact?: unknown;
  item_code?: unknown;
}):
  | {
      valid: true;
      value: {
        type: FeedbackType;
        subject: string;
        message: string;
        reporter_name: string;
        reporter_contact: string;
        item_code: string;
      };
    }
  | { valid: false; error: string } {
  const type = input.type === 'problem' || input.type === 'feedback' ? input.type : null;
  if (!type) {
    return { valid: false, error: 'Please select whether you are reporting a problem or sharing feedback.' };
  }

  const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
  if (subject.length < 3 || subject.length > 120) {
    return { valid: false, error: 'Subject must be between 3 and 120 characters.' };
  }

  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (message.length < 5 || message.length > 2000) {
    return { valid: false, error: 'Details must be between 5 and 2,000 characters.' };
  }

  const reporter_name = typeof input.reporter_name === 'string' ? input.reporter_name.trim() : '';
  if (reporter_name.length > 80) {
    return { valid: false, error: 'Name cannot exceed 80 characters.' };
  }

  const reporter_contact = typeof input.reporter_contact === 'string' ? input.reporter_contact.trim() : '';
  if (reporter_contact.length > 120) {
    return { valid: false, error: 'Contact info cannot exceed 120 characters.' };
  }

  const item_code = typeof input.item_code === 'string' ? input.item_code.trim().toUpperCase() : '';
  if (item_code.length > 40) {
    return { valid: false, error: 'Item ID cannot exceed 40 characters.' };
  }

  return {
    valid: true,
    value: {
      type,
      subject,
      message,
      reporter_name,
      reporter_contact,
      item_code,
    },
  };
}

export function canViewFeedbackReport(
  actor: ActiveActor,
  report: FeedbackReport,
  room?: Room,
): boolean {
  if (actor.role === 'super_admin') {
    return true;
  }
  if (actor.role === 'custodian') {
    if (report.submitted_by_id && report.submitted_by_id === actor.id) {
      return true;
    }
    return Boolean(room && room.person_in_charge_id === actor.id);
  }
  return false;
}

export function canManageFeedbackReport(
  actor: ActiveActor,
  _report: FeedbackReport,
  room?: Room,
): boolean {
  if (actor.role === 'super_admin') {
    return true;
  }
  if (actor.role === 'custodian') {
    return Boolean(room && room.person_in_charge_id === actor.id);
  }
  return false;
}

