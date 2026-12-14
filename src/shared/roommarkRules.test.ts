import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoomQrValue,
  canActorAddItemsInRooms,
  canAddItemToRoom,
  canClearPersonPassword,
  canCreateRoom,
  canDeletePerson,
  canEditItemStatus,
  canManageFeedbackReport,
  canManageItem,
  canManageRoom,
  canManageStructure,
  canViewFeedbackReport,
  canViewRoom,
  computeInventoryHealth,
  generateNextItemCode,
  isAttentionStatus,
  isSafeItemImageUrl,
  isValidFeedbackStatus,
  normalizeItemQuantity,
  parseScannedCode,
  parseScannedTarget,
  validateAccountInput,
  validateBulkItemIds,
  validateFeedbackInput,
  validateItemQuantity,
} from './roommarkRules';
import { createSeedDatabase } from '../server/seedData';
import type { ActiveActor, FeedbackReport, Item, Person, Room, SchoolYear } from './types';

const activeYear: SchoolYear = {
  id: 'sy-2026-1',
  name: '2026-2027',
  semester: '1st semester',
  is_current: true,
  start_date: '2026-08-10',
  end_date: '2026-12-18',
};

const closedYear: SchoolYear = {
  id: 'sy-2025-2',
  name: '2025-2026',
  semester: '2nd semester',
  is_current: false,
  start_date: '2026-01-12',
  end_date: '2026-05-22',
};

const superAdmin: ActiveActor = {
  id: 'person-admin',
  full_name: 'Admin User',
  email: 'admin@stivalencia.edu.ph',
  role: 'super_admin',
};

const custodianAna: ActiveActor = {
  id: 'person-ana',
  full_name: 'Ana Dela Cruz',
  email: 'ana@stivalencia.edu.ph',
  role: 'custodian',
};

const custodianCarlo: ActiveActor = {
  id: 'person-carlo',
  full_name: 'Carlo Reyes',
  email: 'carlo@stivalencia.edu.ph',
  role: 'custodian',
};

const publicScanner: ActiveActor = {
  id: 'scanner',
  full_name: 'Public Scanner',
  email: '',
  role: 'scanner',
};

const guestViewer: ActiveActor = {
  id: 'guest',
  full_name: 'Guest Viewer',
  email: '',
  role: 'guest',
};

const roomA: Room = {
  id: 'room-conf-a',
  school_year_id: 'sy-2026-1',
  person_in_charge_id: 'person-ana',
  name: 'Conference Room A',
  building: 'Main Building · Ground floor',
};

test('RBAC: Super Admin can edit active school year items and structure, but not closed years', () => {
  assert.equal(canManageStructure(superAdmin, activeYear), true);
  assert.equal(canManageStructure(superAdmin, closedYear), false);
  assert.equal(canEditItemStatus(superAdmin, roomA, activeYear), true);
  assert.equal(canEditItemStatus(superAdmin, roomA, closedYear), false);
});

test('RBAC: Custodian can only view and edit rooms assigned to them', () => {
  assert.equal(canViewRoom(custodianAna, roomA), true);
  assert.equal(canEditItemStatus(custodianAna, roomA, activeYear), true);
  assert.equal(canViewRoom(custodianCarlo, roomA), false);
  assert.equal(canEditItemStatus(custodianCarlo, roomA, activeYear), false);
  assert.equal(canManageStructure(custodianAna, activeYear), false);
});

test('RBAC: Public scanner can never edit item status or manage rooms', () => {
  assert.equal(canEditItemStatus(publicScanner, roomA, activeYear), false);
  assert.equal(canManageStructure(publicScanner, activeYear), false);
});

test('QR parser resolves raw codes, query params, and /scan/ URLs', () => {
  assert.equal(parseScannedCode('rm-1005'), 'RM-1005');
  assert.equal(parseScannedCode('  RM-2014  '), 'RM-2014');
  assert.equal(parseScannedCode('https://roommark.app/scan/RM-1005'), 'RM-1005');
  assert.equal(parseScannedCode('/scan/rm-1042'), 'RM-1042');
  assert.equal(parseScannedCode('https://roommark.app/?item=rm-1088'), 'RM-1088');
  assert.equal(parseScannedCode('   '), '');
});

