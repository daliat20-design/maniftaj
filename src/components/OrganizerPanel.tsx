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
} from 'lucide-react';
import type {
  AdminSessionInfo,
  ConfirmationSentStatus,
  PaymentStatus,
  RegistrationRecord,
  SessionId,
} from '../types';

interface OrganizerPanelProps {
  onBackToForm: () => void;
  onSessionsUpdated: () => Promise<void>;
}

export function OrganizerPanel({ onBackToForm, onSessionsUpdated }: OrganizerPanelProps) {
  const [token, setToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [sessions, setSessions] = useState<AdminSessionInfo[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [sessionFilter, setSessionFilter] = useState<'all' | SessionId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Editable session settings state
  const [draftSessions, setDraftSessions] = useState<
    Record<SessionId, { dateLabel: string; quota: number; payboxUrl: string }>
  >({
    age_45_60: { dateLabel: '', quota: 12, payboxUrl: '' },
    age_60_plus: { dateLabel: '', quota: 12, payboxUrl: '' },
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((data) => setNeedsSetup(Boolean(data.needsSetup)))
      .catch(() => setNeedsSetup(false));
  }, []);

  const loadDashboard = useCallback(
    async (authToken: string) => {
      setLoadingData(true);
      try {
        const res = await fetch('/api/admin/dashboard', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          setToken(null);
          return;
        }
        const data = await res.json();
        const loadedSessions = (data.sessions ?? []) as AdminSessionInfo[];
        setSessions(loadedSessions);
        setRegistrations((data.registrations ?? []) as RegistrationRecord[]);

        const s45 = loadedSessions.find((s) => s.id === 'age_45_60');
        const s60 = loadedSessions.find((s) => s.id === 'age_60_plus');
        setDraftSessions({
          age_45_60: {
            dateLabel: s45?.dateLabel ?? '',
            quota: s45?.quota ?? 12,
            payboxUrl: s45?.payboxUrl ?? '',
          },
          age_60_plus: {
            dateLabel: s60?.dateLabel ?? '',
            quota: s60?.quota ?? 12,
            payboxUrl: s60?.payboxUrl ?? '',
          },
        });
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcodeInput.trim()) {
      setAuthError('יש להזין סיסמה');
      return;
    }
    setAuthLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'שגיאה בהתחברות');
        return;
      }
      setNeedsSetup(false);
      setPasscodeInput('');
      setToken(data.token);
      await loadDashboard(data.token);
    } catch {
      setAuthError('שגיאת חיבור לשרת');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateRecord = async (
    id: string,
    patch: {
      paymentStatus?: PaymentStatus;
      paidAmount?: number;
      confirmationSentStatus?: ConfirmationSentStatus;
      promoteToRegistered?: boolean;
    }
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/registrations/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadDashboard(token);
      await onSessionsUpdated();
      setActionFeedback('הפרטים עודכנו');
      setTimeout(() => setActionFeedback(null), 2000);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/registrations/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setConfirmDeleteId(null);
      await loadDashboard(token);
      await onSessionsUpdated();
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    setSettingsMessage(null);
    try {
      const res = await fetch('/api/admin/sessions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessions: [
            { id: 'age_45_60', ...draftSessions.age_45_60 },
            { id: 'age_60_plus', ...draftSessions.age_60_plus },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsMessage(data.error || 'שגיאה בשמירת ההגדרות');
        return;
      }
      setSettingsMessage('הגדרות המפגשים נשמרו בהצלחה');
      await loadDashboard(token);
      await onSessionsUpdated();
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportCsv = async () => {
    if (!token) return;
    const res = await fetch('/api/admin/export.csv', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ma-niftach-registrations.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!token) {
    return (
      <div className="max-w-md mx-auto bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] shadow-[0_12px_40px_-12px_rgba(15,67,62,0.08)] p-6 sm:p-8 text-right">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-[#C9DFD7] text-[#0F433E] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F433E]">
              {needsSetup ? 'הגדרת סיסמת ניהול ראשונית' : 'כניסה לניהול ההרשמות'}
            </h2>
            <p className="text-sm text-[#456863]">גישה פרטית למנחות — בין לבין</p>
          </div>
        </div>

        <p className="text-sm text-[#456863] leading-relaxed mb-5">
          {needsSetup
            ? 'בחרי סיסמה פרטית שתשמש אותך ואת אלסי לצפייה ברשימת הנרשמות, עדכון תשלומים והגדרת תאריכים וקישורי פייבוקס.'
            : 'הזיני את סיסמת הניהול כדי לצפות ברשימת הנרשמות, לעדכן סטטוס תשלום ולנהל את המפגשים.'}
        </p>

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label htmlFor="adminPasscode" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              {needsSetup ? 'בחירת סיסמה (4 תווים לפחות)' : 'סיסמת ניהול'}
            </label>
            <input
              id="adminPasscode"
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#FAF5E8]/60 border border-[#D9D0BA] text-base text-[#0F433E] focus:outline-none focus:border-[#0F433E] focus:bg-[#FFFDF8]"
              placeholder="••••••"
              autoFocus
            />
          </div>

          {authError && (
            <p className="text-sm text-[#B44A34] font-medium" role="alert">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authLoading || needsSetup === null}
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#0F433E] hover:bg-[#0B332F] text-white font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-60"
          >
            {authLoading ? 'מתחבר...' : needsSetup ? 'שמירת סיסמה וכניסה' : 'כניסה לניהול'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToForm}
          className="mt-4 w-full min-h-[44px] text-sm font-semibold text-[#456863] hover:text-[#0F433E] cursor-pointer"
        >
          חזרה לדף ההרשמה
        </button>
      </div>
    );
  }

  const totalRegistered = registrations.filter((r) => r.registrationStatus === 'רשומה').length;
  const totalPaid = registrations.filter((r) => r.paymentStatus === 'שולם').length;
  const totalPending = registrations.filter((r) => r.paymentStatus === 'ממתינה לתשלום').length;
  const totalWaitlist = registrations.filter((r) => r.registrationStatus === 'רשימת המתנה').length;

  const filteredRegistrations = registrations.filter((r) => {
    if (sessionFilter !== 'all' && r.sessionId !== sessionFilter) return false;
    if (statusFilter !== 'all' && r.paymentStatus !== statusFilter) return false;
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
            נתונים מאובטחים בזמן אמת · ללא גישה ציבורית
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
            <span>הגדרות תאריכים ופייבוקס</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F433E] hover:bg-[#0B332F] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ייצוא לאקסל / CSV</span>
          </button>
          <button
            type="button"
            onClick={() => loadDashboard(token)}
            aria-label="רענון נתונים"
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[#D9D0BA] bg-[#FFFDF8] hover:bg-[#FAF5E8] text-[#0F433E] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setToken(null);
              onBackToForm();
            }}
            className="min-h-[44px] px-3 py-2 text-sm font-semibold text-[#456863] hover:text-[#0F433E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>יציאה</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">סה״כ רשומות</div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#0F433E] tabular-nums">
            {totalRegistered}
          </div>
        </div>
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">שולמו בפייבוקס</div>
          <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#2A6F63] tabular-nums">
            {totalPaid}
          </div>
        </div>
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E5DEC9] p-4">
          <div className="text-xs sm:text-sm text-[#456863]">ממתינות לתשלום</div>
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

      {/* Session Settings Drawer */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[#0F433E]">
              הגדרות מפגשים (תאריכים, מכסה וקישורי פייבוקס)
            </h3>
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
                      {session.title}
                    </span>
                    <span className="text-xs text-[#456863] tabular-nums">
                      {session.registeredCount} / {session.quota} רשומות
                    </span>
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
                      placeholder="לדוגמה: יום ג׳, 15.12.2026"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#D9D0BA] text-sm text-[#0F433E]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        מכסה (מקומות)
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
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#0F433E] mb-1">
                        קישור פייבוקס למפגש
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
                        placeholder="https://payboxapp.page.link/..."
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
              כל המפגשים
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
              גילאי 45 עד 60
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
              גילאי 60+
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentStatus)}
              aria-label="סינון לפי סטטוס תשלום"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF5E8]/60 border border-[#D9D0BA] text-sm text-[#0F433E]"
            >
              <option value="all">כל הסטטוסים</option>
              <option value="ממתינה לתשלום">ממתינה לתשלום</option>
              <option value="שולם">שולם</option>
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
                          {reg.city} · {reg.howHeard}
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
                          value={reg.paymentStatus}
                          onChange={(e) =>
                            handleUpdateRecord(reg.id, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          aria-label={`סטטוס תשלום עבור ${reg.firstName} ${reg.lastName}`}
                          className="min-h-[38px] px-2.5 py-1 rounded-lg border border-[#D9D0BA] bg-[#FFFDF8] text-xs font-semibold text-[#0F433E]"
                        >
                          <option value="ממתינה לתשלום">ממתינה לתשלום</option>
                          <option value="שולם">שולם</option>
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
                            handleUpdateRecord(reg.id, {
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
                            handleUpdateRecord(reg.id, {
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
                                handleUpdateRecord(reg.id, { promoteToRegistered: true })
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
                                onClick={() => handleDeleteRecord(reg.id)}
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
                      מקור הגעה: {reg.howHeard} · עדכונים: {reg.updatesConsent ? 'כן' : 'לא'}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E5DEC9]">
                    <div>
                      <label className="block text-[11px] text-[#456863] mb-1">סטטוס תשלום</label>
                      <select
                        value={reg.paymentStatus}
                        onChange={(e) =>
                          handleUpdateRecord(reg.id, {
                            paymentStatus: e.target.value as PaymentStatus,
                          })
                        }
                        className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-[#D9D0BA] bg-[#FFFDF8] text-xs font-semibold text-[#0F433E]"
                      >
                        <option value="ממתינה לתשלום">ממתינה לתשלום</option>
                        <option value="שולם">שולם</option>
                        <option value="רשימת המתנה">רשימת המתנה</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#456863] mb-1">שליחת אישור</label>
                      <select
                        value={reg.confirmationSentStatus}
                        onChange={(e) =>
                          handleUpdateRecord(reg.id, {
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
                          handleUpdateRecord(reg.id, {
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
                          onClick={() => handleDeleteRecord(reg.id)}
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
