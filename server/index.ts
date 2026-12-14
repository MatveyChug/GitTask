import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { validateImportedStore } from '../src/utils/storageAndSeed';
import { normalizeSelectedCurrencies } from '../src/utils/currencies';
import {
  canClaimInitialPassword,
  checkLoginRateLimit,
  claimInitialPassword,
  clearLoginFailures,
  clearSessionCookie,
  createSessionToken,
  isAuthEnabled,
  isAuthenticatedRequest,
  loadOrCreateSessionSecret,
  recordFailedLogin,
  setSessionCookie,
  verifyPassword,
} from './auth';
import { StoreManager } from './storage';
import { getHeaderWidgetsData } from './widgets';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveProjectRoot(): string {
  // В собранном виде server.js лежит в корне проекта; в dev (server/index.ts) — на уровень выше.
  const directDist = path.resolve(__dirname, 'dist');
  const parentDist = path.resolve(__dirname, '..', 'dist');
  if (fs.existsSync(directDist)) return __dirname;
  if (fs.existsSync(parentDist)) return path.resolve(__dirname, '..');
  return path.basename(__dirname) === 'server'
    ? path.resolve(__dirname, '..')
    : __dirname;
}

const projectRoot = resolveProjectRoot();
const dataDir = path.resolve(projectRoot, process.env.DATA_DIR || './data');
const distDir = path.resolve(projectRoot, 'dist');

const sessionSecret = loadOrCreateSessionSecret(dataDir);
const storeManager = new StoreManager(dataDir);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  const state = storeManager.getState();
  res.json({
    ok: true,
    authRequired: isAuthEnabled(dataDir),
    canSetupPassword: canClaimInitialPassword(dataDir),
    revision: state.revision,
    updatedAt: state.updatedAt,
  });
});

app.get('/api/auth/status', (req: Request, res: Response) => {
  res.json({
    authRequired: isAuthEnabled(dataDir),
    authenticated: isAuthenticatedRequest(req, sessionSecret, dataDir),
    canSetupPassword: canClaimInitialPassword(dataDir),
  });
});

app.post('/api/auth/setup-password', (req: Request, res: Response) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rememberDevice = req.body?.rememberDevice !== false;
  const result = claimInitialPassword(dataDir, password);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  const token = createSessionToken(sessionSecret, rememberDevice);
  setSessionCookie(req, res, token, rememberDevice);
  res.json({ ok: true, authRequired: true, token });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  if (!isAuthEnabled(dataDir)) {
    res.json({ ok: true, authRequired: false });
    return;
  }

  const limit = checkLoginRateLimit(req);
  if (!limit.allowed) {
    res.status(429).json({
      error: 'Слишком много попыток входа. Попробуйте позже.',
      retryAfterSec: limit.retryAfterSec,
    });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rememberDevice = req.body?.rememberDevice !== false;
  if (!password || !verifyPassword(password, dataDir)) {
    recordFailedLogin(req);
    res.status(401).json({ error: 'Неверный пароль' });
    return;
  }

  clearLoginFailures(req);
  const token = createSessionToken(sessionSecret, rememberDevice);
  setSessionCookie(req, res, token, rememberDevice);
  res.json({ ok: true, authRequired: true, token });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isAuthenticatedRequest(req, sessionSecret, dataDir)) {
    res.status(401).json({ error: 'Требуется авторизация' });
    return;
  }
  next();
}

app.get('/api/store', requireAuth, (req: Request, res: Response) => {
  const current = storeManager.getState();
  const sinceRaw = req.query.since;
  const since = typeof sinceRaw === 'string' ? Number(sinceRaw) : NaN;

  if (Number.isInteger(since) && since === current.revision) {
    res.json({
      unchanged: true,
      revision: current.revision,
      updatedAt: current.updatedAt,
    });
    return;
  }

  res.json({
    unchanged: false,
    store: current.store,
    revision: current.revision,
    updatedAt: current.updatedAt,
    isInitialSeed: current.isInitialSeed,
  });
});

app.put('/api/store', requireAuth, async (req: Request, res: Response) => {
  const validated = validateImportedStore(req.body?.store);
  if (!validated) {
    res.status(400).json({ error: 'Некорректная структура данных' });
    return;
  }

  const baseRevision =
    typeof req.body?.baseRevision === 'number' && Number.isInteger(req.body.baseRevision)
      ? req.body.baseRevision
      : undefined;
  const force = Boolean(req.body?.force);

  try {
    const result = await storeManager.save(validated, { baseRevision, force });
    if (!result.ok) {
      res.status(409).json({
        error: 'conflict',
        store: result.record.store,
        revision: result.record.revision,
        updatedAt: result.record.updatedAt,
        isInitialSeed: result.record.isInitialSeed,
      });
      return;
    }

    res.json({
      ok: true,
      revision: result.record.revision,
      updatedAt: result.record.updatedAt,
    });
  } catch (err) {
    console.error('Failed to save store:', err);
    res.status(500).json({ error: 'Не удалось сохранить данные на сервере' });
  }
});

app.get('/api/widgets', requireAuth, async (req: Request, res: Response) => {
  const rawLat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
  const rawLon = typeof req.query.lon === 'string' ? Number(req.query.lon) : NaN;
  const rawCity = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 60) : '';
  const rawCurrencies =
    typeof req.query.currencies === 'string'
      ? normalizeSelectedCurrencies(req.query.currencies.split(','))
      : undefined;

  const location =
    Number.isFinite(rawLat) &&
    rawLat >= -90 &&
    rawLat <= 90 &&
    Number.isFinite(rawLon) &&
    rawLon >= -180 &&
    rawLon <= 180
      ? { lat: rawLat, lon: rawLon, city: rawCity || undefined }
      : undefined;

  const data = await getHeaderWidgetsData(location, rawCurrencies);
  res.json(data);
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

const isDevServer = process.argv.includes('--dev');
const isDevApiOnly = process.argv.includes('--dev-api');
const port = isDevServer
  ? 3000
  : Number(
      isDevApiOnly ? process.env.API_PORT || 3001 : process.env.PORT || 3000
    );
const host = process.env.HOST || '0.0.0.0';

async function startServer(): Promise<void> {
  if (isDevServer) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (!isDevApiOnly && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, host, () => {
    console.log(
      `[GitTask] Server listening on http://${host}:${port} (data: ${dataDir}, auth: ${
        isAuthEnabled(dataDir) ? 'enabled' : 'disabled'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('[GitTask] Failed to start server:', err);
  process.exit(1);
});