test('Inventory health computes totals, attention count, and operational rate accurately', () => {
  const sampleItems: Item[] = [
    {
      id: '1',
      room_id: 'room-conf-a',
      code: 'RM-1001',
      name: 'TV',
      category: 'Electronics',
      serial_number: 'SN-1',
      quantity: 1,
      status: 'Available',
      notes: '',
      qr_code_value: 'RM-1001',
      updated_at: '2026-11-20T09:42:00Z',
    },
    {
      id: '2',
      room_id: 'room-conf-a',
      code: 'RM-1002',
      name: 'Table',
      category: 'Furniture',
      serial_number: '—',
      quantity: 2,
      status: 'In Use',
      notes: '',
      qr_code_value: 'RM-1002',
      updated_at: '2026-11-20T09:42:00Z',
    },
    {
      id: '3',
      room_id: 'room-conf-a',
      code: 'RM-1003',
      name: 'Projector',
      category: 'Electronics',
      serial_number: 'SN-3',
      quantity: 1,
      status: 'Needs Maintenance',
      notes: '',
      qr_code_value: 'RM-1003',
      updated_at: '2026-11-20T09:42:00Z',
    },
    {
      id: '4',
      room_id: 'room-conf-a',
      code: 'RM-1004',
      name: 'Chair',
      category: 'Furniture',
      serial_number: '—',
      quantity: 4,
      status: 'Broken',
      notes: '',
      qr_code_value: 'RM-1004',
      updated_at: '2026-11-20T09:42:00Z',
    },
  ];

  const health = computeInventoryHealth(sampleItems);
  assert.equal(health.total, 8);
  assert.equal(health.itemRecords, 4);
  assert.equal(health.available, 1);
  assert.equal(health.inUse, 2);
  assert.equal(health.needsMaintenance, 1);
  assert.equal(health.broken, 4);
  assert.equal(health.missing, 0);
  assert.equal(health.needsAttention, 5);
  assert.equal(health.operationalRate, 38);
  assert.equal(isAttentionStatus('Needs Maintenance'), true);
  assert.equal(isAttentionStatus('Available'), false);
  assert.equal(generateNextItemCode(sampleItems), 'RM-1005');
});

test('Account input validation rejects invalid emails, roles, and short passwords', () => {
  assert.equal(
    validateAccountInput({
      full_name: 'Ana Dela Cruz',
      email: 'ana@stivalencia.edu.ph',
      role: 'custodian',
      password: 'secret123',
      requirePassword: true,
    }),
    null,
  );
  assert.ok(
    validateAccountInput({
      full_name: 'Ana',
      email: 'not-an-email',
      role: 'custodian',
      password: 'secret123',
      requirePassword: true,
    }),
  );
  assert.ok(
    validateAccountInput({
      full_name: 'Ana',
      email: 'ana@stivalencia.edu.ph',
      role: 'custodian',
      password: '123',
      requirePassword: true,
    }),
  );
  assert.equal(
    validateAccountInput({
      full_name: 'Ana',
      email: 'ana@stivalencia.edu.ph',
      role: 'super_admin',
      password: '',
      requirePassword: false,
    }),
    null,
  );
});

test('canDeletePerson blocks self-delete, last active admin, and assigned custodians', () => {
  const admin: Person = {
    id: 'person-admin',
    full_name: 'Super Admin',
    email: 'admin@stivalencia.edu.ph',
    role: 'super_admin',
    is_active: true,
  };
  const ana: Person = {
    id: 'person-ana',
    full_name: 'Ana Dela Cruz',
    email: 'ana@stivalencia.edu.ph',
    role: 'custodian',
    is_active: true,
  };
  const freeCustodian: Person = {
    id: 'person-free',
    full_name: 'Free User',
    email: 'free@stivalencia.edu.ph',
    role: 'custodian',
    is_active: true,
  };

  assert.equal(canDeletePerson(admin, 'person-admin', [admin, ana], [roomA]).allowed, false);
  assert.equal(canDeletePerson(admin, 'person-other', [admin, ana], [roomA]).allowed, false);
  assert.equal(canDeletePerson(ana, 'person-admin', [admin, ana], [roomA]).allowed, false);
  assert.equal(
    canDeletePerson(freeCustodian, 'person-admin', [admin, ana, freeCustodian], [roomA]).allowed,
    true,
  );

  const closedRoomForFree: Room = {
    id: 'room-closed-free',
    school_year_id: closedYear.id,
    person_in_charge_id: freeCustodian.id,
    name: 'Closed Lab',
    building: 'Old Building',
  };
  assert.equal(
    canDeletePerson(
      freeCustodian,
      'person-admin',
      [admin, ana, freeCustodian],
      [roomA, closedRoomForFree],
      [activeYear, closedYear],
    ).allowed,
    true,
  );
  assert.equal(
    canDeletePerson(
      ana,
      'person-admin',
      [admin, ana, freeCustodian],
      [roomA, closedRoomForFree],
      [activeYear, closedYear],
    ).allowed,
    false,
  );
});

