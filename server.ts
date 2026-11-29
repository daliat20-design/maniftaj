import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type {
  AdminSessionInfo,
  ConfirmationSentStatus,
  PaymentStatus,
  PublicSessionInfo,
  RegisterPayload,
  RegistrationRecord,
  SessionConfig,
  SessionId,
} from './src/types.ts';
import { HOW_HEARD_OPTIONS } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const ADMIN_PATH = path.join(DATA_DIR, 'admin.json');

const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface StoreData {
  sessions: Record<SessionId, SessionConfig>;
  registrations: RegistrationRecord[];
}

interface AdminCredentialFile {
  salt: string;
  hash: string;
  createdAt: string;
}

const DEFAULT_STORE: StoreData = {
  sessions: {
    age_45_60: {
      id: 'age_45_60',
      title: 'נשים בגילאי 45 עד 60',
      dateLabel: '16.01.2027',
      timeLabel: '19:00 עד 20:15',
      location: 'מרכז קהילתי זאב גלר, כפר סבא',
      priceNis: 50,
      quota: 12,
      payboxUrl: 'https://links.payboxapp.com/BgygqM82s8b',
    },
    age_60_plus: {
      id: 'age_60_plus',
      title: 'נשים בגילאי 60+',
      dateLabel: '23.12.2027',
      timeLabel: '19:00 עד 20:15',
      location: 'מרכז קהילתי זאב גלר, כפר סבא',
      priceNis: 50,
      quota: 12,
      payboxUrl: 'https://links.payboxapp.com/BgygqM82s8b',
    },
  },
  registrations: [],
};

// Simple async mutex to serialize store mutations atomically
let lockQueue: Promise<void> = Promise.resolve();
function withStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  const result = lockQueue.then(fn, fn);
  lockQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readStore(): Promise<StoreData> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      sessions: {
        age_45_60: {
          ...DEFAULT_STORE.sessions.age_45_60,
          ...(parsed.sessions?.age_45_60 ?? {}),
        },
        age_60_plus: {
          ...DEFAULT_STORE.sessions.age_60_plus,
          ...(parsed.sessions?.age_60_plus ?? {}),
        },
      },
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
    };
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      await writeStore(DEFAULT_STORE);
      return structuredClone(DEFAULT_STORE);
    }
    throw err;
  }
}

async function writeStore(data: StoreData): Promise<void> {
  await ensureDataDir();
  const tmpPath = `${STORE_PATH}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, STORE_PATH);
}

async function readAdminCredentials(): Promise<AdminCredentialFile | null> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(ADMIN_PATH, 'utf8');
    const parsed = JSON.parse(raw) as AdminCredentialFile;
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      return null;
    }
    throw err;
  }
}

async function writeAdminCredentials(creds: AdminCredentialFile): Promise<void> {
  await ensureDataDir();
  const tmpPath = `${ADMIN_PATH}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmpPath, JSON.stringify(creds, null, 2), 'utf8');
  await fs.rename(tmpPath, ADMIN_PATH);
}

function getEnvPasscode(): string {
  return (process.env.ORGANIZER_PASSCODE ?? '').trim();
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function timingSafeEqualsStr(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signAdminToken(): string {
  const payload = {
    role: 'organizer',
    exp: Date.now() + 12 * 60 * 60 * 1000,
    jti: crypto.randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return payload.role === 'organizer' && typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'נדרשת התחברות לממשק הניהול' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'פג תוקף ההתחברות, אנא התחברי מחדש' });
    return;
  }
  next();
}

function normalizeIsraeliPhone(raw: string): string | null {
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+972')) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('972')) {
    digits = '0' + digits.slice(3);
  }
  digits = digits.replace(/\D/g, '');
  if (!/^05\d{8}$/.test(digits)) {
    return null;
  }
  return digits;
}

function formatIsraeliPhone(normalized: string): string {
  return `${normalized.slice(0, 3)}-${normalized.slice(3)}`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 150;
}

