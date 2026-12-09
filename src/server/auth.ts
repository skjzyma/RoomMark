import crypto from 'node:crypto';
import type { Person } from '../shared/types';

export interface ServerPerson extends Person {
  password_hash?: string | null;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// In-memory revocation list for signed-out tokens
const revokedTokens = new Set<string>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyPlaintextSecretTimingSafe(input: string, secret: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(person: ServerPerson): string {
  const payload = {
    sub: person.id,
    role: person.role,
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
): { sub: string; role: 'super_admin' | 'custodian'; exp: number; jti: string } | null {
  if (!token || !token.includes('.')) {
    return null;
  }
  if (revokedTokens.has(token)) {
    return null;
  }
  const [encoded, providedSig] = token.split('.');
  if (!encoded || !providedSig) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      role?: string;
      exp?: number;
      jti?: string;
    };
    if (
      !parsed.sub ||
      (parsed.role !== 'super_admin' && parsed.role !== 'custodian') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now() ||
      !parsed.jti
    ) {
      return null;
    }
    return {
      sub: parsed.sub,
      role: parsed.role,
      exp: parsed.exp,
      jti: parsed.jti,
    };
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string | undefined): void {
  if (token) {
    revokedTokens.add(token);
  }
}

export function toPublicPerson(person: ServerPerson): Person {
  return {
    id: person.id,
    full_name: person.full_name,
    email: person.email,
    role: person.role,
    is_active: person.is_active !== false,
    has_password: Boolean(person.password_hash),
    last_login_at: person.last_login_at ?? null,
  };
}
