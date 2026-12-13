import fs from 'node:fs';
import path from 'node:path';
import { normalizeItemQuantity } from '../shared/roommarkRules';
import { createSeedDatabase, type ServerRoomMarkDatabase } from './seedData';

const DATA_DIR = process.env.ROOMMARK_DATA_DIR
  ? path.resolve(process.env.ROOMMARK_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'roommark.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

let memoryCache: ServerRoomMarkDatabase | null = null;

export function getUploadsDir(): string {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  return UPLOADS_DIR;
}

export function loadDatabase(): ServerRoomMarkDatabase {
  if (memoryCache) {
    return memoryCache;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as ServerRoomMarkDatabase;
      if (
        Array.isArray(parsed.school_years) &&
        Array.isArray(parsed.persons) &&
        Array.isArray(parsed.rooms) &&
        Array.isArray(parsed.items) &&
        Array.isArray(parsed.status_logs)
      ) {
        // Ensure backward-compatible migration for existing records
        parsed.persons = parsed.persons.map((p) => ({
          ...p,
          is_active: p.is_active !== false,
          password_hash: p.password_hash ?? null,
          last_login_at: p.last_login_at ?? null,
        }));
        parsed.items = parsed.items.map((item) => ({
          ...item,
          quantity: normalizeItemQuantity(item.quantity),
          image_url: typeof item.image_url === 'string' ? item.image_url : '',
        }));
        parsed.feedback_reports = Array.isArray(parsed.feedback_reports)
          ? parsed.feedback_reports
          : [];
        memoryCache = parsed;
        return memoryCache;
      }
    } catch {
      // Fall back to fresh seed if file is corrupted
    }
  }

  const seeded = createSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db: ServerRoomMarkDatabase): void {
  memoryCache = db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

export function resetDatabase(): ServerRoomMarkDatabase {
  const seeded = createSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}