function isSafeHttpUrl(urlStr: string): boolean {
  if (!urlStr) return true;
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatIsraelTimestamp(isoString: string): string {
  const date = new Date(isoString);
  const formatted = new Intl.DateTimeFormat('he-IL', {
    timeZone: 'Asia/Jerusalem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return formatted;
}

function buildPublicSessions(store: StoreData): PublicSessionInfo[] {
  const order: SessionId[] = ['age_45_60', 'age_60_plus'];
  return order.map((id) => {
    const cfg = store.sessions[id];
    const registeredCount = store.registrations.filter(
      (r) => r.sessionId === id && r.registrationStatus === 'רשומה'
    ).length;
    const waitlistCount = store.registrations.filter(
      (r) => r.sessionId === id && r.registrationStatus === 'רשימת המתנה'
    ).length;
    const remainingSpots = Math.max(0, cfg.quota - registeredCount);
    return {
      id: cfg.id,
      title: cfg.title,
      dateLabel: cfg.dateLabel,
      timeLabel: cfg.timeLabel,
      location: cfg.location,
      priceNis: cfg.priceNis,
      quota: cfg.quota,
      registeredCount,
      waitlistCount,
      remainingSpots,
      isFull: remainingSpots === 0,
    };
  });
}

function buildAdminSessions(store: StoreData): AdminSessionInfo[] {
  return buildPublicSessions(store).map((pub) => ({
    ...pub,
    payboxUrl: store.sessions[pub.id].payboxUrl,
  }));
}

function sanitizeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/^[\s\uFEFF\xA0]+/, '');
  const safe = /^[=+\-@\t\r]/.test(trimmedLeading) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // Public: session availability (no PII, no PayBox URLs exposed directly)
  app.get('/api/sessions', async (_req: Request, res: Response) => {
    try {
      const store = await readStore();
      res.json({ sessions: buildPublicSessions(store) });
    } catch (err) {
      console.error('Error fetching sessions:', err);
      res.status(500).json({ error: 'אירעה שגיאה בטעינת פרטי המפגשים' });
    }
  });

  // Public: submit registration
  app.post('/api/register', async (req: Request, res: Response) => {
    const body = req.body as Partial<RegisterPayload> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'בקשה לא תקינה' });
      return;
    }

    const sessionId = body.sessionId;
    if (sessionId !== 'age_45_60' && sessionId !== 'age_60_plus') {
      res.status(400).json({ error: 'יש לבחור מפגש מהרשימה' });
      return;
    }

    const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
    const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const howHeard = typeof body.howHeard === 'string' ? body.howHeard.trim() : '';
    const updatesConsent = Boolean(body.updatesConsent);
    const joinWaitlist = Boolean(body.joinWaitlist);

    if (!firstName || firstName.length > 80) {
      res.status(400).json({ error: 'יש להזין שם פרטי תקין' });
      return;
    }
    if (!lastName || lastName.length > 80) {
      res.status(400).json({ error: 'יש להזין שם משפחה תקין' });
      return;
    }

    const normalizedPhone = normalizeIsraeliPhone(rawPhone);
    if (!normalizedPhone) {
      res.status(400).json({ error: 'יש להזין מספר טלפון נייד ישראלי תקין (לדוגמה 050-1234567)' });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'יש להזין כתובת מייל תקינה' });
      return;
    }

    if (!city || city.length > 100) {
      res.status(400).json({ error: 'יש להזין יישוב מגורים' });
      return;
    }

    if (
      !howHeard ||
      !(HOW_HEARD_OPTIONS as readonly string[]).includes(howHeard)
    ) {
      res.status(400).json({ error: 'יש לבחור איך שמעת עלינו' });
      return;
    }

    try {
      const outcome = await withStoreLock(async () => {
        const store = await readStore();
        const session = store.sessions[sessionId];

        // Prevent duplicate registration for the same session by normalized phone
        const duplicate = store.registrations.find(
          (r) => r.sessionId === sessionId && r.normalizedPhone === normalizedPhone
        );
        if (duplicate) {
          return {
            status: 409 as const,
            body: {
              code: 'DUPLICATE_PHONE',
              error:
                'מספר טלפון זה כבר רשום למפגש שנבחר. אם יש צורך בעדכון פרטים, ניתן ליצור קשר עם דלית ואלסי.',
            },
          };
        }

        const currentRegistered = store.registrations.filter(
          (r) => r.sessionId === sessionId && r.registrationStatus === 'רשומה'
        ).length;
        const isFull = currentRegistered >= session.quota;

        if (isFull && !joinWaitlist) {
          return {
            status: 409 as const,
            body: {
              code: 'SESSION_FULL',
              error: 'המפגש שנבחר התמלא כרגע. באפשרותך להצטרף לרשימת ההמתנה.',
            },
          };
        }

        const nowIso = new Date().toISOString();
        const registrationStatus = isFull ? 'רשימת המתנה' : 'רשומה';
        const paymentStatus = isFull ? 'רשימת המתנה' : 'ממתינה לתשלום';

        const record: RegistrationRecord = {
          id: crypto.randomUUID(),
          createdAt: nowIso,
          createdAtFormatted: formatIsraelTimestamp(nowIso),
          sessionId,
          sessionTitle: session.title,
          sessionDateLabel: session.dateLabel,
          firstName,
          lastName,
          phone: formatIsraeliPhone(normalizedPhone),
          normalizedPhone,
          email,
          city,
          howHeard: howHeard || 'לא צוין',
          updatesConsent,
          registrationStatus,
          paymentStatus,
          paidAmount: 0,
          confirmationSentStatus: 'טרם נשלח',
        };

        store.registrations.push(record);
        await writeStore(store);

        return {
          status: 201 as const,
          body: {
            success: true,
            registrationId: record.id,
            registrationStatus: record.registrationStatus,
            fullName: `${record.firstName} ${record.lastName}`,
            sessionTitle: session.title,
            dateLabel: session.dateLabel,
            timeLabel: session.timeLabel,
            location: session.location,
            priceNis: session.priceNis,
            payboxUrl:
              record.registrationStatus === 'רשומה' && session.payboxUrl
                ? session.payboxUrl
                : null,
          },
        };
      });

      res.status(outcome.status).json(outcome.body);
    } catch (err) {
      console.error('Error creating registration:', err);
      res.status(500).json({ error: 'אירעה שגיאה בשמירת ההרשמה, אנא נסי שוב' });
    }
  });

  // Admin Auth status
  app.get('/api/admin/auth-status', async (_req: Request, res: Response) => {
    const envPass = getEnvPasscode();
    if (envPass) {
      res.json({ needsSetup: false, source: 'env' });
      return;
    }
    const creds = await readAdminCredentials();
    res.json({ needsSetup: !creds, source: creds ? 'claimed' : 'none' });
  });

  // First-run one-time admin passcode setup (only when ORGANIZER_PASSCODE is unset and no hash exists)
  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    if (getEnvPasscode()) {
      res.status(403).json({ error: 'סיסמת הניהול מוגדרת בהגדרות השרת' });
      return;
    }
    const existing = await readAdminCredentials();
    if (existing) {
      res.status(403).json({ error: 'סיסמת הניהול כבר הוגדרה בעבר' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'יש לבחור סיסמה באורך 4 תווים לפחות' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(passcode, salt);
    await writeAdminCredentials({
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });

    const token = signAdminToken();
    res.json({ token });
  });

  // Admin Login
  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'יש להזין סיסמת ניהול' });
      return;
    }

    const envPass = getEnvPasscode();
    if (envPass) {
      if (!timingSafeEqualsStr(passcode, envPass)) {
        res.status(401).json({ error: 'סיסמה שגויה' });
        return;
      }
      res.json({ token: signAdminToken() });
      return;
    }

    const creds = await readAdminCredentials();
    if (!creds) {
      res.status(400).json({ error: 'טרם הוגדרה סיסמת ניהול' });
      return;
    }

    const attemptHash = hashPasscode(passcode, creds.salt);
    if (!timingSafeEqualsStr(attemptHash, creds.hash)) {
      res.status(401).json({ error: 'סיסמה שגויה' });
      return;
    }

    res.json({ token: signAdminToken() });
  });

  // Protected Admin: Dashboard data (all registrations + full session configs incl. PayBox links)
  app.get('/api/admin/dashboard', requireAdminAuth, async (_req: Request, res: Response) => {
    try {
      const store = await readStore();
      res.json({
        sessions: buildAdminSessions(store),
        registrations: [...store.registrations].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        ),
      });
    } catch (err) {
      console.error('Error loading admin dashboard:', err);
      res.status(500).json({ error: 'שגיאה בטעינת נתוני הניהול' });
    }
  });

  // Protected Admin: Update registrant payment status, amount, confirmation status, or promote from waitlist
  app.patch(
    '/api/admin/registrations/:id',
    requireAdminAuth,
    async (req: Request, res: Response) => {
      const { id } = req.params;
      const body = req.body as {
        paymentStatus?: PaymentStatus;
        paidAmount?: number;
        confirmationSentStatus?: ConfirmationSentStatus;
        promoteToRegistered?: boolean;
      };

      try {
        const result = await withStoreLock(async () => {
          const store = await readStore();
          const idx = store.registrations.findIndex((r) => r.id === id);
          if (idx === -1) {
            return { status: 404 as const, body: { error: 'הרשומה לא נמצאה' } };
          }

          const record = { ...store.registrations[idx] };

          if (body.promoteToRegistered && record.registrationStatus === 'רשימת המתנה') {
            record.registrationStatus = 'רשומה';
            if (record.paymentStatus === 'רשימת המתנה') {
              record.paymentStatus = 'ממתינה לתשלום';
            }
          }

          if (body.paymentStatus !== undefined) {
            const allowed: PaymentStatus[] = ['ממתינה לתשלום', 'שולם', 'רשימת המתנה'];
            if (!allowed.includes(body.paymentStatus)) {
              return { status: 400 as const, body: { error: 'סטטוס תשלום לא תקין' } };
            }
            record.paymentStatus = body.paymentStatus;
            if (body.paymentStatus === 'שולם' && body.paidAmount === undefined && record.paidAmount === 0) {
              record.paidAmount = store.sessions[record.sessionId].priceNis;
            }
            if (body.paymentStatus === 'ממתינה לתשלום' && body.paidAmount === undefined) {
              record.paidAmount = 0;
            }
          }

          if (body.paidAmount !== undefined) {
            const amount = Number(body.paidAmount);
            if (!Number.isFinite(amount) || amount < 0 || amount > 10000) {
              return { status: 400 as const, body: { error: 'סכום לא תקין' } };
            }
            record.paidAmount = Math.round(amount);
          }

          if (body.confirmationSentStatus !== undefined) {
            const allowedConf: ConfirmationSentStatus[] = [
              'טרם נשלח',
              'נשלח בוואטסאפ',
              'נשלח במייל',
            ];
            if (!allowedConf.includes(body.confirmationSentStatus)) {
              return { status: 400 as const, body: { error: 'סטטוס שליחת אישור לא תקין' } };
            }
            record.confirmationSentStatus = body.confirmationSentStatus;
          }

          store.registrations[idx] = record;
          await writeStore(store);
          return { status: 200 as const, body: { registration: record } };
        });

        res.status(result.status).json(result.body);
      } catch (err) {
        console.error('Error updating registration:', err);
        res.status(500).json({ error: 'שגיאה בעדכון פרטי הנרשמת' });
      }
    }
  );

  // Protected Admin: Delete a registration
  app.delete(
    '/api/admin/registrations/:id',
    requireAdminAuth,
    async (req: Request, res: Response) => {
      const { id } = req.params;
      try {
        const result = await withStoreLock(async () => {
          const store = await readStore();
          const before = store.registrations.length;
          store.registrations = store.registrations.filter((r) => r.id !== id);
          if (store.registrations.length === before) {
            return { status: 404 as const, body: { error: 'הרשומה לא נמצאה' } };
          }
          await writeStore(store);
          return { status: 200 as const, body: { success: true } };
        });

        res.status(result.status).json(result.body);
      } catch (err) {
        console.error('Error deleting registration:', err);
        res.status(500).json({ error: 'שגיאה במחיקת הרשומה' });
      }
    }
  );

  // Protected Admin: Update session configs (date, quota, PayBox link)
  app.put('/api/admin/sessions', requireAdminAuth, async (req: Request, res: Response) => {
    const incoming = req.body?.sessions as Array<{
      id: SessionId;
      dateLabel: string;
      quota: number;
      payboxUrl: string;
    }>;

    if (!Array.isArray(incoming)) {
      res.status(400).json({ error: 'נתוני מפגשים לא תקינים' });
      return;
    }

    for (const item of incoming) {
      if (item.id !== 'age_45_60' && item.id !== 'age_60_plus') {
        res.status(400).json({ error: 'מזהה מפגש לא תקין' });
        return;
      }
      const quota = Number(item.quota);
      if (!Number.isInteger(quota) || quota < 1 || quota > 500) {
        res.status(400).json({ error: 'מכסת משתתפות חייבת להיות מספר שלם בין 1 ל-500' });
        return;
      }
      const paybox = typeof item.payboxUrl === 'string' ? item.payboxUrl.trim() : '';
      if (!isSafeHttpUrl(paybox)) {
        res.status(400).json({ error: 'קישור הפייבוקס חייב להתחיל ב-https:// או http://' });
        return;
      }
    }

    try {
      const updated = await withStoreLock(async () => {
        const store = await readStore();
        for (const item of incoming) {
          const existing = store.sessions[item.id];
          store.sessions[item.id] = {
            ...existing,
            dateLabel:
              typeof item.dateLabel === 'string' && item.dateLabel.trim()
                ? item.dateLabel.trim().slice(0, 120)
                : 'בקרוב — יעודכן בהגדרות המפגש',
            quota: Number(item.quota),
            payboxUrl: typeof item.payboxUrl === 'string' ? item.payboxUrl.trim().slice(0, 500) : '',
          };
        }
        await writeStore(store);
        return buildAdminSessions(store);
      });

      res.json({ sessions: updated });
    } catch (err) {
      console.error('Error updating sessions:', err);
      res.status(500).json({ error: 'שגיאה בשמירת הגדרות המפגשים' });
    }
  });

  // Protected Admin: Export CSV (UTF-8 BOM for Hebrew in Excel / Google Sheets)
  app.get('/api/admin/export.csv', requireAdminAuth, async (_req: Request, res: Response) => {
    try {
      const store = await readStore();
      const headers = [
        'תאריך ושעת הרשמה',
        'מפגש',
        'תאריך מפגש',
        'שם פרטי',
        'שם משפחה',
        'מספר טלפון נייד',
        'כתובת מייל',
        'יישוב מגורים',
        'איך שמעת עלינו?',
        'אישור קבלת עדכונים',
        'סטטוס הרשמה',
        'סטטוס תשלום',
        'סכום ששולם (ש"ח)',
        'סטטוס שליחת אישור הרשמה',
      ];

      const rows = store.registrations.map((r) => [
        r.createdAtFormatted,
        r.sessionTitle,
        r.sessionDateLabel,
        r.firstName,
        r.lastName,
        r.phone,
        r.email,
        r.city,
        r.howHeard,
        r.updatesConsent ? 'כן' : 'לא',
        r.registrationStatus,
        r.paymentStatus,
        r.paidAmount,
        r.confirmationSentStatus,
      ]);

      const csvLines = [headers, ...rows].map((row) =>
        row.map((cell) => sanitizeCsvCell(cell)).join(',')
      );
      const csvContent = '\uFEFF' + csvLines.join('\r\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="ma-niftach-registrations.csv"'
      );
      res.send(csvContent);
    } catch (err) {
      console.error('Error exporting CSV:', err);
      res.status(500).json({ error: 'שגיאה בייצוא הקובץ' });
    }
  });

  // Vite in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    app.use(express.static(path.resolve(__dirname, 'public')));
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
