import {
  ATTENTION_STATUSES,
  ITEM_STATUSES,
  type ActiveActor,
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

export function canViewRoom(actor: ActiveActor, room: Room): boolean {
  if (actor.role === 'super_admin') {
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

export function computeInventoryHealth(items: Item[]): InventoryHealthSummary {
  let available = 0;
  let inUse = 0;
  let needsMaintenance = 0;
  let broken = 0;
  let missing = 0;

  for (const item of items) {
    switch (item.status) {
      case 'Available':
        available += 1;
        break;
      case 'In Use':
        inUse += 1;
        break;
      case 'Needs Maintenance':
        needsMaintenance += 1;
        break;
      case 'Broken':
        broken += 1;
        break;
      case 'Missing':
        missing += 1;
        break;
    }
  }

  const total = items.length;
  const needsAttention = needsMaintenance + broken + missing;
  const operationalRate =
    total === 0 ? 100 : Math.round(((available + inUse) / total) * 100);

  return {
    total,
    available,
    inUse,
    needsMaintenance,
    broken,
    missing,
    needsAttention,
    operationalRate,
  };
}

export function parseScannedCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return '';
  }

  // Handle full URLs like https://.../scan/RM-1005 or ?item=RM-1005
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.includes('/scan/')) {
    try {
      const url = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(trimmed, 'https://roommark.local');
      const queryItem = url.searchParams.get('item') || url.searchParams.get('code');
      if (queryItem) {
        return queryItem.trim().toUpperCase();
      }
      const segments = url.pathname.split('/').filter(Boolean);
      const scanIndex = segments.lastIndexOf('scan');
      if (scanIndex !== -1 && segments[scanIndex + 1]) {
        return decodeURIComponent(segments[scanIndex + 1]).trim().toUpperCase();
      }
      const last = segments[segments.length - 1];
      if (last) {
        return decodeURIComponent(last).trim().toUpperCase();
      }
    } catch {
      // Fallback to basic extraction
    }
  }

  return trimmed.toUpperCase();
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