test('Seed database has zero initial custodians and all rooms unassigned; unassigned rooms block custodian access', () => {
  const seed = createSeedDatabase();
  const seededCustodians = seed.persons.filter((p) => p.role === 'custodian');
  assert.equal(seededCustodians.length, 0);
  assert.equal(seed.persons.length, 1);
  assert.equal(seed.persons[0]?.role, 'super_admin');
  assert.ok(seed.rooms.length > 0);
  assert.equal(
    seed.rooms.every((r) => r.person_in_charge_id === ''),
    true,
  );

  const unassignedRoom: Room = {
    id: 'room-unassigned',
    school_year_id: activeYear.id,
    person_in_charge_id: '',
    name: 'Unassigned Room',
    building: 'Main Building',
  };
  assert.equal(canViewRoom(custodianAna, unassignedRoom), false);
  assert.equal(canEditItemStatus(custodianAna, unassignedRoom, activeYear), false);
  assert.equal(canEditItemStatus(superAdmin, unassignedRoom, activeYear), true);
});

test('RBAC: Custodians can add items only to their assigned active-year rooms', () => {
  const roomB: Room = {
    id: 'room-lab-2',
    school_year_id: activeYear.id,
    person_in_charge_id: custodianCarlo.id,
    name: 'Computer Lab 2',
    building: 'IT Building',
  };
  const unassignedRoom: Room = {
    id: 'room-unassigned',
    school_year_id: activeYear.id,
    person_in_charge_id: '',
    name: 'Library',
    building: 'Main Building',
  };
  const closedRoomAna: Room = {
    id: 'room-closed-ana',
    school_year_id: closedYear.id,
    person_in_charge_id: custodianAna.id,
    name: 'Old Conference Room',
    building: 'Main Building',
  };

  assert.equal(canAddItemToRoom(custodianAna, roomA, activeYear), true);
  assert.equal(canAddItemToRoom(custodianAna, roomB, activeYear), false);
  assert.equal(canAddItemToRoom(custodianAna, unassignedRoom, activeYear), false);
  assert.equal(canAddItemToRoom(custodianAna, closedRoomAna, closedYear), false);
  assert.equal(canAddItemToRoom(superAdmin, roomB, activeYear), true);
  assert.equal(canAddItemToRoom(publicScanner, roomA, activeYear), false);

  assert.equal(canActorAddItemsInRooms(custodianAna, [roomA, roomB], activeYear), true);
  assert.equal(canActorAddItemsInRooms(custodianAna, [roomB, unassignedRoom], activeYear), false);
  assert.equal(canActorAddItemsInRooms(custodianAna, [closedRoomAna], closedYear), false);
  assert.equal(canActorAddItemsInRooms(superAdmin, [], activeYear), true);
});

test('RBAC: Super Admin and Custodians have room CRUD scoped to active school year and ownership', () => {
  const roomB: Room = {
    id: 'room-lab-2',
    school_year_id: activeYear.id,
    person_in_charge_id: custodianCarlo.id,
    name: 'Computer Lab 2',
    building: 'IT Building',
  };
  const unassignedRoom: Room = {
    id: 'room-unassigned',
    school_year_id: activeYear.id,
    person_in_charge_id: '',
    name: 'Library',
    building: 'Main Building',
  };
  const closedRoomAna: Room = {
    id: 'room-closed-ana',
    school_year_id: closedYear.id,
    person_in_charge_id: custodianAna.id,
    name: 'Old Conference Room',
    building: 'Main Building',
  };

  assert.equal(canCreateRoom(superAdmin, activeYear), true);
  assert.equal(canCreateRoom(custodianAna, activeYear), true);
  assert.equal(canCreateRoom(publicScanner, activeYear), false);
  assert.equal(canCreateRoom(superAdmin, closedYear), false);
  assert.equal(canCreateRoom(custodianAna, closedYear), false);

  assert.equal(canManageRoom(superAdmin, roomA, activeYear), true);
  assert.equal(canManageRoom(superAdmin, unassignedRoom, activeYear), true);
  assert.equal(canManageRoom(custodianAna, roomA, activeYear), true);
  assert.equal(canManageRoom(custodianAna, roomB, activeYear), false);
  assert.equal(canManageRoom(custodianAna, unassignedRoom, activeYear), false);
  assert.equal(canManageRoom(custodianAna, closedRoomAna, closedYear), false);
  assert.equal(canManageRoom(superAdmin, closedRoomAna, closedYear), false);
  assert.equal(canManageRoom(publicScanner, roomA, activeYear), false);
});

