import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AGE_GROUP_OPTIONS,
  HOW_HEARD_OPTIONS,
  type AdminUserRecord,
  type ConfirmationSentStatus,
  type PaymentStatus,
  type PublicSessionInfo,
  type RegisterPayload,
  type RegisterResponse,
  type RegistrationRecord,
  type SessionId,
} from '../types';

export const PRIMARY_ADMIN_EMAIL = 'daliat20@gmail.com';
export const COHOST_ADMIN_EMAIL = 'elsiesissmwm@gmail.com';
export const BIT_GROUP_URL = 'https://www.bitpay.co.il/app/share-info?i=RD1Hw-G6&j=true';
const SESSION_IDS: SessionId[] = ['age_45_60', 'age_60_plus'];

export const DEFAULT_SESSIONS: Record<SessionId, Omit<PublicSessionInfo, 'remainingSpots' | 'isFull'>> = {
  age_45_60: {
    id: 'age_45_60',
    title: 'מפגש יום רביעי',
    dateLabel: '23.12.2026',
    timeLabel: '19:00 עד 20:15',
    location: 'מרכז קהילתי זאב גלר, כפר סבא',
    priceNis: 50,
    quota: 30,
    registeredCount: 0,
    waitlistCount: 0,
    payboxUrl: BIT_GROUP_URL,
  },
  age_60_plus: {
    id: 'age_60_plus',
    title: 'מפגש יום ראשון',
    dateLabel: '27.12.2026',
    timeLabel: '19:00 עד 20:15',
    location: 'מרכז קהילתי זאב גלר, כפר סבא',
    priceNis: 50,
    quota: 30,
    registeredCount: 0,
    waitlistCount: 0,
    payboxUrl: BIT_GROUP_URL,
  },
};

