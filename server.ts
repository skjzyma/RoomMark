import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  canAddItemToRoom,
  canClearPersonPassword,
  canCreateRoom,
  canDeletePerson,
  canEditItemStatus,
  canManageFeedbackReport,
  canManageItem,
  canManageRoom,
  canViewFeedbackReport,
  generateNextItemCode,
  isSafeItemImageUrl,
  isValidFeedbackStatus,
  isValidItemStatus,
  parseScannedCode,
  parseScannedTarget,
  validateAccountInput,
  validateBulkItemIds,
  validateFeedbackInput,
  validateItemQuantity,
} from './src/shared/roommarkRules';
import type { ActiveActor, FeedbackReport, Item, Room, SchoolYear, StatusLog } from './src/shared/types';
import {
  hashPassword,
  revokeSessionToken,
  signSessionToken,
  toPublicPerson,
  verifyPassword,
  verifyPlaintextSecretTimingSafe,
  verifySessionToken,
  type ServerPerson,
} from './src/server/auth';
import {
  mimeTypeForUploadFilename,
  parseImageDataUrl,
  resolveSafeUploadPath,
} from './src/server/imageUpload';
import { getUploadsDir, loadDatabase, saveDatabase } from './src/server/store';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

function extractBearerToken(req: express.Request): string | undefined {
  const header = req.header('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) {
    return undefined;
  }
  return header.slice(7).trim() || undefined;
}

function resolveAuthenticatedActor(req: express.Request): ActiveActor | null {
  const token = extractBearerToken(req);
  const claims = verifySessionToken(token);
  if (!claims) {
    return null;
  }
  const db = loadDatabase();
  const person = db.persons.find((p) => p.id === claims.sub);
  if (!person || person.is_active === false) {
    return null;
  }
  return {
    id: person.id,
    full_name: person.full_name,
    email: person.email,
    role: person.role,
  };
}

