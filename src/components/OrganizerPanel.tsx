import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Download,
  RefreshCw,
  Settings,
  LogOut,
  Trash2,
  Check,
  Search,
  Lock,
  ArrowUpRight,
  Users,
  UserPlus,
  Eye,
  Copy,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  addAuthorizedAdmin,
  checkIsAuthorizedAdmin,
  COHOST_ADMIN_EMAIL,
  deleteRegistrationRecord,
  downloadRegistrationsCsv,
  fetchAdminDashboard,
  isPaidPaymentStatus,
  isUnpaidPaymentStatus,
  PRIMARY_ADMIN_EMAIL,
  removeAuthorizedAdmin,
  resetRegistrationPageViews,
  saveSessionConfigs,
  updateRegistrationRecord,
} from '../services/registrationService';
import type {
  AdminSessionInfo,
  AdminUserRecord,
  ConfirmationSentStatus,
  PaymentStatus,
  RegistrationRecord,
  SessionId,
} from '../types';

interface OrganizerPanelProps {
  onBackToForm: () => void;
  onSessionsUpdated: () => Promise<void>;
}

interface DraftSessionState {
  title: string;
  dateLabel: string;
  timeLabel: string;
  location: string;
  priceNis: number;
  quota: number;
  payboxUrl: string;
}

