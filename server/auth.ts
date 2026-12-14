import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';

const SESSION_COOKIE_NAME = 'gittask_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SHORT_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const ADMIN_PASSWORD_FILENAME = '.admin-password.json';

interface SessionPayload {
  v: 1;
  exp: number;
}

interface AttemptRecord {
  count: number;
  resetAt: number;
}

interface StoredAdminPassword {
  algorithm: 'scrypt';
  salt: string;
  hash: string;
  createdAt: number;
}

const loginAttempts = new Map<string, AttemptRecord>();

export function getConfiguredPassword(): string {
  return process.env.APP_PASSWORD?.trim() ?? '';
}

function resolveAdminPasswordPath(dataDir?: string): string | null {
  if (!dataDir) return null;
  const resolvedBase = path.resolve(dataDir);
  const candidate = path.resolve(resolvedBase, ADMIN_PASSWORD_FILENAME);
  if (!candidate.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return candidate;
}

function readStoredAdminPassword(dataDir?: string): StoredAdminPassword | null {
  const filePath = resolveAdminPasswordPath(dataDir);
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminPassword>;
    if (
      parsed.algorithm === 'scrypt' &&
      typeof parsed.salt === 'string' &&
      parsed.salt.length >= 16 &&
      typeof parsed.hash === 'string' &&
      parsed.hash.length >= 64
    ) {
      return {
        algorithm: 'scrypt',
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      };
    }
  } catch {
    // Ignore malformed file
  }
  return null;
}

export function getAuthSource(dataDir?: string): 'env' | 'claimed' | 'none' {
  if (getConfiguredPassword().length > 0) return 'env';
  if (readStoredAdminPassword(dataDir)) return 'claimed';
  return 'none';
}

export function isAuthEnabled(dataDir?: string): boolean {
  return getAuthSource(dataDir) !== 'none';
}

export function canClaimInitialPassword(dataDir?: string): boolean {
  return Boolean(dataDir) && getAuthSource(dataDir) === 'none';
}

export function claimInitialPassword(
  dataDir: string,
  password: string
): { ok: true } | { ok: false; status: number; error: string } {
  const trimmed = password.trim();
  if (trimmed.length < 4 || trimmed.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Пароль должен содержать от 4 до 128 символов',
    };
  }

  if (getAuthSource(dataDir) !== 'none') {
    return {
      ok: false,
      status: 409,
      error: 'Пароль на сервере уже задан',
    };
  }

  const filePath = resolveAdminPasswordPath(dataDir);
  if (!filePath) {
    return { ok: false, status: 500, error: 'Некорректная директория данных' };
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(trimmed, salt, 64).toString('hex');
  const record: StoredAdminPassword = {
    algorithm: 'scrypt',
    salt,
    hash,
    createdAt: Date.now(),
  };

  try {
    fs.writeFileSync(filePath, JSON.stringify(record, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
      flag: 'wx',
    });
    return { ok: true };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'EEXIST') {
      return { ok: false, status: 409, error: 'Пароль на сервере уже задан' };
    }
    return { ok: false, status: 500, error: 'Не удалось сохранить пароль' };
  }
}

export function loadOrCreateSessionSecret(dataDir: string): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return fromEnv;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = path.join(dataDir, '.session-secret');
  try {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) {
      return existing;
    }
  } catch {
    // Файл ещё не создан
  }

  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function verifyPassword(candidate: string, dataDir?: string): boolean {
  const envExpected = getConfiguredPassword();
  if (envExpected.length > 0) {
    return crypto.timingSafeEqual(sha256(candidate), sha256(envExpected));
  }

  const claimed = readStoredAdminPassword(dataDir);
  if (claimed) {
    const candidateHash = crypto.scryptSync(candidate.trim(), claimed.salt, 64);
    const expectedHash = Buffer.from(claimed.hash, 'hex');
    if (candidateHash.length !== expectedHash.length) return false;
    return crypto.timingSafeEqual(candidateHash, expectedHash);
  }

  return true;
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
}

export function createSessionToken(secret: string, rememberDevice = true): string {
  const ttl = rememberDevice ? SESSION_TTL_MS : SHORT_SESSION_TTL_MS;
  const payload: SessionPayload = {
    v: 1,
    exp: Date.now() + ttl,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | undefined, secret: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return false;

  const expectedSignature = signPayload(encodedPayload, secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    return parsed.v === 1 && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      result[key] = rawValue;
    }
  }
  return result;
}

export function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return undefined;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim();
}

export function isAuthenticatedRequest(req: Request, secret: string, dataDir?: string): boolean {
  if (!isAuthEnabled(dataDir)) return true;
  const bearerToken = extractBearerToken(req);
  if (bearerToken && verifySessionToken(bearerToken, secret)) {
    return true;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME], secret);
}

function isRequestHttps(req: Request): boolean {
  if (req.secure) return true;
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.startsWith('https://')) {
    return true;
  }
  return false;
}

export function setSessionCookie(
  req: Request,
  res: Response,
  token: string,
  rememberDevice = true
): void {
  const maxAgeSec = Math.floor(
    (rememberDevice ? SESSION_TTL_MS : SHORT_SESSION_TTL_MS) / 1000
  );
  const https = isRequestHttps(req);
  const attributes = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (rememberDevice) {
    attributes.push(`Max-Age=${maxAgeSec}`);
  }
  if (https) {
    attributes.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isRequestHttps(req);
  const attributes = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    https ? 'SameSite=None' : 'SameSite=Lax',
    'Max-Age=0',
  ];
  if (https) {
    attributes.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

function getClientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function checkLoginRateLimit(
  req: Request
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const key = getClientKey(req);
  const now = Date.now();
  const existing = loginAttempts.get(key);

  if (!existing || existing.resetAt <= now) {
    return { allowed: true };
  }

  if (existing.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return { allowed: true };
}

export function recordFailedLogin(req: Request): void {
  const key = getClientKey(req);
  const now = Date.now();

  if (loginAttempts.size > 1000) {
    for (const [k, record] of loginAttempts.entries()) {
      if (record.resetAt <= now) loginAttempts.delete(k);
    }
  }

  const existing = loginAttempts.get(key);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export function clearLoginFailures(req: Request): void {
  loginAttempts.delete(getClientKey(req));
}