export function normalizeIsraeliPhone(raw: string): string | null {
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

export function formatIsraeliPhone(normalized: string): string {
  return `${normalized.slice(0, 3)}-${normalized.slice(3)}`;
}

function formatIsraelTimestamp(date: Date): string {
  return new Intl.DateTimeFormat('he-IL', {
    timeZone: 'Asia/Jerusalem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function mapSessionDoc(id: SessionId, data: Record<string, unknown>): PublicSessionInfo {
  const def = DEFAULT_SESSIONS[id];
  const quota = typeof data.quota === 'number' ? data.quota : def.quota;
  const registeredCount = typeof data.registeredCount === 'number' ? data.registeredCount : 0;
  const waitlistCount = typeof data.waitlistCount === 'number' ? data.waitlistCount : 0;
  const remainingSpots = Math.max(0, quota - registeredCount);
  const rawPaymentUrl = typeof data.payboxUrl === 'string' ? data.payboxUrl.trim() : '';
  const paymentUrl =
    !rawPaymentUrl || /payboxapp\.com/i.test(rawPaymentUrl) ? BIT_GROUP_URL : rawPaymentUrl;
  return {
    id,
    title: typeof data.title === 'string' && data.title ? data.title : def.title,
    dateLabel: typeof data.dateLabel === 'string' && data.dateLabel ? data.dateLabel : def.dateLabel,
    timeLabel: typeof data.timeLabel === 'string' && data.timeLabel ? data.timeLabel : def.timeLabel,
    location: typeof data.location === 'string' && data.location ? data.location : def.location,
    priceNis: typeof data.priceNis === 'number' ? data.priceNis : def.priceNis,
    quota,
    registeredCount,
    waitlistCount,
    remainingSpots,
    isFull: remainingSpots === 0,
    payboxUrl: paymentUrl,
  };
}

export async function ensureSessionDocument(id: SessionId): Promise<PublicSessionInfo> {
  const ref = doc(db, 'sessions', id);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `sessions/${id}`);
  }

  if (snap.exists()) {
    const data = snap.data();
    const needsMigration =
      (id === 'age_45_60' && data.title === 'נשים בגילאי 45 עד 60') ||
      (id === 'age_60_plus' && (data.title === 'נשים בגילאי 60+' || data.title === 'מפגש יום שני'));

    if (needsMigration) {
      const def = DEFAULT_SESSIONS[id];
      try {
        await updateDoc(ref, {
          title: def.title,
          dateLabel: def.dateLabel,
          updatedAt: serverTimestamp(),
        });
        return mapSessionDoc(id, { ...data, title: def.title, dateLabel: def.dateLabel });
      } catch (error) {
        try {
          const retrySnap = await getDoc(ref);
          if (retrySnap.exists()) {
            return mapSessionDoc(id, retrySnap.data());
          }
        } catch {
          // Fall through to original error handler
        }
        handleFirestoreError(error, OperationType.UPDATE, `sessions/${id}`);
      }
    }

    return mapSessionDoc(id, data);
  }

  const def = DEFAULT_SESSIONS[id];
  try {
    await setDoc(ref, {
      ...def,
      updatedAt: serverTimestamp(),
    });
    return {
      ...def,
      remainingSpots: def.quota,
      isFull: false,
    };
  } catch (error) {
    try {
      const retrySnap = await getDoc(ref);
      if (retrySnap.exists()) {
        return mapSessionDoc(id, retrySnap.data());
      }
    } catch {
      // Fall through to original error handler
    }
    handleFirestoreError(error, OperationType.CREATE, `sessions/${id}`);
  }
}

export async function fetchPublicSessions(): Promise<PublicSessionInfo[]> {
  const results = await Promise.all(SESSION_IDS.map((id) => ensureSessionDocument(id)));
  return results;
}

export class RegistrationDomainError extends Error {
  code: 'VALIDATION' | 'DUPLICATE_PHONE' | 'SESSION_FULL';
  constructor(code: 'VALIDATION' | 'DUPLICATE_PHONE' | 'SESSION_FULL', message: string) {
    super(message);
    this.code = code;
  }
}

export async function submitRegistration(payload: RegisterPayload): Promise<RegisterResponse> {
  const sessionId = payload.sessionId;
  if (sessionId !== 'age_45_60' && sessionId !== 'age_60_plus') {
    throw new RegistrationDomainError('VALIDATION', 'יש לבחור מפגש מהרשימה');
  }

  const firstName = payload.firstName.trim().slice(0, 80);
  const lastName = payload.lastName.trim().slice(0, 80);
  const normalizedPhone = normalizeIsraeliPhone(payload.phone);
  const email = payload.email.trim().toLowerCase().slice(0, 150);
  const city = payload.city.trim().slice(0, 100);
  const ageGroup = (payload.ageGroup ?? '').trim();
  const howHeard = payload.howHeard.trim();
  const updatesConsent = Boolean(payload.updatesConsent);
  const joinWaitlist = Boolean(payload.joinWaitlist);

  if (!firstName) {
    throw new RegistrationDomainError('VALIDATION', 'יש להזין שם פרטי תקין');
  }
  if (!lastName) {
    throw new RegistrationDomainError('VALIDATION', 'יש להזין שם משפחה תקין');
  }
  if (!normalizedPhone) {
    throw new RegistrationDomainError(
      'VALIDATION',
      'יש להזין מספר טלפון נייד ישראלי תקין (לדוגמה 050-1234567)'
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new RegistrationDomainError('VALIDATION', 'יש להזין כתובת מייל תקינה');
  }
  if (!city) {
    throw new RegistrationDomainError('VALIDATION', 'יש להזין יישוב מגורים');
  }
  if (ageGroup && !(AGE_GROUP_OPTIONS as readonly string[]).includes(ageGroup)) {
    throw new RegistrationDomainError('VALIDATION', 'יש לבחור טווח גילאים תקין');
  }
  if (howHeard && !(HOW_HEARD_OPTIONS as readonly string[]).includes(howHeard)) {
    throw new RegistrationDomainError('VALIDATION', 'יש לבחור אפשרות תקינה בשדה איך שמעת עלינו');
  }

  await ensureSessionDocument(sessionId);

  const regId = `${sessionId}_${normalizedPhone}`;
  const sessionRef = doc(db, 'sessions', sessionId);
  const regRef = doc(db, 'registrations', regId);
  const lockRef = doc(db, 'phone_locks', regId);

  try {
    return await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        throw new RegistrationDomainError(
          'DUPLICATE_PHONE',
          'מספר טלפון זה כבר רשום למפגש שנבחר. אם יש צורך בעדכון פרטים, ניתן ליצור קשר עם דלית ואלסי.'
        );
      }

      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists()) {
        throw new RegistrationDomainError('VALIDATION', 'פרטי המפגש לא נמצאו');
      }

      const session = mapSessionDoc(sessionId, sessionSnap.data());
      const isFull = session.registeredCount >= session.quota;

      if (isFull && !joinWaitlist) {
        throw new RegistrationDomainError(
          'SESSION_FULL',
          'המפגש שנבחר התמלא כרגע. באפשרותך להצטרף לרשימת ההמתנה.'
        );
      }

      const registrationStatus = isFull ? 'רשימת המתנה' : 'רשומה';
      const paymentStatus = isFull ? 'רשימת המתנה' : 'לא שולם';

      tx.set(regRef, {
        sessionId,
        sessionTitle: session.title,
        sessionDateLabel: session.dateLabel,
        firstName,
        lastName,
        phone: formatIsraeliPhone(normalizedPhone),
        normalizedPhone,
        email,
        city,
        ageGroup,
        howHeard,
        updatesConsent,
        registrationStatus,
        paymentStatus,
        paidAmount: 0,
        confirmationSentStatus: 'טרם נשלח',
        createdAt: serverTimestamp(),
      });

      tx.set(lockRef, {
        sessionId,
        createdAt: serverTimestamp(),
      });

      if (isFull) {
        tx.update(sessionRef, {
          waitlistCount: session.waitlistCount + 1,
          lastRegistrationId: regId,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(sessionRef, {
          registeredCount: session.registeredCount + 1,
          lastRegistrationId: regId,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        success: true,
        registrationId: regId,
        registrationStatus,
        fullName: `${firstName} ${lastName}`,
        sessionTitle: session.title,
        dateLabel: session.dateLabel,
        timeLabel: session.timeLabel,
        location: session.location,
        priceNis: session.priceNis,
        payboxUrl:
          registrationStatus === 'רשומה' && session.payboxUrl ? session.payboxUrl : null,
      };
    });
  } catch (error) {
    if (error instanceof RegistrationDomainError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `registrations/${regId}`);
  }
}

export async function checkIsAuthorizedAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified || !user.email) {
    return false;
  }
  const emailLower = user.email.toLowerCase();
  if (emailLower === PRIMARY_ADMIN_EMAIL || emailLower === COHOST_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', emailLower));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function recordRegistrationPageView(): Promise<void> {
  const ref = doc(db, 'site_stats', 'registration_page');
  try {
    await updateDoc(ref, {
      views: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    try {
      await setDoc(ref, {
        views: 1,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Do not interrupt public registration UX if view tracking fails
    }
  }
}

export async function resetRegistrationPageViews(): Promise<void> {
  const ref = doc(db, 'site_stats', 'registration_page');
  try {
    await setDoc(ref, {
      views: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_stats/registration_page');
  }
}

export async function fetchAdminDashboard(): Promise<{
  sessions: PublicSessionInfo[];
  registrations: RegistrationRecord[];
  admins: AdminUserRecord[];
  pageViews: number;
}> {
  const sessions = await fetchPublicSessions();

  let registrations: RegistrationRecord[] = [];
  try {
    const q = query(collection(db, 'registrations'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    registrations = snap.docs.map((d) => {
      const data = d.data();
      const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date();
      return {
        id: d.id,
        createdAtMs: createdTs.getTime(),
        createdAtFormatted: formatIsraelTimestamp(createdTs),
        sessionId: data.sessionId as SessionId,
        sessionTitle: String(data.sessionTitle ?? ''),
        sessionDateLabel: String(data.sessionDateLabel ?? ''),
        firstName: String(data.firstName ?? ''),
        lastName: String(data.lastName ?? ''),
        phone: String(data.phone ?? ''),
        normalizedPhone: String(data.normalizedPhone ?? ''),
        email: String(data.email ?? ''),
        city: String(data.city ?? ''),
        ageGroup: String(data.ageGroup ?? ''),
        howHeard: String(data.howHeard ?? ''),
        updatesConsent: Boolean(data.updatesConsent),
        registrationStatus: data.registrationStatus,
        paymentStatus: data.paymentStatus,
        paidAmount: typeof data.paidAmount === 'number' ? data.paidAmount : 0,
        confirmationSentStatus: data.confirmationSentStatus,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'registrations');
  }

  let admins: AdminUserRecord[] = [];
  try {
    const adminSnap = await getDocs(collection(db, 'admins'));
    admins = adminSnap.docs.map((d) => {
      const data = d.data();
      return {
        email: String(data.email ?? d.id),
        name: typeof data.name === 'string' ? data.name : undefined,
        addedBy: String(data.addedBy ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }

  let pageViews = 0;
  try {
    const statsSnap = await getDoc(doc(db, 'site_stats', 'registration_page'));
    if (statsSnap.exists()) {
      const val = statsSnap.data().views;
      pageViews = typeof val === 'number' && Number.isFinite(val) ? val : 0;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'site_stats/registration_page');
  }

  return { sessions, registrations, admins, pageViews };
}

export function isPaidPaymentStatus(status: PaymentStatus): boolean {
  return (
    status === 'שולם בפייבוקס' ||
    status === 'שולם בביט' ||
    status === 'שולם במזומן' ||
    status === 'שולם'
  );
}

export function isUnpaidPaymentStatus(status: PaymentStatus): boolean {
  return status === 'לא שולם' || status === 'ממתינה לתשלום';
}

export async function updateRegistrationRecord(
  reg: RegistrationRecord,
  patch: {
    paymentStatus?: PaymentStatus;
    paidAmount?: number;
    confirmationSentStatus?: ConfirmationSentStatus;
    promoteToRegistered?: boolean;
  },
  sessionPriceNis: number
): Promise<void> {
  const regRef = doc(db, 'registrations', reg.id);
  const sessionRef = doc(db, 'sessions', reg.sessionId);

  try {
    if (patch.promoteToRegistered && reg.registrationStatus === 'רשימת המתנה') {
      await runTransaction(db, async (tx) => {
        const sSnap = await tx.get(sessionRef);
        const sData = sSnap.data() ?? {};
        const regCount = typeof sData.registeredCount === 'number' ? sData.registeredCount : 0;
        const waitCount = typeof sData.waitlistCount === 'number' ? sData.waitlistCount : 0;

        tx.update(regRef, {
          registrationStatus: 'רשומה',
          paymentStatus: reg.paymentStatus === 'רשימת המתנה' ? 'לא שולם' : reg.paymentStatus,
        });
        tx.update(sessionRef, {
          registeredCount: regCount + 1,
          waitlistCount: Math.max(0, waitCount - 1),
          updatedAt: serverTimestamp(),
        });
      });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (patch.paymentStatus !== undefined) {
      updates.paymentStatus = patch.paymentStatus;
      if (
        isPaidPaymentStatus(patch.paymentStatus) &&
        patch.paidAmount === undefined &&
        reg.paidAmount === 0
      ) {
        updates.paidAmount = sessionPriceNis;
      }
      if (isUnpaidPaymentStatus(patch.paymentStatus) && patch.paidAmount === undefined) {
        updates.paidAmount = 0;
      }
    }
    if (patch.paidAmount !== undefined) {
      updates.paidAmount = Math.max(0, Math.min(10000, Math.round(patch.paidAmount)));
    }
    if (patch.confirmationSentStatus !== undefined) {
      updates.confirmationSentStatus = patch.confirmationSentStatus;
    }

    if (Object.keys(updates).length > 0) {
      await updateDoc(regRef, updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `registrations/${reg.id}`);
  }
}

export async function deleteRegistrationRecord(reg: RegistrationRecord): Promise<void> {
  const regRef = doc(db, 'registrations', reg.id);
  const lockRef = doc(db, 'phone_locks', reg.id);
  const sessionRef = doc(db, 'sessions', reg.sessionId);

  try {
    await runTransaction(db, async (tx) => {
      const sSnap = await tx.get(sessionRef);
      const sData = sSnap.data() ?? {};
      const regCount = typeof sData.registeredCount === 'number' ? sData.registeredCount : 0;
      const waitCount = typeof sData.waitlistCount === 'number' ? sData.waitlistCount : 0;

      tx.delete(regRef);
      tx.delete(lockRef);

      if (sSnap.exists()) {
        if (reg.registrationStatus === 'רשימת המתנה') {
          tx.update(sessionRef, {
            waitlistCount: Math.max(0, waitCount - 1),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(sessionRef, {
            registeredCount: Math.max(0, regCount - 1),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `registrations/${reg.id}`);
  }
}

export async function saveSessionConfigs(
  updates: Array<{
    id: SessionId;
    title: string;
    dateLabel: string;
    timeLabel: string;
    location: string;
    priceNis: number;
    quota: number;
    payboxUrl: string;
  }>
): Promise<void> {
  for (const item of updates) {
    const paybox = item.payboxUrl.trim();
    if (paybox && !/^https?:\/\/.+/i.test(paybox)) {
      throw new Error('קישור התשלום בביט חייב להתחיל ב-https:// או http://');
    }
    const quota = Math.round(Number(item.quota));
    if (!Number.isInteger(quota) || quota < 1 || quota > 500) {
      throw new Error('מכסת משתתפות חייבת להיות מספר שלם בין 1 ל-500');
    }
    const priceNis = Math.round(Number(item.priceNis));
    if (!Number.isFinite(priceNis) || priceNis < 0 || priceNis > 5000) {
      throw new Error('עלות ההשתתפות חייבת להיות בין 0 ל-5,000 ש״ח');
    }

    const sessionRef = doc(db, 'sessions', item.id);
    try {
      await updateDoc(sessionRef, {
        title: item.title.trim().slice(0, 120) || DEFAULT_SESSIONS[item.id].title,
        dateLabel: item.dateLabel.trim().slice(0, 120) || DEFAULT_SESSIONS[item.id].dateLabel,
        timeLabel: item.timeLabel.trim().slice(0, 80) || DEFAULT_SESSIONS[item.id].timeLabel,
        location: item.location.trim().slice(0, 160) || DEFAULT_SESSIONS[item.id].location,
        priceNis,
        quota,
        payboxUrl: paybox.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sessions/${item.id}`);
    }
  }
}

export async function addAuthorizedAdmin(
  emailRaw: string,
  nameRaw: string,
  addedByEmail: string
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 150) {
    throw new Error('יש להזין כתובת מייל תקינה של Google');
  }
  if (email === PRIMARY_ADMIN_EMAIL || email === COHOST_ADMIN_EMAIL) {
    throw new Error('כתובת זו כבר מוגדרת כמנהלת מורשית קבועה');
  }

  try {
    await setDoc(doc(db, 'admins', email), {
      email,
      name: nameRaw.trim().slice(0, 80),
      addedBy: addedByEmail.toLowerCase(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${email}`);
  }
}

export async function removeAuthorizedAdmin(email: string): Promise<void> {
  const lower = email.toLowerCase();
  if (lower === PRIMARY_ADMIN_EMAIL || lower === COHOST_ADMIN_EMAIL) return;
  try {
    await deleteDoc(doc(db, 'admins', lower));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${lower}`);
  }
}

function sanitizeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/^[\s\uFEFF\xA0]+/, '');
  const safe = /^[=+\-@\t\r]/.test(trimmedLeading) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadRegistrationsCsv(registrations: RegistrationRecord[]): void {
  const headers = [
    'תאריך ושעת הרשמה',
    'מפגש',
    'תאריך מפגש',
    'שם פרטי',
    'שם משפחה',
    'מספר טלפון נייד',
    'כתובת מייל',
    'יישוב מגורים',
    'טווח גילאים',
    'איך שמעת עלינו?',
    'אישור קבלת עדכונים',
    'סטטוס הרשמה',
    'סטטוס תשלום',
    'סכום ששולם (ש"ח)',
    'סטטוס שליחת אישור הרשמה',
  ];

  const rows = registrations.map((r) => [
    r.createdAtFormatted,
    r.sessionTitle,
    r.sessionDateLabel,
    r.firstName,
    r.lastName,
    r.phone,
    r.email,
    r.city,
    r.ageGroup,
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

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ma-niftach-registrations.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
