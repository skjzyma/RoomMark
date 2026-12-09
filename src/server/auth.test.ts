import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  revokeSessionToken,
  signSessionToken,
  toPublicPerson,
  verifyPassword,
  verifySessionToken,
  type ServerPerson,
} from './auth';

test('Password hashing and verification with scrypt works and rejects wrong passwords', () => {
  const hash = hashPassword('RoomMark2026!');
  assert.equal(verifyPassword('RoomMark2026!', hash), true);
  assert.equal(verifyPassword('wrong-pass', hash), false);
  assert.equal(verifyPassword('RoomMark2026!', undefined), false);
});

test('Session tokens sign, verify, and revoke accurately', () => {
  const person: ServerPerson = {
    id: 'person-ana',
    full_name: 'Ana Dela Cruz',
    email: 'ana.delacruz@stivalencia.edu.ph',
    role: 'custodian',
    is_active: true,
    password_hash: 'salt:hash',
  };

  const token = signSessionToken(person);
  const claims = verifySessionToken(token);
  assert.ok(claims);
  assert.equal(claims?.sub, 'person-ana');
  assert.equal(claims?.role, 'custodian');

  // Tampered token fails verification
  assert.equal(verifySessionToken(`${token}x`), null);

  // Revoked token fails verification
  revokeSessionToken(token);
  assert.equal(verifySessionToken(token), null);
});

test('toPublicPerson strips password_hash and exposes has_password', () => {
  const serverPerson: ServerPerson = {
    id: 'person-admin',
    full_name: 'Super Admin',
    email: 'admin@stivalencia.edu.ph',
    role: 'super_admin',
    is_active: true,
    password_hash: 'secret-salt:secret-hash',
  };

  const pub = toPublicPerson(serverPerson) as unknown as Record<string, unknown>;
  assert.equal(pub.has_password, true);
  assert.equal('password_hash' in pub, false);
});