function isAdminSetupRequired(): boolean {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    return false;
  }
  const db = loadDatabase();
  return !db.persons.some(
    (p) => p.role === 'super_admin' && p.is_active !== false && Boolean(p.password_hash),
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cleanupUnreferencedUpload(
  items: Item[],
  imageUrl: string | undefined,
): void {
  if (!imageUrl || !imageUrl.startsWith('/api/uploads/')) {
    return;
  }
  if (items.some((item) => item.image_url === imageUrl)) {
    return;
  }
  const filename = imageUrl.slice('/api/uploads/'.length);
  const safePath = resolveSafeUploadPath(getUploadsDir(), filename);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // Ignore cleanup failure for missing/locked files
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  loadDatabase();

  /* ----------------------------- Auth Routes ----------------------------- */

  app.get('/api/auth/status', (req, res) => {
    const token = extractBearerToken(req);
    const claims = verifySessionToken(token);
    const db = loadDatabase();
    let user = null;
    if (claims) {
      const found = db.persons.find((p) => p.id === claims.sub && p.is_active !== false);
      if (found) {
        user = toPublicPerson(found);
      }
    }
    res.json({
      adminSetupRequired: isAdminSetupRequired(),
      user,
    });
  });

  app.post('/api/auth/setup-admin', (req, res) => {
    if (!isAdminSetupRequired()) {
      return res.status(409).json({
        error: 'Super Admin account has already been configured. Please sign in instead.',
      });
    }

    const { full_name, email, password } = req.body as {
      full_name?: string;
      email?: string;
      password?: string;
    };

    const validationError = validateAccountInput({
      full_name: full_name || 'Super Admin',
      email: email || 'admin@stivalencia.edu.ph',
      role: 'super_admin',
      password,
      requirePassword: true,
    });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const db = loadDatabase();
    const targetEmail = (email || 'admin@stivalencia.edu.ph').trim().toLowerCase();
    let admin = db.persons.find((p) => p.id === 'person-admin') ||
      db.persons.find((p) => p.role === 'super_admin');

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password!);

    if (admin) {
      admin.full_name = (full_name || admin.full_name).trim();
      admin.email = targetEmail;
      admin.is_active = true;
      admin.password_hash = passwordHash;
      admin.last_login_at = now;
    } else {
      admin = {
        id: 'person-admin',
        full_name: (full_name || 'Super Admin').trim(),
        email: targetEmail,
        role: 'super_admin',
        is_active: true,
        password_hash: passwordHash,
        last_login_at: now,
      };
      db.persons.unshift(admin);
    }

    saveDatabase(db);
    const token = signSessionToken(admin);
    return res.status(201).json({
      token,
      user: toPublicPerson(admin),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password, expected_role } = req.body as {
      email?: string;
      password?: string;
      expected_role?: string;
    };
    const cleanEmail = email?.trim().toLowerCase() || '';
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const db = loadDatabase();
    const person = db.persons.find((p) => p.email.toLowerCase() === cleanEmail);
    if (!person) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (person.is_active === false) {
      return res.status(403).json({
        error: 'This account has been disabled. Contact a Super Admin.',
      });
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    let verified = false;
    if (person.id === 'person-admin' && envPasscode.length > 0) {
      verified = verifyPlaintextSecretTimingSafe(password, envPasscode);
    } else if (!person.password_hash) {
      return res.status(401).json({
        error:
          person.role === 'super_admin'
            ? 'Login password is not set for this Super Admin account yet.'
            : 'Login password has not been set for this custodian yet. Ask a Super Admin to enable login for this account.',
      });
    } else {
      verified = verifyPassword(password, person.password_hash);
    }

    if (!verified) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (
      (expected_role === 'super_admin' || expected_role === 'custodian') &&
      person.role !== expected_role
    ) {
      const actualLabel = person.role === 'super_admin' ? 'Super Admin' : 'Custodian';
      const expectedLabel = expected_role === 'super_admin' ? 'Super Admin' : 'Custodian';
      return res.status(403).json({
        error: `This account is registered as a ${actualLabel}, not a ${expectedLabel}. Switch "Sign in as" to ${actualLabel}.`,
      });
    }

    person.last_login_at = new Date().toISOString();
    saveDatabase(db);

    const token = signSessionToken(person);
    return res.json({
      token,
      user: toPublicPerson(person),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    revokeSessionToken(token);
    return res.json({ ok: true });
  });

  app.post('/api/auth/change-password', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const { current_password, new_password } = req.body as {
      current_password?: string;
      new_password?: string;
    };
    if (!current_password || !new_password || new_password.length < 6) {
      return res.status(400).json({
        error: 'Current password and a new password (at least 6 characters) are required.',
      });
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (actor.id === 'person-admin' && envPasscode.length > 0) {
      return res.status(400).json({
        error: 'Primary Super Admin password is managed via server ADMIN_PASSCODE secret.',
      });
    }

    const db = loadDatabase();
    const person = db.persons.find((p) => p.id === actor.id);
    if (!person || !verifyPassword(current_password, person.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    person.password_hash = hashPassword(new_password);
    saveDatabase(db);
    return res.json({ ok: true });
  });

  /* --------------------------- Public Scan Routes --------------------------- */

  app.get('/api/scan-samples', (_req, res) => {
    const db = loadDatabase();
    const sampleCodes = new Set(['RM-1005', 'RM-2002', 'RM-3001', 'RM-6001']);
    const samples = db.items
      .filter((i) => sampleCodes.has(i.code))
      .map((i) => ({ id: i.id, code: i.code, name: i.name }));

    const currentSyIds = new Set(db.school_years.filter((sy) => sy.is_current).map((sy) => sy.id));
    const preferredRooms = db.rooms.filter(
      (r) => currentSyIds.size === 0 || currentSyIds.has(r.school_year_id),
    );
    const roomSamples = preferredRooms.slice(0, 3).map((room) => ({
      id: room.id,
      name: room.name,
      building: room.building,
      itemCount: db.items.filter((item) => item.room_id === room.id).length,
    }));

    res.json({ samples, roomSamples });
  });

  app.get('/api/scan/:code', (req, res) => {
    const db = loadDatabase();
    const actor = resolveAuthenticatedActor(req);
    const parsedCode = parseScannedCode(req.params.code || '');
    if (!parsedCode) {
      return res.status(400).json({ error: 'Please enter a valid QR code or Item ID.' });
    }

    const item = db.items.find(
      (i) =>
        i.code.toUpperCase() === parsedCode ||
        i.qr_code_value.toUpperCase() === parsedCode ||
        i.id.toUpperCase() === parsedCode,
    );

    if (!item) {
      return res.status(404).json({ error: `No item found matching "${parsedCode}".` });
    }

    const room = db.rooms.find((r) => r.id === item.room_id);
    const schoolYear = room ? db.school_years.find((sy) => sy.id === room.school_year_id) : undefined;
    const custodian = room ? db.persons.find((p) => p.id === room.person_in_charge_id) : undefined;
    const publicCustodian = custodian
      ? {
          ...toPublicPerson(custodian),
          email: actor ? custodian.email : '',
        }
      : undefined;
    const logs = db.status_logs
      .filter((l) => l.item_id === item.id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return res.json({
      item,
      room,
      schoolYear,
      custodian: publicCustodian,
      logs,
    });
  });

  app.get('/api/scan-room/:roomId', (req, res) => {
    const db = loadDatabase();
    const actor = resolveAuthenticatedActor(req);
    const rawParam = decodeURIComponent(req.params.roomId || '').trim();
    const parsed = parseScannedTarget(rawParam);
    const lookupId = (parsed?.kind === 'room' ? parsed.value : rawParam).trim();

    if (!lookupId) {
      return res.status(400).json({ error: 'Please provide a valid room QR code or ID.' });
    }

    const room = db.rooms.find((r) => r.id.toLowerCase() === lookupId.toLowerCase());
    if (!room) {
      return res.status(404).json({ error: `No room found matching "${lookupId}".` });
    }

    const schoolYear = db.school_years.find((sy) => sy.id === room.school_year_id);
    const custodian = db.persons.find((p) => p.id === room.person_in_charge_id);
    const publicCustodian = custodian
      ? {
          ...toPublicPerson(custodian),
          email: actor ? custodian.email : '',
        }
      : undefined;
    const items = db.items.filter((item) => item.room_id === room.id);

    return res.json({
      room,
      schoolYear,
      custodian: publicCustodian,
      items,
    });
  });

  /* ------------------ Optional-Login Read-Only Workspace ------------------ */

  app.get('/api/public/workspace', (_req, res) => {
    const db = loadDatabase();
    res.json({
      school_years: db.school_years,
      // Strip emails and auth metadata for unauthenticated read-only viewing
      persons: db.persons.map((p) => ({
        id: p.id,
        full_name: p.full_name,
        email: '',
        role: p.role,
        is_active: p.is_active !== false,
        has_password: false,
        last_login_at: null,
      })),
      rooms: db.rooms,
      items: db.items,
      status_logs: db.status_logs,
      // Never expose other users' feedback or contact info to anonymous workspace viewers
      feedback_reports: [],
    });
  });

  /* ------------------------ Authenticated Workspace ------------------------- */

  app.get('/api/bootstrap', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Sign in required to access workspace.' });
    }
    const db = loadDatabase();
    const roomsMap = new Map(db.rooms.map((r) => [r.id, r]));
    const visibleFeedback = db.feedback_reports.filter((report) =>
      canViewFeedbackReport(actor, report, report.room_id ? roomsMap.get(report.room_id) : undefined),
    );
    res.json({
      school_years: db.school_years,
      persons: db.persons.map(toPublicPerson),
      rooms: db.rooms,
      items: db.items,
      status_logs: db.status_logs,
      feedback_reports: visibleFeedback,
    });
  });

  /* ---------------------------- School Years CRUD --------------------------- */

  app.post('/api/school-years', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can manage school years.' });
    }

    const { name, semester, start_date, end_date, set_as_current } = req.body as {
      name?: string;
      semester?: string;
      start_date?: string;
      end_date?: string;
      set_as_current?: boolean;
    };

    if (!name?.trim() || !semester?.trim()) {
      return res.status(400).json({ error: 'School year name and semester are required.' });
    }

    const db = loadDatabase();
    const newSy: SchoolYear = {
      id: makeId('sy'),
      name: name.trim(),
      semester: semester.trim(),
      is_current: Boolean(set_as_current),
      start_date: start_date?.trim() || '2026-08-10',
      end_date: end_date?.trim() || '2026-12-18',
    };

    if (newSy.is_current) {
      for (const sy of db.school_years) {
        sy.is_current = false;
      }
    }

    db.school_years.unshift(newSy);
    saveDatabase(db);
    return res.status(201).json(newSy);
  });

  app.post('/api/school-years/:id/activate', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can change the active school year.' });
    }
    const db = loadDatabase();
    const target = db.school_years.find((sy) => sy.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'School year not found.' });
    }
    for (const sy of db.school_years) {
      sy.is_current = sy.id === target.id;
    }
    saveDatabase(db);
    return res.json(target);
  });

  /* -------------------- Super Admin & Custodian Login CRUD ------------------ */

  app.get('/api/persons', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can view login accounts.' });
    }
    const db = loadDatabase();
    return res.json({ persons: db.persons.map(toPublicPerson) });
  });

  app.post('/api/persons', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can create login accounts.' });
    }
    const { full_name, email, role, password, is_active } = req.body as {
      full_name?: string;
      email?: string;
      role?: 'super_admin' | 'custodian';
      password?: string;
      is_active?: boolean;
    };

    const cleanPassword = typeof password === 'string' ? password : '';
    const validationError = validateAccountInput({
      full_name,
      email,
      role,
      password: cleanPassword,
      requirePassword: false,
    });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const db = loadDatabase();
    const cleanEmail = email!.trim().toLowerCase();
    if (db.persons.some((p) => p.email.toLowerCase() === cleanEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const person: ServerPerson = {
      id: makeId('person'),
      full_name: full_name!.trim(),
      email: cleanEmail,
      role: role === 'super_admin' ? 'super_admin' : 'custodian',
      is_active: is_active !== false,
      password_hash: cleanPassword ? hashPassword(cleanPassword) : null,
      last_login_at: null,
    };
    db.persons.push(person);
    saveDatabase(db);
    return res.status(201).json(toPublicPerson(person));
  });

  app.patch('/api/persons/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can update login accounts.' });
    }

    const db = loadDatabase();
    const person = db.persons.find((p) => p.id === req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const { full_name, email, role, password, clear_password, is_active } = req.body as {
      full_name?: string;
      email?: string;
      role?: 'super_admin' | 'custodian';
      password?: string;
      clear_password?: boolean;
      is_active?: boolean;
    };

    const nextName = full_name !== undefined ? full_name : person.full_name;
    const nextEmail = email !== undefined ? email : person.email;
    const nextRole = role !== undefined ? role : person.role;
    const nextActive = is_active !== undefined ? Boolean(is_active) : person.is_active !== false;

    const validationError = validateAccountInput({
      full_name: nextName,
      email: nextEmail,
      role: nextRole,
      password: clear_password ? undefined : password,
      requirePassword: false,
    });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const cleanEmail = nextEmail.trim().toLowerCase();
    if (db.persons.some((p) => p.id !== person.id && p.email.toLowerCase() === cleanEmail)) {
      return res.status(409).json({ error: 'Another account already uses this email.' });
    }

    // Protect against removing or disabling the last active Super Admin or self-lockout
    if (person.id === actor.id && (!nextActive || nextRole !== 'super_admin')) {
      return res.status(400).json({
        error: 'You cannot disable or demote your own currently signed-in Super Admin account.',
      });
    }

    const wasActiveAdmin = person.role === 'super_admin' && person.is_active !== false;
    const willBeActiveAdmin = nextRole === 'super_admin' && nextActive;
    if (wasActiveAdmin && !willBeActiveAdmin) {
      const otherAdmins = db.persons.filter(
        (p) => p.id !== person.id && p.role === 'super_admin' && p.is_active !== false,
      );
      if (otherAdmins.length === 0) {
        return res.status(400).json({
          error: 'At least one active Super Admin account must remain.',
        });
      }
    }

    if (clear_password) {
      const clearCheck = canClearPersonPassword(
        toPublicPerson(person),
        actor.id,
        db.persons.map(toPublicPerson),
        Boolean((process.env.ADMIN_PASSCODE || '').trim()),
      );
      if (!clearCheck.allowed) {
        return res.status(400).json({
          error: clearCheck.reason || 'Cannot remove login password for this account.',
        });
      }
    }

    person.full_name = nextName.trim();
    person.email = cleanEmail;
    person.role = nextRole;
    person.is_active = nextActive;
    if (clear_password) {
      person.password_hash = null;
    } else if (password && password.length >= 6) {
      person.password_hash = hashPassword(password);
    }

    saveDatabase(db);
    return res.json(toPublicPerson(person));
  });

  app.delete('/api/persons/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can delete login accounts.' });
    }

    const db = loadDatabase();
    const index = db.persons.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const target = db.persons[index];
    const check = canDeletePerson(
      toPublicPerson(target),
      actor.id,
      db.persons.map(toPublicPerson),
      db.rooms,
      db.school_years,
    );
    if (!check.allowed) {
      return res.status(409).json({ error: check.reason || 'Cannot delete this account.' });
    }

    db.persons.splice(index, 1);
    saveDatabase(db);
    return res.json({ deleted: target.id });
  });

  /* ------------------------------- Rooms CRUD ------------------------------- */

  app.post('/api/rooms', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const db = loadDatabase();
    const { name, building, person_in_charge_id, school_year_id } = req.body as {
      name?: string;
      building?: string;
      person_in_charge_id?: string;
      school_year_id?: string;
    };

    const targetSy =
      db.school_years.find((sy) => sy.id === school_year_id) ||
      db.school_years.find((sy) => sy.is_current);

    if (!targetSy || !canCreateRoom(actor, targetSy)) {
      return res.status(403).json({
        error:
          targetSy && !targetSy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only Super Admin or Custodians can create rooms in the active school year.',
      });
    }

    if (!name?.trim() || !building?.trim()) {
      return res.status(400).json({
        error: 'Room name and building/location are required.',
      });
    }

    let cleanPersonId =
      typeof person_in_charge_id === 'string' ? person_in_charge_id.trim() : '';
    if (actor.role === 'custodian') {
      if (cleanPersonId && cleanPersonId !== actor.id) {
        return res.status(403).json({
          error: 'Custodians can only create rooms assigned to themselves.',
        });
      }
      cleanPersonId = actor.id;
    } else if (cleanPersonId) {
      const custodian = db.persons.find((p) => p.id === cleanPersonId);
      if (!custodian) {
        return res.status(400).json({ error: 'Selected Person-in-Charge was not found.' });
      }
    }

    const newRoom: Room = {
      id: makeId('room'),
      school_year_id: targetSy.id,
      person_in_charge_id: cleanPersonId,
      name: name.trim(),
      building: building.trim(),
    };
    db.rooms.push(newRoom);
    saveDatabase(db);
    return res.status(201).json(newRoom);
  });

  app.patch('/api/rooms/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const db = loadDatabase();
    const room = db.rooms.find((r) => r.id === req.params.id);
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }
    const sy = db.school_years.find((s) => s.id === room.school_year_id);
    if (!canManageRoom(actor, room, sy)) {
      return res.status(403).json({
        error:
          sy && !sy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only the assigned Custodian for this room or a Super Admin can edit it.',
      });
    }

    const { name, building, person_in_charge_id } = req.body as Partial<Room>;
    if (name !== undefined && !name.trim()) {
      return res.status(400).json({ error: 'Room name cannot be empty.' });
    }
    if (building !== undefined && !building.trim()) {
      return res.status(400).json({ error: 'Building/location cannot be empty.' });
    }
    if (person_in_charge_id !== undefined) {
      const cleanPersonId =
        typeof person_in_charge_id === 'string' ? person_in_charge_id.trim() : '';
      if (actor.role !== 'super_admin') {
        if (cleanPersonId !== room.person_in_charge_id) {
          return res.status(403).json({
            error: 'Only Super Admin can reassign a room to a different custodian.',
          });
        }
      } else if (!cleanPersonId) {
        room.person_in_charge_id = '';
      } else {
        const person = db.persons.find((p) => p.id === cleanPersonId);
        if (!person) {
          return res.status(400).json({ error: 'Selected Person-in-Charge does not exist.' });
        }
        room.person_in_charge_id = person.id;
      }
    }

    if (name) room.name = name.trim();
    if (building?.trim()) room.building = building.trim();

    saveDatabase(db);
    return res.json(room);
  });

  app.delete('/api/rooms/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const db = loadDatabase();
    const roomIndex = db.rooms.findIndex((r) => r.id === req.params.id);
    if (roomIndex === -1) {
      return res.status(404).json({ error: 'Room not found.' });
    }

    const room = db.rooms[roomIndex];
    const sy = db.school_years.find((s) => s.id === room.school_year_id);
    if (!canManageRoom(actor, room, sy)) {
      return res.status(403).json({
        error:
          sy && !sy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only the assigned Custodian for this room or a Super Admin can delete it.',
      });
    }

    const removedItems = db.items.filter((i) => i.room_id === room.id);
    const removedItemIds = new Set(removedItems.map((i) => i.id));
    const removedImageUrls = new Set(
      removedItems.map((i) => i.image_url).filter((url): url is string => Boolean(url)),
    );
    db.rooms.splice(roomIndex, 1);
    if (removedItemIds.size > 0) {
      db.items = db.items.filter((i) => !removedItemIds.has(i.id));
      db.status_logs = db.status_logs.filter((l) => !removedItemIds.has(l.item_id));
      for (const imgUrl of removedImageUrls) {
        cleanupUnreferencedUpload(db.items, imgUrl);
      }
    }

    saveDatabase(db);
    return res.json({ deleted: room.id, deletedItemsCount: removedItemIds.size });
  });

  /* --------------------------- Item Image Uploads --------------------------- */

  app.post('/api/uploads/item-image', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || (actor.role !== 'super_admin' && actor.role !== 'custodian')) {
      return res.status(401).json({ error: 'Authentication required to upload item images.' });
    }

    const parsed = parseImageDataUrl((req.body as { dataUrl?: unknown })?.dataUrl);
    if ('error' in parsed) {
      return res.status(400).json({ error: parsed.error });
    }

    const filename = `${makeId('img')}.${parsed.ext}`;
    const targetPath = resolveSafeUploadPath(getUploadsDir(), filename);
    if (!targetPath) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }

    fs.writeFileSync(targetPath, parsed.buffer);
    return res.status(201).json({ image_url: `/api/uploads/${filename}` });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const safePath = resolveSafeUploadPath(getUploadsDir(), req.params.filename || '');
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    res.setHeader('Content-Type', mimeTypeForUploadFilename(safePath));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(safePath);
  });

  /* ------------------------------- Items CRUD ------------------------------- */

  app.post('/api/items', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const db = loadDatabase();
    const {
      room_id,
      name,
      category,
      serial_number,
      quantity,
      image_url,
      status,
      notes,
      code,
    } = req.body as {
      room_id?: string;
      name?: string;
      category?: string;
      serial_number?: string;
      quantity?: unknown;
      image_url?: string;
      status?: string;
      notes?: string;
      code?: string;
    };

    const room = db.rooms.find((r) => r.id === room_id);
    if (!room) {
      return res.status(400).json({ error: 'Valid room is required.' });
    }
    const sy = db.school_years.find((s) => s.id === room.school_year_id);
    if (!canAddItemToRoom(actor, room, sy)) {
      return res.status(403).json({
        error:
          sy && !sy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only the assigned Custodian for this room or a Super Admin can register new items here.',
      });
    }

    if (!name?.trim() || !category?.trim()) {
      return res.status(400).json({ error: 'Item name and category are required.' });
    }

    const qtyCheck =
      quantity === undefined ? { valid: true as const, value: 1 } : validateItemQuantity(quantity);
    if (!qtyCheck.valid) {
      return res.status(400).json({ error: qtyCheck.error });
    }

    const cleanImageUrl = typeof image_url === 'string' ? image_url.trim() : '';
    if (!isSafeItemImageUrl(cleanImageUrl)) {
      return res.status(400).json({ error: 'Invalid item image reference.' });
    }

    const resolvedStatus = status && isValidItemStatus(status) ? status : 'Available';
    const resolvedCode = (code?.trim() || generateNextItemCode(db.items)).toUpperCase();

    if (db.items.some((i) => i.code.toUpperCase() === resolvedCode)) {
      return res.status(409).json({ error: `Item code ${resolvedCode} already exists.` });
    }

    const now = new Date().toISOString();
    const newItem: Item = {
      id: makeId('item'),
      room_id: room.id,
      code: resolvedCode,
      name: name.trim(),
      category: category.trim(),
      serial_number: serial_number?.trim() || '—',
      quantity: qtyCheck.value,
      image_url: cleanImageUrl,
      status: resolvedStatus,
      notes: notes?.trim() || '',
      qr_code_value: resolvedCode,
      updated_at: now,
    };

    const initialLog: StatusLog = {
      id: makeId('log'),
      item_id: newItem.id,
      changed_by_id: actor.id,
      changed_by_name: actor.full_name,
      old_status: null,
      new_status: resolvedStatus,
      timestamp: now,
      notes: notes?.trim()
        ? `Registered: ${notes.trim()}`
        : qtyCheck.value !== 1
          ? `Initial asset registration (Qty: ${qtyCheck.value}).`
          : 'Initial asset registration.',
    };

    db.items.unshift(newItem);
    db.status_logs.unshift(initialLog);
    saveDatabase(db);
    return res.status(201).json({ item: newItem, log: initialLog });
  });

  app.patch('/api/items/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const db = loadDatabase();
    const item = db.items.find((i) => i.id === req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    const currentRoom = db.rooms.find((r) => r.id === item.room_id);
    const currentSy = currentRoom
      ? db.school_years.find((s) => s.id === currentRoom.school_year_id)
      : undefined;

    if (!canManageItem(actor, currentRoom, currentSy)) {
      return res.status(403).json({
        error:
          currentSy && !currentSy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only the assigned Custodian for this room or a Super Admin can edit this item.',
      });
    }

    const {
      name,
      category,
      serial_number,
      quantity,
      image_url,
      notes,
      room_id,
      status,
    } = req.body as Partial<{
      name: string;
      category: string;
      serial_number: string;
      quantity: unknown;
      image_url: string;
      notes: string;
      room_id: string;
      status: string;
    }>;

    if (name !== undefined && !name.trim()) {
      return res.status(400).json({ error: 'Item name cannot be empty.' });
    }
    if (category !== undefined && !category.trim()) {
      return res.status(400).json({ error: 'Category cannot be empty.' });
    }

    let nextQuantity: number | undefined;
    if (quantity !== undefined) {
      const qtyCheck = validateItemQuantity(quantity);
      if (!qtyCheck.valid) {
        return res.status(400).json({ error: qtyCheck.error });
      }
      nextQuantity = qtyCheck.value;
    }

    let nextImageUrl: string | undefined;
    if (image_url !== undefined) {
      const trimmedImage = typeof image_url === 'string' ? image_url.trim() : '';
      if (!isSafeItemImageUrl(trimmedImage)) {
        return res.status(400).json({ error: 'Invalid item image reference.' });
      }
      nextImageUrl = trimmedImage;
    }

    if (status !== undefined && !isValidItemStatus(status)) {
      return res.status(400).json({ error: 'Valid item status is required.' });
    }

    if (room_id !== undefined && room_id !== item.room_id) {
      const targetRoom = db.rooms.find((r) => r.id === room_id);
      if (!targetRoom) {
        return res.status(400).json({ error: 'Selected destination room does not exist.' });
      }
      const targetSy = db.school_years.find((s) => s.id === targetRoom.school_year_id);
      if (!canManageItem(actor, targetRoom, targetSy)) {
        return res.status(403).json({
          error: 'You can only move items into rooms assigned to you in the active school year.',
        });
      }
      item.room_id = targetRoom.id;
    }

    const now = new Date().toISOString();
    const oldImageUrl = item.image_url;
    const oldStatus = item.status;

    if (name !== undefined) item.name = name.trim();
    if (category !== undefined) item.category = category.trim();
    if (serial_number !== undefined) item.serial_number = serial_number.trim() || '—';
    if (nextQuantity !== undefined) item.quantity = nextQuantity;
    if (nextImageUrl !== undefined) item.image_url = nextImageUrl;
    if (notes !== undefined) item.notes = notes.trim();
    if (status !== undefined && isValidItemStatus(status) && status !== oldStatus) {
      item.status = status;
      db.status_logs.unshift({
        id: makeId('log'),
        item_id: item.id,
        changed_by_id: actor.id,
        changed_by_name: actor.full_name,
        old_status: oldStatus,
        new_status: status,
        timestamp: now,
        notes: `Status changed to ${status} via item edit.`,
      });
    }
    item.updated_at = now;

    if (oldImageUrl && oldImageUrl !== item.image_url) {
      cleanupUnreferencedUpload(db.items, oldImageUrl);
    }

    saveDatabase(db);
    return res.json(item);
  });

  app.delete('/api/items/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const db = loadDatabase();
    const itemIndex = db.items.findIndex((i) => i.id === req.params.id);
    if (itemIndex === -1) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const item = db.items[itemIndex];
    const room = db.rooms.find((r) => r.id === item.room_id);
    const sy = room ? db.school_years.find((s) => s.id === room.school_year_id) : undefined;

    if (!canManageItem(actor, room, sy)) {
      return res.status(403).json({
        error:
          sy && !sy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only the assigned Custodian for this room or a Super Admin can delete this item.',
      });
    }

    db.items.splice(itemIndex, 1);
    db.status_logs = db.status_logs.filter((l) => l.item_id !== item.id);
    cleanupUnreferencedUpload(db.items, item.image_url);

    saveDatabase(db);
    return res.json({ deleted: item.id });
  });

  app.post('/api/items/bulk-delete', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const parsedIds = validateBulkItemIds((req.body as { item_ids?: unknown })?.item_ids);
    if (!parsedIds.valid) {
      return res.status(400).json({ error: parsedIds.error });
    }

    const db = loadDatabase();
    const itemsById = new Map(db.items.map((item) => [item.id, item]));
    const roomsById = new Map(db.rooms.map((room) => [room.id, room]));
    const schoolYearsById = new Map(db.school_years.map((sy) => [sy.id, sy]));

    const targetItems: Item[] = [];
    for (const id of parsedIds.ids) {
      const item = itemsById.get(id);
      if (!item) {
        return res.status(404).json({
          error: 'One or more selected items could not be found.',
        });
      }
      const room = roomsById.get(item.room_id);
      const sy = room ? schoolYearsById.get(room.school_year_id) : undefined;
      if (!canManageItem(actor, room, sy)) {
        return res.status(403).json({
          error:
            sy && !sy.is_current
              ? 'Closed historical school years are read-only.'
              : 'You can only delete items from rooms assigned to you.',
        });
      }
      targetItems.push(item);
    }

    const deletedSet = new Set(targetItems.map((i) => i.id));
    const removedImages = targetItems.map((i) => i.image_url);

    db.items = db.items.filter((i) => !deletedSet.has(i.id));
    db.status_logs = db.status_logs.filter((l) => !deletedSet.has(l.item_id));
    for (const imageUrl of removedImages) {
      cleanupUnreferencedUpload(db.items, imageUrl);
    }

    saveDatabase(db);
    return res.json({
      deletedIds: parsedIds.ids,
      deletedCount: targetItems.length,
    });
  });

  app.post('/api/items/:id/status', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Sign in as the assigned Custodian or Super Admin to update status.' });
    }
    const db = loadDatabase();
    const item = db.items.find((i) => i.id === req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const room = db.rooms.find((r) => r.id === item.room_id);
    const sy = room ? db.school_years.find((s) => s.id === room.school_year_id) : undefined;

    if (!canEditItemStatus(actor, room, sy)) {
      return res.status(403).json({
        error:
          sy && !sy.is_current
            ? 'Closed historical school years are read-only.'
            : 'Only the assigned Person-in-Charge for this room or a Super Admin can update item status.',
      });
    }

    const { status, notes } = req.body as { status?: string; notes?: string };
    if (!status || !isValidItemStatus(status)) {
      return res.status(400).json({ error: 'Valid item status is required.' });
    }

    const now = new Date().toISOString();
    const oldStatus = item.status;
    item.status = status;
    item.updated_at = now;
    if (notes?.trim()) {
      item.notes = notes.trim();
    }

    const log: StatusLog = {
      id: makeId('log'),
      item_id: item.id,
      changed_by_id: actor.id,
      changed_by_name: actor.full_name,
      old_status: oldStatus,
      new_status: status,
      timestamp: now,
      notes: notes?.trim() || `Status updated to ${status}.`,
    };

    db.status_logs.unshift(log);
    saveDatabase(db);
    return res.json({ item, log });
  });

  /* ----------------------- User Feedback & Problem Reports ------------------ */

  app.post('/api/feedback', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    const body = req.body as {
      type?: unknown;
      subject?: unknown;
      message?: unknown;
      room_id?: unknown;
      item_code?: unknown;
      reporter_name?: unknown;
      reporter_contact?: unknown;
      source_role?: unknown;
    };

    const validation = validateFeedbackInput(body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const db = loadDatabase();
    const rawRoomId = typeof body.room_id === 'string' ? body.room_id.trim() : '';
    if (rawRoomId && !db.rooms.some((r) => r.id === rawRoomId)) {
      return res.status(400).json({ error: 'Selected room does not exist.' });
    }

    const unauthRole = body.source_role === 'scanner' ? 'scanner' : 'guest';
    const now = new Date().toISOString();
    const report: FeedbackReport = {
      id: makeId('fb'),
      type: validation.value.type,
      subject: validation.value.subject,
      message: validation.value.message,
      ...(rawRoomId ? { room_id: rawRoomId } : {}),
      ...(validation.value.item_code ? { item_code: validation.value.item_code } : {}),
      reporter_name: actor
        ? actor.full_name
        : validation.value.reporter_name || (unauthRole === 'scanner' ? 'Scanner User' : 'Guest User'),
      ...(validation.value.reporter_contact
        ? { reporter_contact: validation.value.reporter_contact }
        : actor?.email
          ? { reporter_contact: actor.email }
          : {}),
      reporter_role: actor ? actor.role : unauthRole,
      ...(actor ? { submitted_by_id: actor.id } : {}),
      status: 'Open',
      created_at: now,
      updated_at: now,
    };

    db.feedback_reports.unshift(report);
    if (db.feedback_reports.length > 500) {
      db.feedback_reports.length = 500;
    }
    saveDatabase(db);
    return res.status(201).json({ report });
  });

  app.patch('/api/feedback/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor) {
      return res.status(401).json({ error: 'Sign in required to update feedback status.' });
    }

    const db = loadDatabase();
    const report = db.feedback_reports.find((r) => r.id === req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const room = report.room_id ? db.rooms.find((r) => r.id === report.room_id) : undefined;
    if (!canManageFeedbackReport(actor, report, room)) {
      return res.status(403).json({
        error: 'Only Super Admin or the assigned room Custodian can update this report.',
      });
    }

    const { status, admin_note } = req.body as { status?: unknown; admin_note?: unknown };
    if (status !== undefined) {
      if (typeof status !== 'string' || !isValidFeedbackStatus(status)) {
        return res.status(400).json({ error: 'Valid report status is required.' });
      }
      report.status = status;
    }

    if (admin_note !== undefined) {
      const trimmedNote = typeof admin_note === 'string' ? admin_note.trim() : '';
      if (trimmedNote.length > 1000) {
        return res.status(400).json({ error: 'Resolution note cannot exceed 1,000 characters.' });
      }
      report.admin_note = trimmedNote || undefined;
    }

    report.updated_at = new Date().toISOString();
    saveDatabase(db);
    return res.json(report);
  });

  app.delete('/api/feedback/:id', (req, res) => {
    const actor = resolveAuthenticatedActor(req);
    if (!actor || actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can delete feedback entries.' });
    }

    const db = loadDatabase();
    const idx = db.feedback_reports.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    db.feedback_reports.splice(idx, 1);
    saveDatabase(db);
    return res.json({ deleted: req.params.id });
  });

  // Vite dev middleware or static serving
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));
  if (isProd) {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoomMark server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RoomMark server:', err);
  process.exit(1);
});
