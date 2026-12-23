import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApps, getApp, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read Firebase projectId from firebase-applet-config.json (verifyIdToken needs no IAM)
const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
if (fs.existsSync(configPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

const adminApp =
  firebaseProjectId
    ? getApps().length
      ? getApp()
      : initializeAdminApp({ projectId: firebaseProjectId })
    : null;

interface AuthedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    email_verified?: boolean;
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!adminApp) {
    res.status(503).json({ error: 'Dịch vụ xác thực chưa sẵn sàng.' });
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Yêu cầu đăng nhập để thực hiện thao tác này.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ.' });
    return;
  }

  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      email_verified: decoded.email_verified,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
  }
}

// --- Nominatim Geocoding Engine with strict 1.1s rate limiting ---
const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_USER_AGENT = 'ClientFinder/1.0 (Internal Service Company Directory)';
const MIN_REQUEST_INTERVAL_MS = 1100;

let lastNominatimCallAt = 0;
let queueChain: Promise<unknown> = Promise.resolve();

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function queryNominatim(queryText: string, countryCode?: string): Promise<{ latitude: number; longitude: number; displayName: string } | null> {
  const trimmed = queryText.trim();
  if (!trimmed) return null;

  const waitTime = Math.max(0, lastNominatimCallAt + MIN_REQUEST_INTERVAL_MS - Date.now());
  if (waitTime > 0) {
    await delay(waitTime);
  }
  lastNominatimCallAt = Date.now();

  const url = new URL(NOMINATIM_ENDPOINT);
  url.searchParams.set('q', trimmed);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '1');
  url.searchParams.set('accept-language', 'vi');
  if (countryCode) {
    url.searchParams.set('countrycodes', countryCode);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': NOMINATIM_USER_AGENT,
        'Accept-Language': 'vi,en;q=0.8',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    if (!Array.isArray(data) || data.length === 0) {
      return null;
    }

    const first = data[0];
    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return null;
    }

    return {
      latitude: lat,
      longitude: lon,
      displayName: typeof first.display_name === 'string' ? first.display_name : trimmed,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function geocodeAddressProgressive(rawAddress: string): Promise<{ latitude: number | null; longitude: number | null; displayName: string | null }> {
  const clean = rawAddress.trim().slice(0, 400);
  if (!clean) {
    return { latitude: null, longitude: null, displayName: null };
  }

  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  // Build progressive candidates: full VN -> drop first part -> drop second part -> full global
  const candidates: Array<{ query: string; country?: string }> = [
    { query: clean, country: 'vn' },
  ];

  if (parts.length >= 2) {
    candidates.push({ query: parts.slice(1).join(', '), country: 'vn' });
  }
  if (parts.length >= 3) {
    candidates.push({ query: parts.slice(2).join(', '), country: 'vn' });
  }

  // Final fallback without country filter
  candidates.push({ query: clean });

  for (const candidate of candidates) {
    const found = await queryNominatim(candidate.query, candidate.country);
    if (found) {
      return {
        latitude: found.latitude,
        longitude: found.longitude,
        displayName: found.displayName,
      };
    }
  }

  return { latitude: null, longitude: null, displayName: null };
}

function enqueueGeocode<T>(task: () => Promise<T>): Promise<T> {
  const result = queueChain.then(task, task);
  queueChain = result.catch(() => undefined);
  return result;
}

const geocodeSingleSchema = z.object({
  id: z.string().max(128).optional(),
  address: z.string().trim().min(1).max(400),
});

const geocodeBatchSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        address: z.string().trim().min(1).max(400),
      })
    )
    .max(50),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Basic security headers (do not set X-Frame-Options because AI Studio runs in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Single company geocoding (server-side Nominatim)
  app.post('/api/geocode', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = geocodeSingleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Địa chỉ không hợp lệ.' });
      return;
    }

    const result = await enqueueGeocode(() => geocodeAddressProgressive(parsed.data.address));
    res.json({
      id: parsed.data.id ?? null,
      latitude: result.latitude,
      longitude: result.longitude,
      displayName: result.displayName,
    });
  });

  // Batch geocoding for pending companies (max 10 processed per request)
  app.post('/api/geocode-batch', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = geocodeBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Danh sách công ty cần xác định toạ độ không hợp lệ.' });
      return;
    }

    const MAX_PER_BATCH = 10;
    const toProcess = parsed.data.items.slice(0, MAX_PER_BATCH);
    const remaining = Math.max(0, parsed.data.items.length - toProcess.length);

    const results: Array<{ id: string; latitude: number | null; longitude: number | null }> = [];
    for (const item of toProcess) {
      const geo = await enqueueGeocode(() => geocodeAddressProgressive(item.address));
      results.push({
        id: item.id,
        latitude: geo.latitude,
        longitude: geo.longitude,
      });
    }

    res.json({
      results,
      updatedCount: results.filter((r) => r.latitude !== null && r.longitude !== null).length,
      processedCount: results.length,
      remainingCount: remaining,
    });
  });

  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClientFinder server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ClientFinder server:', err);
  process.exit(1);
});