test('RBAC & validation: Item CRUD, quantity validation, and safe image URL checks', () => {
  const roomB: Room = {
    id: 'room-lab-2',
    school_year_id: activeYear.id,
    person_in_charge_id: custodianCarlo.id,
    name: 'Computer Lab 2',
    building: 'IT Building',
  };
  const closedRoomAna: Room = {
    id: 'room-closed-ana',
    school_year_id: closedYear.id,
    person_in_charge_id: custodianAna.id,
    name: 'Old Conference Room',
    building: 'Main Building',
  };

  assert.equal(canManageItem(superAdmin, roomA, activeYear), true);
  assert.equal(canManageItem(superAdmin, roomB, activeYear), true);
  assert.equal(canManageItem(custodianAna, roomA, activeYear), true);
  assert.equal(canManageItem(custodianAna, roomB, activeYear), false);
  assert.equal(canManageItem(custodianAna, closedRoomAna, closedYear), false);
  assert.equal(canManageItem(superAdmin, closedRoomAna, closedYear), false);
  assert.equal(canManageItem(publicScanner, roomA, activeYear), false);

  assert.deepEqual(validateItemQuantity(0), { valid: true, value: 0 });
  assert.deepEqual(validateItemQuantity(12), { valid: true, value: 12 });
  assert.deepEqual(validateItemQuantity('25'), { valid: true, value: 25 });
  assert.equal(validateItemQuantity(-1).valid, false);
  assert.equal(validateItemQuantity(1.5).valid, false);
  assert.equal(validateItemQuantity('').valid, false);
  assert.equal(normalizeItemQuantity(0), 0);
  assert.equal(normalizeItemQuantity(undefined), 1);

  assert.equal(isSafeItemImageUrl(''), true);
  assert.equal(isSafeItemImageUrl('/api/uploads/img-abc123.png'), true);
  assert.equal(isSafeItemImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeItemImageUrl('https://evil.example/a.png'), false);
  assert.equal(isSafeItemImageUrl('/api/uploads/../secret.png'), false);
});

test('Optional login: Guest viewer can browse rooms read-only without mutation access, and canClearPersonPassword guards last admin login', () => {
  assert.equal(canViewRoom(guestViewer, roomA), true);
  assert.equal(canCreateRoom(guestViewer, activeYear), false);
  assert.equal(canManageRoom(guestViewer, roomA, activeYear), false);
  assert.equal(canManageItem(guestViewer, roomA, activeYear), false);
  assert.equal(canEditItemStatus(guestViewer, roomA, activeYear), false);
  assert.equal(canManageStructure(guestViewer, activeYear), false);
  assert.equal(canActorAddItemsInRooms(guestViewer, [roomA], activeYear), false);

  const adminA: Person = {
    id: 'person-admin',
    full_name: 'Primary Admin',
    email: 'admin@stivalencia.edu.ph',
    role: 'super_admin',
    is_active: true,
    has_password: true,
  };
  const adminB: Person = {
    id: 'person-admin-2',
    full_name: 'Backup Admin',
    email: 'admin2@stivalencia.edu.ph',
    role: 'super_admin',
    is_active: true,
    has_password: true,
  };
  const custodian: Person = {
    id: 'person-cust',
    full_name: 'Custodian User',
    email: 'cust@stivalencia.edu.ph',
    role: 'custodian',
    is_active: true,
    has_password: true,
  };

  assert.equal(canClearPersonPassword(adminA, 'person-admin', [adminA, adminB]).allowed, false);
  assert.equal(canClearPersonPassword(adminA, 'person-admin-2', [adminA]).allowed, false);
  assert.equal(canClearPersonPassword(adminA, 'person-admin-2', [adminA, adminB]).allowed, true);
  assert.equal(canClearPersonPassword(custodian, 'person-admin', [adminA, custodian]).allowed, true);
});

