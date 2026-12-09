import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDeletePerson,
  canEditItemStatus,
  canManageStructure,
  canViewRoom,
  computeInventoryHealth,
  generateNextItemCode,
  isAttentionStatus,
  parseScannedCode,
  validateAccountInput,
} from './roommarkRules';
import { createSeedDatabase } from '../server/seedData';
import type { ActiveActor, Item, Person, Room, SchoolYear } from './types';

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
      status: 'Broken',
      notes: '',
      qr_code_value: 'RM-1004',
      updated_at: '2026-11-20T09:42:00Z',
    },
  ];

  const health = computeInventoryHealth(sampleItems);
  assert.equal(health.total, 4);
  assert.equal(health.available, 1);
  assert.equal(health.inUse, 1);
  assert.equal(health.needsMaintenance, 1);
  assert.equal(health.broken, 1);
  assert.equal(health.missing, 0);
  assert.equal(health.needsAttention, 2);
  assert.equal(health.operationalRate, 50);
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