export function OrganizerPanel({ onBackToForm, onSessionsUpdated }: OrganizerPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);

  const isInAppBrowser =
    typeof navigator !== 'undefined' &&
    /(WhatsApp|FBAN|FBAV|Instagram|Messenger|; wv\))/i.test(navigator.userAgent);

  const [sessions, setSessions] = useState<AdminSessionInfo[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [pageViews, setPageViews] = useState<number>(0);
  const [confirmResetViews, setConfirmResetViews] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdminAccess, setShowAdminAccess] = useState(false);

  const [sessionFilter, setSessionFilter] = useState<'all' | SessionId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid_all' | PaymentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [draftSessions, setDraftSessions] = useState<Record<SessionId, DraftSessionState>>({
    age_45_60: {
      title: '',
      dateLabel: '',
      timeLabel: '',
      location: '',
      priceNis: 50,
      quota: 30,
      payboxUrl: '',
    },
    age_60_plus: {
      title: '',
      dateLabel: '',
      timeLabel: '',
      location: '',
      priceNis: 50,
      quota: 30,
      payboxUrl: '',
    },
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Co-host management state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [adminManageMessage, setAdminManageMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);
    setDashboardError(null);
    try {
      const data = await fetchAdminDashboard();
      setSessions(data.sessions);
      setRegistrations(data.registrations);
      setAdmins(data.admins);
      setPageViews(data.pageViews);

      const s45 = data.sessions.find((s) => s.id === 'age_45_60');
      const s60 = data.sessions.find((s) => s.id === 'age_60_plus');
      setDraftSessions({
        age_45_60: {
          title: s45?.title ?? '',
          dateLabel: s45?.dateLabel ?? '',
          timeLabel: s45?.timeLabel ?? '',
          location: s45?.location ?? '',
          priceNis: s45?.priceNis ?? 50,
          quota: s45?.quota ?? 30,
          payboxUrl: s45?.payboxUrl ?? '',
        },
        age_60_plus: {
          title: s60?.title ?? '',
          dateLabel: s60?.dateLabel ?? '',
          timeLabel: s60?.timeLabel ?? '',
          location: s60?.location ?? '',
          priceNis: s60?.priceNis ?? 50,
          quota: s60?.quota ?? 30,
          payboxUrl: s60?.payboxUrl ?? '',
        },
      });
    } catch (err) {
      console.error('Failed to load organizer dashboard:', err);
      setDashboardError('אירעה שגיאה בטעינת נתוני הדשבורד. לחצי על רענון כדי לנסות שוב.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const ok = await checkIsAuthorizedAdmin(currentUser);
        setIsAuthorized(ok);
        if (ok) {
          setAuthError(null);
          await loadDashboard();
        } else {
          setAuthError('לחשבון Google זה אין הרשאת ניהול. הכניסה מיועדת לדלית ולאלסי בלבד.');
        }
      } else {
        setIsAuthorized(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadDashboard]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const ok = await checkIsAuthorizedAdmin(cred.user);
      setIsAuthorized(ok);
      if (!ok) {
        setAuthError('לחשבון Google זה אין הרשאת ניהול. הכניסה מיועדת לדלית ולאלסי בלבד.');
      }
    } catch (err) {
      console.error('Google Sign-In error:', err);
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'הדפדפן בנייד חסם את חלון ההתחברות של Google. אפשרי חלונות קופצים בדפדפן (Chrome / Safari) או פתחי את הקישור ישירות בדפדפן ולא מתוך וואטסאפ.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `הכתובת הזו (${host}) אינה מאושרת עדיין בהגדרות הכניסה של Firebase. יש להוסיף אותה ב-Authorized domains או להיכנס מהכתובת המשותפת של AI Studio.`
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          'חלון ההתחברות נסגר לפני סיום הכניסה. אם פתחת את הקישור מתוך וואטסאפ או במצב גלישה בסתר, פתחי אותו ישירות ב-Chrome או ב-Safari ונסי שוב.'
        );
      } else if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
        setAuthError(
          'הדפדפן הנוכחי אינו תומך בהתחברות Google (למשל גלישה בסתר או דפדפן פנימי של אפליקציה). פתחי את הקישור ב-Chrome או ב-Safari רגיל.'
        );
      } else {
        setAuthError(
          `ההתחברות עם Google נכשלה${code ? ` (${code})` : ''}. נסי לפתוח את הקישור ישירות ב-Chrome או ב-Safari רגיל ולהתחבר שוב.`
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCopyAdminLink = async () => {
    try {
      const url = `${window.location.origin}/?admin=1`;
      await navigator.clipboard.writeText(url);
      setCopiedAdminLink(true);
      setTimeout(() => setCopiedAdminLink(false), 2500);
    } catch {
      // Clipboard may be restricted in some in-app browsers
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAuthorized(false);
    onBackToForm();
  };

  const handleUpdateRecord = async (
    reg: RegistrationRecord,
    patch: {
      paymentStatus?: PaymentStatus;
      paidAmount?: number;
      confirmationSentStatus?: ConfirmationSentStatus;
      promoteToRegistered?: boolean;
    }
  ) => {
    const session = sessions.find((s) => s.id === reg.sessionId);
    await updateRegistrationRecord(reg, patch, session?.priceNis ?? 50);
    await loadDashboard();
    await onSessionsUpdated();
    setActionFeedback('הפרטים עודכנו');
    setTimeout(() => setActionFeedback(null), 2000);
  };

  const handleDeleteRecord = async (reg: RegistrationRecord) => {
    await deleteRegistrationRecord(reg);
    setConfirmDeleteId(null);
    await loadDashboard();
    await onSessionsUpdated();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMessage(null);
    try {
      await saveSessionConfigs([
        { id: 'age_45_60', ...draftSessions.age_45_60 },
        { id: 'age_60_plus', ...draftSessions.age_60_plus },
      ]);
      setSettingsMessage('הגדרות המפגשים נשמרו בהצלחה ומופיעות כעת בדף ההרשמה');
      await loadDashboard();
      await onSessionsUpdated();
    } catch (err) {
      setSettingsMessage(err instanceof Error ? err.message : 'שגיאה בשמירת ההגדרות');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAdminManageMessage(null);
    if (!user?.email) return;
    try {
      await addAuthorizedAdmin(newAdminEmail, newAdminName, user.email);
      setNewAdminEmail('');
      setNewAdminName('');
      setAdminManageMessage('המנהלת נוספה בהצלחה וכעת יכולה להיכנס עם חשבון Google שלה');
      await loadDashboard();
    } catch (err) {
      setAdminManageMessage(err instanceof Error ? err.message : 'שגיאה בהוספת מנהלת');
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    await removeAuthorizedAdmin(email);
    await loadDashboard();
  };

  const handleResetViews = async () => {
    await resetRegistrationPageViews();
    setConfirmResetViews(false);
    setPageViews(0);
    setActionFeedback('מונה הצפיות אופס');
    setTimeout(() => setActionFeedback(null), 2000);
  };

  if (!authReady) {
    return (
      <div className="max-w-md mx-auto bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-8 text-center text-sm text-[#456863]">
        בודק הרשאות גישה...
      </div>
    );
  }

  if (!user || !isAuthorized) {
    return (
      <div className="max-w-md mx-auto bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] shadow-[0_12px_40px_-12px_rgba(15,67,62,0.08)] p-6 sm:p-8 text-right space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#C9DFD7] text-[#0F433E] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F433E]">
              כניסה לניהול ההרשמות
            </h2>
            <p className="text-sm text-[#456863]">גישה פרטית למנחות — בין לבין</p>
          </div>
        </div>

        <p className="text-sm text-[#456863] leading-relaxed">
          הגישה לדשבורד מוגנת ומאושרת אך ורק עבור חשבונות ה־Google של המנחות (דלית ואלסי).
        </p>

        {isInAppBrowser && (
          <div className="bg-[#FAF5E8] border border-[#E89B25]/50 text-[#0F433E] rounded-2xl p-3.5 text-sm space-y-2.5 leading-relaxed">
            <p className="font-bold">נראה שהקישור נפתח מתוך וואטסאפ או פייסבוק</p>
            <p className="text-xs sm:text-sm text-[#27514C]">
              Google חוסמת התחברות בתוך דפדפן פנימי של אפליקציות. כדי להיכנס מהנייד, לחצי על 3 הנקודות למעלה (או אייקון השיתוף) ובחרי <strong>״פתיחה בדפדפן״</strong> (Chrome או Safari), או העתיקי את הקישור והדביקי אותו בדפדפן:
            </p>
            <button
              type="button"
              onClick={handleCopyAdminLink}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-xs font-semibold text-[#0F433E] cursor-pointer"
            >
              {copiedAdminLink ? <Check className="w-3.5 h-3.5 text-[#2A6F63]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAdminLink ? 'הקישור הועתק — הדביקי ב-Chrome או Safari' : 'העתקת הקישור לדשבורד'}</span>
            </button>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="bg-[#FDF1EE] border border-[#E0634B]/40 text-[#8F3524] rounded-2xl p-3.5 text-sm font-medium space-y-2"
          >
            <p>{authError}</p>
            {user && (
              <p className="text-xs text-[#456863]">
                מחוברת כעת כ־<span dir="ltr">{user.email}</span>
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={authLoading}
          className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-white hover:bg-[#FAF5E8] border border-[#D9D0BA] text-[#0F433E] font-display font-bold text-base flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
        >
          <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          <span>{authLoading ? 'מתחבר...' : user ? 'החלפת חשבון Google' : 'כניסה עם Google'}</span>
        </button>

        {user && (
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full min-h-[40px] text-xs font-semibold text-[#456863] hover:text-[#0F433E] cursor-pointer"
          >
            התנתקות מהחשבון הנוכחי
          </button>
        )}

        <button
          type="button"
          onClick={onBackToForm}
          className="w-full min-h-[44px] text-sm font-semibold text-[#456863] hover:text-[#0F433E] cursor-pointer"
        >
          חזרה לדף ההרשמה
        </button>
      </div>
    );
  }

  const totalRegistered = registrations.filter((r) => r.registrationStatus === 'רשומה').length;
  const totalPaid = registrations.filter((r) => isPaidPaymentStatus(r.paymentStatus)).length;
  const totalPending = registrations.filter((r) => isUnpaidPaymentStatus(r.paymentStatus)).length;
  const totalWaitlist = registrations.filter((r) => r.registrationStatus === 'רשימת המתנה').length;

  const wednesdaySession = sessions.find((s) => s.id === 'age_45_60');
  const sundaySession = sessions.find((s) => s.id === 'age_60_plus');
  const wednesdayRegs = registrations.filter((r) => r.sessionId === 'age_45_60');
  const sundayRegs = registrations.filter((r) => r.sessionId === 'age_60_plus');

  const wednesdayRegistered = wednesdayRegs.filter((r) => r.registrationStatus === 'רשומה').length;
  const wednesdayWaitlist = wednesdayRegs.filter((r) => r.registrationStatus === 'רשימת המתנה').length;
  const wednesdayPaid = wednesdayRegs.filter((r) => isPaidPaymentStatus(r.paymentStatus)).length;

  const sundayRegistered = sundayRegs.filter((r) => r.registrationStatus === 'רשומה').length;
  const sundayWaitlist = sundayRegs.filter((r) => r.registrationStatus === 'רשימת המתנה').length;
  const sundayPaid = sundayRegs.filter((r) => isPaidPaymentStatus(r.paymentStatus)).length;

  const filteredRegistrations = registrations.filter((r) => {
    if (sessionFilter !== 'all' && r.sessionId !== sessionFilter) return false;
    if (statusFilter === 'paid_all') {
      if (!isPaidPaymentStatus(r.paymentStatus)) return false;
    } else if (statusFilter === 'לא שולם') {
      if (!isUnpaidPaymentStatus(r.paymentStatus)) return false;
    } else if (statusFilter !== 'all' && r.paymentStatus !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${r.firstName} ${r.lastName} ${r.phone} ${r.email} ${r.city}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 text-right">
      {/* Top Action Bar */}
      <div className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F433E]">
            ניהול הרשמות — מה נפתח?
          </h2>
          <p className="text-sm text-[#456863]">
            מחוברת כ־<span dir="ltr">{user.email}</span> · גישה פרטית למנהלות
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {actionFeedback && (
            <span className="text-xs font-semibold text-[#2A6F63] inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              {actionFeedback}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D9D0BA] bg-[#FAF5E8] hover:bg-[#EFE7D3] text-[#0F433E] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>עריכת מפגשים וביט</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdminAccess((v) => !v)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D9D0BA] bg-[#FAF5E8] hover:bg-[#EFE7D3] text-[#0F433E] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>הרשאות מנהלות</span>
          </button>
          <button
            type="button"
            onClick={() => downloadRegistrationsCsv(registrations)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F433E] hover:bg-[#0B332F] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ייצוא לאקסל / CSV</span>
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            aria-label="רענון נתונים"
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[#D9D0BA] bg-[#FFFDF8] hover:bg-[#FAF5E8] text-[#0F433E] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[44px] px-3 py-2 text-sm font-semibold text-[#456863] hover:text-[#0F433E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>יציאה</span>
          </button>
        </div>
      </div>

      {dashboardError && (
        <div
          role="alert"
          className="bg-[#FDF1EE] border border-[#E0634B]/40 text-[#8F3524] rounded-2xl p-4 text-sm font-medium"
        >
          {dashboardError}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="col-span-2 lg:col-span-1 bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs sm:text-sm text-[#456863] inline-flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-[#5C9B8F]" />
              <span>צפיות בדף</span>
            </div>
            {confirmResetViews ? (
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={handleResetViews}
                  className="font-semibold text-[#B44A34] hover:underline cursor-pointer"
                >
                  אישור
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetViews(false)}
                  className="text-[#456863] hover:underline cursor-pointer"
                >
                  ביטול
                </button>
              </div>
            ) : (
              pageViews > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmResetViews(true)}
                  className="text-xs text-[#78938F] hover:text-[#0F433E] hover:underline cursor-pointer"
                >
                  איפוס
                </button>
              )
            )}
          </div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#0F433E] tabular-nums">
            {pageViews}
          </div>
        </div>
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">סה״כ רשומות</div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#0F433E] tabular-nums">
            {totalRegistered}
          </div>
        </div>
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">שולמו</div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#2A6F63] tabular-nums">
            {totalPaid}
          </div>
        </div>
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">לא שולם</div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#E0634B] tabular-nums">
            {totalPending}
          </div>
        </div>
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">רשימת המתנה</div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#9A6008] tabular-nums">
            {totalWaitlist}
          </div>
        </div>
      </div>

      {/* Per-Session Breakdown (Wednesday vs Sunday) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() =>
            setSessionFilter((prev) => (prev === 'age_45_60' ? 'all' : 'age_45_60'))
          }
          className={`text-right rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer flex items-center justify-between gap-4 ${
            sessionFilter === 'age_45_60'
              ? 'bg-[#FFFDF8] border-[#0F433E] ring-1 ring-[#0F433E]/20'
              : 'bg-[#FFFDF8] border-[#E5DEC9] hover:border-[#5C9B8F]'
          }`}
        >
          <div className="space-y-1">
            <div className="font-display text-base sm:text-lg font-bold text-[#0F433E]">
              {wednesdaySession?.title || 'מפגש יום רביעי'} ·{' '}
              <span className="font-semibold text-[#456863]">
                {wednesdaySession?.dateLabel || '23.12.2026'}
              </span>
            </div>
            <div className="text-xs sm:text-sm text-[#456863] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span>מתוך {wednesdaySession?.quota ?? 30} מקומות</span>
              <span className="text-[#2A6F63] font-medium">שולמו: {wednesdayPaid}</span>
              {wednesdayWaitlist > 0 && (
                <span className="text-[#9A6008] font-medium">המתנה: {wednesdayWaitlist}</span>
              )}
            </div>
          </div>
          <div className="text-left shrink-0">
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#0F433E] tabular-nums leading-none">
              {wednesdayRegistered}
            </div>
            <div className="text-xs text-[#456863] mt-1">רשומות</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setSessionFilter((prev) => (prev === 'age_60_plus' ? 'all' : 'age_60_plus'))
          }
          className={`text-right rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer flex items-center justify-between gap-4 ${
            sessionFilter === 'age_60_plus'
              ? 'bg-[#FFFDF8] border-[#0F433E] ring-1 ring-[#0F433E]/20'
              : 'bg-[#FFFDF8] border-[#E5DEC9] hover:border-[#5C9B8F]'
          }`}
        >
          <div className="space-y-1">
            <div className="font-display text-base sm:text-lg font-bold text-[#0F433E]">
              {sundaySession?.title || 'מפגש יום ראשון'} ·{' '}
              <span className="font-semibold text-[#456863]">
                {sundaySession?.dateLabel || '27.12.2026'}
              </span>
            </div>
            <div className="text-xs sm:text-sm text-[#456863] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span>מתוך {sundaySession?.quota ?? 30} מקומות</span>
              <span className="text-[#2A6F63] font-medium">שולמו: {sundayPaid}</span>
              {sundayWaitlist > 0 && (
                <span className="text-[#9A6008] font-medium">המתנה: {sundayWaitlist}</span>
              )}
            </div>
          </div>
          <div className="text-left shrink-0">
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#0F433E] tabular-nums leading-none">
              {sundayRegistered}
            </div>
            <div className="text-xs text-[#456863] mt-1">רשומות</div>
          </div>
        </button>
      </div>

      {/* Authorized Co-hosts Management */}
      {showAdminAccess && (
        <div className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F433E]">
              ניהול הרשאות כניסה לדשבורד (דלית ואלסי)
            </h3>
            <p className="text-sm text-[#456863]">
              הוסיפי את כתובת ה־Google (Gmail) של אלסי או של מנחה שותפה כדי שתוכל להיכנס ולנהל את ההרשמות.
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3 bg-[#FAF5E8]/70 border border-[#E5DEC9] rounded-xl px-4 py-2.5">
              <div>
                <span className="font-bold text-[#0F433E]" dir="ltr">{PRIMARY_ADMIN_EMAIL}</span>
                <span className="text-xs text-[#456863] mr-2">(דלית — מנהלת קבועה)</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 bg-[#FAF5E8]/70 border border-[#E5DEC9] rounded-xl px-4 py-2.5">
              <div>
                <span className="font-bold text-[#0F433E]" dir="ltr">{COHOST_ADMIN_EMAIL}</span>
                <span className="text-xs text-[#456863] mr-2">(אלסי — מנהלת קבועה)</span>
              </div>
            </div>
            {admins
              .filter((adm) => adm.email.toLowerCase() !== COHOST_ADMIN_EMAIL)
              .map((adm) => (
              <div
                key={adm.email}
                className="flex items-center justify-between gap-3 bg-[#FAF5E8]/70 border border-[#E5DEC9] rounded-xl px-4 py-2.5"
              >
                <div>
                  <span className="font-bold text-[#0F433E]" dir="ltr">{adm.email}</span>
                  {adm.name && <span className="text-xs text-[#456863] mr-2">({adm.name})</span>}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAdmin(adm.email)}
                  className="text-xs font-semibold text-[#B44A34] hover:underline cursor-pointer"
                >
                  הסרת הרשאה
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <input
              type="email"
              dir="ltr"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="elsi@gmail.com"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF5E8]/60 border border-[#D9D0BA] text-sm text-[#0F433E] text-left"
            />
            <input
              type="text"
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="שם המנחה (לדוגמה: אלסי)"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF5E8]/60 border border-[#D9D0BA] text-sm text-[#0F433E]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0F433E] hover:bg-[#0B332F] text-white font-display font-bold text-sm cursor-pointer"
            >
              הוספת מנהלת מורשית
            </button>
          </form>
          {adminManageMessage && (
            <p className="text-sm font-semibold text-[#2A6F63]">{adminManageMessage}</p>
          )}
        </div>
      )}

      {/* Session Settings Drawer (Full Control for Future Game Nights) */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-5 sm:p-6 space-y-5"
        >
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F433E]">
              עריכת פרטי המפגשים (תאריכים, שעות, מחיר, מכסה וקישור ביט)
            </h3>
            <p className="text-sm text-[#456863]">
              כל שינוי שתשמרי כאן יתעדכן מיד בדף ההרשמה הציבורי — ניתן להשתמש במערכת גם לערבי משחק עתידיים.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {sessions.map((session) => {
              const draft = draftSessions[session.id];
              return (
                <div
                  key={session.id}
                  className="rounded-2xl border border-[#E5DEC9] bg-[#FAF5E8]/50 p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-base text-[#0F433E]">
                      {draft.title || session.title}
                    </span>
                    <span className="text-xs text-[#456863] tabular-nums">
                      {session.registeredCount} / {session.quota} רשומות
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        שם הקבוצה / המפגש
                      </label>
                      <input
                        type="text"
                        value={draft.title}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: { ...p[session.id], title: e.target.value },
                          }))
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        תאריך המפגש
                      </label>
                      <input
                        type="text"
                        value={draft.dateLabel}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: { ...p[session.id], dateLabel: e.target.value },
                          }))
                        }
                        placeholder="לדוגמה: 23.12.2026"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        שעות המפגש
                      </label>
                      <input
                        type="text"
                        value={draft.timeLabel}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: { ...p[session.id], timeLabel: e.target.value },
                          }))
                        }
                        placeholder="19:00 עד 20:15"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        מיקום
                      </label>
                      <input
                        type="text"
                        value={draft.location}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: { ...p[session.id], location: e.target.value },
                          }))
                        }
                        placeholder="מרכז קהילתי זאב גלר, כפר סבא"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        מחיר (ש״ח)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={draft.priceNis}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: {
                              ...p[session.id],
                              priceNis: Number(e.target.value) || 0,
                            },
                          }))
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        מכסת משתתפות
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={draft.quota}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: {
                              ...p[session.id],
                              quota: Number(e.target.value) || 1,
                            },
                          }))
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E] tabular-nums"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        קישור לקבוצת ביט (Bit)
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={draft.payboxUrl}
                        onChange={(e) =>
                          setDraftSessions((p) => ({
                            ...p,
                            [session.id]: { ...p[session.id], payboxUrl: e.target.value },
                          }))
                        }
                        placeholder="https://www.bitpay.co.il/..."
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E] text-left"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {settingsMessage ? (
              <p className="text-sm font-semibold text-[#2A6F63]">{settingsMessage}</p>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E0634B] hover:bg-[#CC523B] text-white font-display font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingSettings ? 'שומר...' : 'שמירת הגדרות מפגשים'}
            </button>
          </div>
        </form>
      )}

      {/* Filters & Search */}
      <div className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF5E8] p-1 rounded-xl border border-[#E5DEC9]">
            <button
              type="button"
              onClick={() => setSessionFilter('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                sessionFilter === 'all'
                  ? 'bg-[#FFFDF8] text-[#0F433E] shadow-sm'
                  : 'text-[#456863] hover:text-[#0F433E]'
              }`}
            >
              כל המפגשים ({totalRegistered})
            </button>
            <button
              type="button"
              onClick={() => setSessionFilter('age_45_60')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                sessionFilter === 'age_45_60'
                  ? 'bg-[#FFFDF8] text-[#0F433E] shadow-sm'
                  : 'text-[#456863] hover:text-[#0F433E]'
              }`}
            >
              {wednesdaySession?.title || 'מפגש יום רביעי'} ({wednesdayRegistered})
            </button>
            <button
              type="button"
              onClick={() => setSessionFilter('age_60_plus')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                sessionFilter === 'age_60_plus'
                  ? 'bg-[#FFFDF8] text-[#0F433E] shadow-sm'
                  : 'text-[#456863] hover:text-[#0F433E]'
              }`}
            >
              {sundaySession?.title || 'מפגש יום ראשון'} ({sundayRegistered})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'paid_all' | PaymentStatus)
              }
              aria-label="סינון לפי סטטוס ואמצעי תשלום"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF5E8]/60 border border-[#D9D0BA] text-sm text-[#0F433E]"
            >
              <option value="all">כל הסטטוסים</option>
              <option value="לא שולם">לא שולם</option>
              <option value="paid_all">שולם (הכל)</option>
              <option value="שולם בפייבוקס">שולם בפייבוקס</option>
              <option value="שולם בביט">שולם בביט</option>
              <option value="שולם במזומן">שולם במזומן</option>
              <option value="רשימת המתנה">רשימת המתנה</option>
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-[#78938F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="חיפוש לפי שם, טלפון, יישוב..."
                className="w-full min-h-[44px] pr-9 pl-3 py-2 rounded-xl bg-[#FAF5E8]/60 border border-[#D9D0BA] text-sm text-[#0F433E]"
              />
            </div>
          </div>
        </div>

        {/* Empty state */}
        {filteredRegistrations.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-[#456863]">
            <Users className="w-8 h-8 mx-auto text-[#8CBDB3]" />
            <p className="font-semibold text-[#0F433E]">אין נרשמות תואמות להצגה כרגע</p>
            <p className="text-sm">ברגע שמשתתפות ימלאו את הטופס, הפרטים יופיעו כאן אוטומטית.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#E5DEC9] text-[#456863] text-xs">
                    <th className="py-3 px-2 font-semibold">תאריך הרשמה</th>
                    <th className="py-3 px-2 font-semibold">שם מלא ויישוב</th>
                    <th className="py-3 px-2 font-semibold">מפגש</th>
                    <th className="py-3 px-2 font-semibold">טלפון ומייל</th>
                    <th className="py-3 px-2 font-semibold">סטטוס תשלום</th>
                    <th className="py-3 px-2 font-semibold">סכום (ש״ח)</th>
                    <th className="py-3 px-2 font-semibold">שליחת אישור</th>
                    <th className="py-3 px-2 font-semibold">פעולות</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DEC9]/70">
                  {filteredRegistrations.map((reg) => (
                    <tr key={reg.id} className="hover:bg-[#FAF5E8]/40">
                      <td className="py-3 px-2 whitespace-nowrap tabular-nums text-xs text-[#456863]">
                        {reg.createdAtFormatted}
                      </td>
                      <td className="py-3 px-2">
                        <div className="font-bold text-[#0F433E]">
                          {reg.firstName} {reg.lastName}
                        </div>
                        <div className="text-xs text-[#456863]">
                          {reg.city}
                          {reg.ageGroup ? (
                            <>
                              {' · גיל '}
                              <span dir="ltr" className="tabular-nums">
                                {reg.ageGroup}
                              </span>
                            </>
                          ) : (
                            ''
                          )}
                          {reg.howHeard ? ` · ${reg.howHeard}` : ''}
                          {reg.updatesConsent ? ' · אישרה עדכונים' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <div className="text-[#0F433E] font-medium">{reg.sessionTitle}</div>
                        <div className="text-xs text-[#456863]">{reg.registrationStatus}</div>
                      </td>
                      <td className="py-3 px-2">
                        <div className="tabular-nums font-medium text-[#0F433E]">{reg.phone}</div>
                        <div className="text-xs text-[#456863]">{reg.email}</div>
                      </td>
                      <td className="py-3 px-2">
                        <select
                          value={
                            reg.paymentStatus === 'ממתינה לתשלום'
                              ? 'לא שולם'
                              : reg.paymentStatus
                          }
                          onChange={(e) =>
                            handleUpdateRecord(reg, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          aria-label={`אמצעי וסטטוס תשלום עבור ${reg.firstName} ${reg.lastName}`}
                          className="min-h-[38px] px-2.5 py-1 rounded-lg border border-[#D9D0BA] bg-[#FFFDF8] text-xs font-semibold text-[#0F433E]"
                        >
                          <option value="לא שולם">לא שולם</option>
                          <option value="שולם בפייבוקס">שולם בפייבוקס</option>
                          <option value="שולם בביט">שולם בביט</option>
                          <option value="שולם במזומן">שולם במזומן</option>
                          {reg.paymentStatus === 'שולם' && (
                            <option value="שולם">שולם (ללא פירוט)</option>
                          )}
                          <option value="רשימת המתנה">רשימת המתנה</option>
                        </select>
                      </td>
                      <td className="py-3 px-2">
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={reg.paidAmount}
                          onChange={(e) =>
                            handleUpdateRecord(reg, {
                              paidAmount: Number(e.target.value) || 0,
                            })
                          }
                          aria-label={`סכום ששולם עבור ${reg.firstName} ${reg.lastName}`}
                          className="w-20 min-h-[38px] px-2 py-1 rounded-lg border border-[#D9D0BA] bg-[#FFFDF8] text-xs tabular-nums text-[#0F433E]"
                        />
                      </td>
                      <td className="py-3 px-2">
                        <select
                          value={reg.confirmationSentStatus}
                          onChange={(e) =>
                            handleUpdateRecord(reg, {
                              confirmationSentStatus: e.target.value as ConfirmationSentStatus,
                            })
                          }
                          aria-label={`סטטוס אישור עבור ${reg.firstName} ${reg.lastName}`}
                          className="min-h-[38px] px-2.5 py-1 rounded-lg border border-[#D9D0BA] bg-[#FFFDF8] text-xs text-[#0F433E]"
                        >
                          <option value="טרם נשלח">טרם נשלח</option>
                          <option value="נשלח בוואטסאפ">נשלח בוואטסאפ</option>
                          <option value="נשלח במייל">נשלח במייל</option>
                        </select>
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-1.5">
                          {reg.registrationStatus === 'רשימת המתנה' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateRecord(reg, { promoteToRegistered: true })
                              }
                              title="העברה לרשומות"
                              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#C9DFD7] text-[#0F433E] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>העבר לרשומות</span>
                            </button>
                          )}
                          {confirmDeleteId === reg.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(reg)}
                                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#E0634B] text-white text-xs font-semibold cursor-pointer"
                              >
                                אישור
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[36px] px-2 py-1 text-xs text-[#456863] cursor-pointer"
                              >
                                ביטול
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(reg.id)}
                              aria-label="מחיקת רישום"
                              className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg text-[#78938F] hover:text-[#B44A34] hover:bg-[#FDF1EE] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden space-y-3">
              {filteredRegistrations.map((reg) => (
                <div
                  key={reg.id}
                  className="rounded-2xl border border-[#E5DEC9] bg-[#FAF5E8]/45 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-base text-[#0F433E]">
                        {reg.firstName} {reg.lastName}
                      </div>
                      <div className="text-xs text-[#456863] mt-0.5">
                        {reg.sessionTitle} · {reg.registrationStatus}
                      </div>
                    </div>
                    <span className="text-xs text-[#456863] tabular-nums">
                      {reg.createdAtFormatted}
                    </span>
                  </div>

                  <div className="text-sm text-[#0F433E] space-y-0.5">
                    <div className="tabular-nums font-medium">{reg.phone}</div>
                    <div className="text-xs text-[#456863]">
                      {reg.email} · {reg.city}
                    </div>
                    <div className="text-xs text-[#456863]">
                      טווח גילאים:{' '}
                      {reg.ageGroup ? (
                        <span dir="ltr" className="tabular-nums font-medium text-[#0F433E]">
                          {reg.ageGroup}
                        </span>
                      ) : (
                        'לא צוין'
                      )}{' '}
                      · מקור הגעה: {reg.howHeard || 'לא צוין'} · עדכונים:{' '}
                      {reg.updatesConsent ? 'כן' : 'לא'}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E5DEC9]">
                    <div>
                      <label className="block text-[11px] text-[#456863] mb-1">סטטוס ואמצעי תשלום</label>
                      <select
                        value={
                          reg.paymentStatus === 'ממתינה לתשלום'
                            ? 'לא שולם'
                            : reg.paymentStatus
                        }
                        onChange={(e) =>
                          handleUpdateRecord(reg, {
                            paymentStatus: e.target.value as PaymentStatus,
                          })
                        }
                        className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-[#D9D0BA] bg-[#FFFDF8] text-xs font-semibold text-[#0F433E]"
                      >
                        <option value="לא שולם">לא שולם</option>
                        <option value="שולם בפייבוקס">שולם בפייבוקס</option>
                        <option value="שולם בביט">שולם בביט</option>
                        <option value="שולם במזומן">שולם במזומן</option>
                        {reg.paymentStatus === 'שולם' && (
                          <option value="שולם">שולם (ללא פירוט)</option>
                        )}
                        <option value="רשימת המתנה">רשימת המתנה</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#456863] mb-1">שליחת אישור</label>
                      <select
                        value={reg.confirmationSentStatus}
                        onChange={(e) =>
                          handleUpdateRecord(reg, {
                            confirmationSentStatus: e.target.value as ConfirmationSentStatus,
                          })
                        }
                        className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-[#D9D0BA] bg-[#FFFDF8] text-xs text-[#0F433E]"
                      >
                        <option value="טרם נשלח">טרם נשלח</option>
                        <option value="נשלח בוואטסאפ">נשלח בוואטסאפ</option>
                        <option value="נשלח במייל">נשלח במייל</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#456863]">סכום (ש״ח):</span>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={reg.paidAmount}
                        onChange={(e) =>
                          handleUpdateRecord(reg, {
                            paidAmount: Number(e.target.value) || 0,
                          })
                        }
                        className="w-20 min-h-[38px] px-2 py-1 rounded-lg border border-[#D9D0BA] bg-[#FFFDF8] text-xs tabular-nums text-[#0F433E]"
                      />
                    </div>
                    {confirmDeleteId === reg.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(reg)}
                          className="min-h-[38px] px-3 py-1 rounded-lg bg-[#E0634B] text-white text-xs font-semibold cursor-pointer"
                        >
                          מחקי סופית
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] px-2 py-1 text-xs text-[#456863] cursor-pointer"
                        >
                          ביטול
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(reg.id)}
                        className="min-h-[38px] px-2.5 py-1 rounded-lg text-xs text-[#B44A34] hover:bg-[#FDF1EE] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>מחיקה</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