test('Feedback rules: validates submissions and restricts inbox visibility and triage by role', () => {
  assert.equal(validateFeedbackInput({ type: 'other', subject: 'Hi there', message: 'Valid details' }).valid, false);
  assert.equal(validateFeedbackInput({ type: 'problem', subject: 'ab', message: 'Valid details' }).valid, false);
  assert.equal(validateFeedbackInput({ type: 'feedback', subject: 'Valid title', message: 'tiny' }).valid, false);

  const validCheck = validateFeedbackInput({
    type: 'problem',
    subject: '  Projector flickering  ',
    message: '  Display cuts out every 5 minutes.  ',
    reporter_name: '  Student User ',
    reporter_contact: ' student@stivalencia.edu.ph ',
    item_code: ' rm-1005 ',
  });
  assert.equal(validCheck.valid, true);
  if (validCheck.valid) {
    assert.equal(validCheck.value.subject, 'Projector flickering');
    assert.equal(validCheck.value.item_code, 'RM-1005');
  }

  assert.equal(isValidFeedbackStatus('Open'), true);
  assert.equal(isValidFeedbackStatus('Resolved'), true);
  assert.equal(isValidFeedbackStatus('Invalid'), false);

  const roomB: Room = {
    id: 'room-lab-2',
    school_year_id: activeYear.id,
    person_in_charge_id: custodianCarlo.id,
    name: 'Computer Lab 2',
    building: 'IT Building',
  };
  const guestReportOnRoomA: FeedbackReport = {
    id: 'fb-1',
    type: 'problem',
    subject: 'Broken HDMI port',
    message: 'Port is loose on lectern.',
    room_id: roomA.id,
    reporter_name: 'Guest User',
    reporter_role: 'guest',
    status: 'Open',
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-01T10:00:00.000Z',
  };
  const carloOwnReport: FeedbackReport = {
    id: 'fb-2',
    type: 'feedback',
    subject: 'Print layout tip',
    message: 'Label margins look clean.',
    reporter_name: custodianCarlo.full_name,
    reporter_role: 'custodian',
    submitted_by_id: custodianCarlo.id,
    status: 'Open',
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-01T10:00:00.000Z',
  };

  assert.equal(canViewFeedbackReport(guestViewer, guestReportOnRoomA, roomA), false);
  assert.equal(canViewFeedbackReport(publicScanner, guestReportOnRoomA, roomA), false);
  assert.equal(canViewFeedbackReport(superAdmin, guestReportOnRoomA, roomA), true);
  assert.equal(canViewFeedbackReport(superAdmin, carloOwnReport), true);
  assert.equal(canViewFeedbackReport(custodianAna, guestReportOnRoomA, roomA), true);
  assert.equal(canViewFeedbackReport(custodianCarlo, guestReportOnRoomA, roomA), false);
  assert.equal(canViewFeedbackReport(custodianCarlo, carloOwnReport), true);

  assert.equal(canManageFeedbackReport(guestViewer, guestReportOnRoomA, roomA), false);
  assert.equal(canManageFeedbackReport(custodianCarlo, guestReportOnRoomA, roomA), false);
  assert.equal(canManageFeedbackReport(custodianAna, guestReportOnRoomA, roomA), true);
  assert.equal(canManageFeedbackReport(custodianCarlo, guestReportOnRoomA, roomB), true);
  assert.equal(canManageFeedbackReport(superAdmin, carloOwnReport), true);
});

test('Room QR parser and bulk item ID validator handle room URLs, prefixes, and batch deletion checks', () => {
  assert.equal(
    buildRoomQrValue('https://roommark.app/', 'room-conf-a'),
    'https://roommark.app/scan/room/room-conf-a',
  );
  assert.equal(buildRoomQrValue('', 'room-conf-a'), 'ROOM:room-conf-a');

  assert.deepEqual(parseScannedTarget('https://roommark.app/scan/room/room-conf-a'), {
    kind: 'room',
    value: 'room-conf-a',
  });
  assert.deepEqual(parseScannedTarget('/scan/room/room-lab-2'), {
    kind: 'room',
    value: 'room-lab-2',
  });
  assert.deepEqual(parseScannedTarget('https://roommark.app/scan?room=room-conf-a'), {
    kind: 'room',
    value: 'room-conf-a',
  });
  assert.deepEqual(parseScannedTarget('ROOM:room-conf-a'), {
    kind: 'room',
    value: 'room-conf-a',
  });
  assert.deepEqual(parseScannedTarget('room-lab-2'), {
    kind: 'room',
    value: 'room-lab-2',
  });
  assert.deepEqual(parseScannedTarget('/scan/rm-1005'), {
    kind: 'item',
    value: 'RM-1005',
  });
  assert.equal(parseScannedTarget('   '), null);

  assert.equal(validateBulkItemIds(null).valid, false);
  assert.equal(validateBulkItemIds([]).valid, false);
  assert.equal(validateBulkItemIds(['  ', '']).valid, false);
  assert.equal(validateBulkItemIds([123]).valid, false);
  assert.deepEqual(validateBulkItemIds(['item-1', ' item-2 ', 'item-1']), {
    valid: true,
    ids: ['item-1', 'item-2'],
  });
});

