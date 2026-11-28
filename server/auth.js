import crypto from 'node:crypto';
import { MODELS } from './profile.js';

const STARTER_HEADS = new Set(['', 'leather_cap']);
const STARTER_CAPES = new Set(['', 'traveler']);
const ACTIVITIES_PACE = new Set(['light', 'moderate', 'high']);

const safeModel = (m) => (MODELS.includes(m) ? m : MODELS[0]);
const safeHead = (h) => (STARTER_HEADS.has(h) ? h : '');
const safeCape = (c) => (STARTER_CAPES.has(c) ? c : 'traveler');
const safeActivity = (a) => (ACTIVITIES_PACE.has(a) ? a : 'moderate');

const SECRET = process.env.AUTH_SECRET;
if (!SECRET) throw new Error('AUTH_SECRET is not set: refusing to start without a token signing secret.');
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // a week, then log in again

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signToken(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.u || !Number.isFinite(data.iat) || Date.now() - data.iat > TOKEN_TTL_MS) return null;
    return { username: data.u };
  } catch {
    return null;
  }
}

export function createAuthStore({ onSave } = {}) {
  const users = new Map();

  function load(rows = []) {
    for (const r of rows) {
      if (!r?.username || !r?.password_hash) continue;
      users.set(String(r.username).trim().toLowerCase(), {
        username: r.username,
        passwordHash: r.password_hash,
        color: r.color || '#6fa8dc',
        focus: r.focus || 'cardio',
        sleep: r.sleep || 'steady',
        activity: safeActivity(r.activity),
        model: safeModel(r.model),
        head: safeHead(r.head),
        cape: safeCape(r.cape),
      });
    }
  }

  const publicUser = (u) => ({
    username: u.username,
    color: u.color,
    focus: u.focus,
    sleep: u.sleep,
    activity: u.activity,
    model: u.model,
    head: u.head,
    cape: u.cape,
  });

  function register(username, password, profile = {}) {
    const u = String(username || '').trim();
    if (u.length < 2 || u.length > 20) {
      return { ok: false, status: 400, error: 'Username must be 2-20 characters.' };
    }
    if (typeof password !== 'string' || password.length < 4) {
      return { ok: false, status: 400, error: 'Password must be at least 4 characters.' };
    }
    const key = u.toLowerCase();
    if (users.has(key)) {
      return { ok: false, status: 409, error: 'Username already taken.' };
    }
    const user = {
      username: u,
      passwordHash: hashPassword(password),
      color: profile.color || '#6fa8dc',
      focus: profile.focus || 'cardio',
      sleep: profile.sleep || 'steady',
      activity: safeActivity(profile.activity),
      model: safeModel(profile.model),
      head: safeHead(profile.head),
      cape: safeCape(profile.cape),
    };
    users.set(key, user);
    onSave?.(user);
    return {
      ok: true,
      token: signToken(u),
      user: publicUser(user),
    };
  }

  function login(username, password) {
    const key = String(username || '').trim().toLowerCase();
    const user = users.get(key);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return { ok: false, status: 401, error: 'Invalid username or password.' };
    }
    return {
      ok: true,
      token: signToken(user.username),
      user: publicUser(user),
    };
  }

  function getUser(username) {
    const user = users.get(String(username || '').trim().toLowerCase());
    if (!user) return null;
    return publicUser(user);
  }

  return { register, login, getUser, load };
}
