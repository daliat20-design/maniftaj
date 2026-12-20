import { useCallback, useEffect, useState } from 'react';
import { Clock, MapPin, Coins, Sparkles, Image as ImageIcon, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import {
  BotanicalBackdrop,
  BrandCrest,
  FlyerButterflyAccent,
  GameMotifIllustration,
  HeartDivider,
} from './components/BotanicalBackdrop';
import { RegistrationForm } from './components/RegistrationForm';
import { ConfirmationCard } from './components/ConfirmationCard';
import { OrganizerPanel } from './components/OrganizerPanel';
import {
  checkIsAuthorizedAdmin,
  fetchPublicSessions,
  recordRegistrationPageView,
} from './services/registrationService';
import type { PublicSessionInfo, RegisterResponse } from './types';

type AppView = 'register' | 'organizer';

export default function App() {
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('admin')) {
      return 'organizer';
    }
    return 'register';
  });

  const [sessions, setSessions] = useState<PublicSessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [confirmation, setConfirmation] = useState<RegisterResponse | null>(null);
  const [showFlyerModal, setShowFlyerModal] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      const loaded = await fetchPublicSessions();
      setSessions(loaded);
    } catch (err) {
      console.error('Failed to load sessions:', err);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (view !== 'register') return;
    if (typeof window === 'undefined') return;
    if (window.location.search.includes('admin')) return;

    const VISIT_KEY = 'ma_niftach_visit_counted';
    try {
      if (window.sessionStorage.getItem(VISIT_KEY) === '1') return;
    } catch {
      // sessionStorage may be unavailable in strict private browsing
    }

    let handled = false;
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (handled) return;
      handled = true;
      unsub();

      if (currentUser) {
        const isAdminUser = await checkIsAuthorizedAdmin(currentUser);
        if (isAdminUser) return;
      }

      try {
        window.sessionStorage.setItem(VISIT_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      void recordRegistrationPageView();
    });

    return () => {
      handled = true;
      unsub();
    };
  }, [view]);

  const sundaySession = sessions.find((s) => s.id === 'age_60_plus');
  const formSessions = sundaySession ? [sundaySession] : [];
  const detailSession = sundaySession ?? sessions[0];

  return (
    <div dir="rtl" className="min-h-screen relative flex flex-col bg-[#FAF5E8] text-[#0F433E]">
      <BotanicalBackdrop />

      {/* Clean Single-Row Top Bar */}
      <header className="relative z-10 w-full border-b border-[#E5DEC9]/80 bg-[#FAF5E8]/85 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setView('register');
              setConfirmation(null);
            }}
            className="flex items-center gap-2.5 text-right cursor-pointer whitespace-nowrap shrink-0"
          >
            <BrandCrest className="w-11 h-11" />
            <span className="font-display font-bold text-base sm:text-lg text-[#0F433E]">
              בין לבין
            </span>
          </button>

          <nav className="flex items-center gap-4 shrink-0">
            {view === 'register' ? (
              <button
                type="button"
                onClick={() => setView('organizer')}
                className="min-h-[44px] px-3 text-sm font-semibold text-[#456863] hover:text-[#0F433E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ניהול מפגש
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView('register')}
                className="min-h-[44px] px-3 text-sm font-semibold text-[#0F433E] hover:text-[#E0634B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                לדף ההרשמה
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12">
        {view === 'organizer' ? (
          <OrganizerPanel
            onBackToForm={() => setView('register')}
            onSessionsUpdated={fetchSessions}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
            {/* Invitation & Event Details Column */}
            <section className="lg:col-span-5 space-y-4 sm:space-y-5 text-right">
              {/* Brand Emblem + Butterfly Accent (compact on mobile) */}
              <div className="flex items-center justify-between gap-3">
                <BrandCrest className="w-16 h-16 sm:w-20 sm:h-20" />
                <FlyerButterflyAccent className="w-24 sm:w-28 h-auto shrink-0" />
              </div>

              <div className="space-y-2.5">
                {/* Main Headline matching poster typography */}
                <div className="inline-block">
                  <h1
                    className="font-display font-extrabold text-[#0F433E] leading-none tracking-tight"
                    style={{ fontSize: 'clamp(2.5rem, 6.2vw, 3.7rem)', textWrap: 'balance' }}
                  >
                    מה נפתח<span className="text-[#E0634B]">?</span>
                  </h1>
                  {/* Golden brush underline */}
                  <svg
                    viewBox="0 0 220 14"
                    className="w-44 sm:w-56 h-3 mt-1"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 9 C65 2, 155 2, 216 8"
                      fill="none"
                      stroke="#E89B25"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {/* Sage brush-wash subtitle */}
                <div>
                  <p className="inline-block bg-[#C9DFD7]/85 text-[#0F433E] font-display font-bold text-base sm:text-lg px-4 py-1.5 rounded-xl">
                    ערב נשי עם כללי משחק אחרים
                  </p>
                </div>
              </div>

              {/* Updated Inviting Hero Copy */}
              <div className="space-y-2.5 text-[#0F433E] text-[15px] sm:text-base leading-relaxed max-w-prose">
                <p className="font-semibold text-[#0F433E]">
                  מתי בפעם האחרונה ישבת סביב שולחן משחק וגילית משהו חדש על עצמך או על מי שיושבת מולך?
                </p>
                <p className="text-[#27514C]">
                  יצרנו משחק מקורי שמאפשר לנו להכיר, לשתף, לגלות, ללמוד זו מזו ובעיקר ליהנות. נשחק בקבוצות קטנות, עם שאלות מפתיעות, שיחות מעניינות והרבה מקום לצחוק.
                </p>
                <p className="text-[#27514C]">
                  אפשר להגיע לבד או עם חברה. לא צריך להכיר מראש ולא צריך שום ניסיון.
                </p>
                <p className="font-display font-bold text-[#0F433E] pt-0.5 border-r-3 border-[#E89B25] pr-3">
                  אז מה אומרת? נגלגל קובייה ונראה מה נפתח?
                </p>
                <div className="pt-1 space-y-0.5 text-sm sm:text-[15px] text-[#27514C]">
                  <p className="font-semibold text-[#0F433E]">המפגש מיועד לנשים בגילאי 60+.</p>
                  <p>מספר המקומות מוגבל כדי לשמור על חוויית משחק בקבוצות קטנות.</p>
                </div>
              </div>

              {/* Flyer-inspired Golden & Heart Divider */}
              <HeartDivider />

              {/* Compact Event Details Block (Single Source, No Duplicate Dates) */}
              <div className="bg-[#FFFDF8]/95 rounded-2xl border border-[#E5DEC9] p-4 sm:p-5 space-y-3 shadow-[0_6px_24px_-10px_rgba(15,67,62,0.06)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-base text-[#0F433E]">
                    פרטי המפגש
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowFlyerModal(true)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0F433E] hover:text-[#E0634B] transition-colors min-h-[38px] px-2.5 rounded-lg bg-[#FAF5E8] hover:bg-[#EFE7D3] cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon className="w-4 h-4 text-[#E0634B]" />
                    <span>להזמנה המלאה</span>
                  </button>
                </div>

                <dl className="divide-y divide-[#E5DEC9]/80 text-sm sm:text-base">
                  <div className="py-2 flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-[#E0634B] shrink-0" />
                    <dt className="text-[#456863] shrink-0">מיקום:</dt>
                    <dd className="font-semibold text-[#0F433E]">
                      {detailSession?.location || 'מרכז קהילתי זאב גלר, כפר סבא'}
                    </dd>
                  </div>

                  <div className="py-2 flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#5C9B8F] shrink-0" />
                    <dt className="text-[#456863] shrink-0">שעות:</dt>
                    <dd className="font-semibold text-[#0F433E] tabular-nums" dir="ltr">
                      {(detailSession?.timeLabel || '19:00-20:15').replace(/\s*עד\s*/g, '-')}
                    </dd>
                  </div>

                  <div className="py-2 flex items-center gap-2.5">
                    <Coins className="w-4 h-4 text-[#E89B25] shrink-0" />
                    <dt className="text-[#456863] shrink-0">עלות השתתפות:</dt>
                    <dd className="font-bold text-[#0F433E] tabular-nums">
                      {detailSession?.priceNis ?? 50} ש&quot;ח
                    </dd>
                  </div>
                </dl>

                <div className="pt-2.5 border-t border-[#E5DEC9]/80 text-sm text-[#27514C] space-y-0.5">
                  <p>
                    בהנחיית <strong className="text-[#0F433E]">דלית כורה ואלסי זיסלמן</strong>
                  </p>
                  <p className="text-xs sm:text-sm text-[#456863] font-medium">
                    בין לבין | מרחבים לנשים
                  </p>
                </div>
              </div>
            </section>

            {/* Registration Form / Confirmation Column */}
            <section className="lg:col-span-7 space-y-5">
              {confirmation ? (
                <ConfirmationCard
                  result={confirmation}
                  onReset={() => setConfirmation(null)}
                />
              ) : (
                <RegistrationForm
                  sessions={formSessions}
                  loadingSessions={loadingSessions}
                  onSuccess={(res) => setConfirmation(res)}
                  onRefreshSessions={fetchSessions}
                />
              )}

              {/* Signature Game Motif at the Bottom of the Form */}
              <div className="flex items-center justify-between gap-4 bg-[#FFFDF8]/85 rounded-2xl px-4 sm:px-6 py-3.5 border border-[#E5DEC9]/90 shadow-[0_6px_20px_-10px_rgba(15,67,62,0.06)]">
                <GameMotifIllustration className="w-40 sm:w-52 shrink-0" />
                <div className="text-sm sm:text-base text-[#0F433E] leading-relaxed text-right">
                  <Sparkles className="w-4 h-4 text-[#E89B25] mb-1" />
                  <p className="font-display font-bold text-[#0F433E]">
                    מגלגלות קובייה,
                    <br />
                    פותחות שיחה,
                    <br />
                    מגלות עולמות.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Full Flyer Preview Modal */}
      {showFlyerModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="הזמנה מלאה — מה נפתח?"
          className="fixed inset-0 z-50 bg-[#0F433E]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowFlyerModal(false)}
        >
          <div
            className="relative max-w-md w-full bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowFlyerModal(false)}
              aria-label="סגירת ההזמנה"
              className="absolute top-4 left-4 z-10 min-h-[40px] min-w-[40px] rounded-full bg-[#FAF5E8]/95 border border-[#D9D0BA] text-[#0F433E] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src="/assets/aistudio/___________________________a10dafce.png"
              alt="הזמנה למפגש מה נפתח? — בין לבין מרחבים לנשים"
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[82vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-[#E5DEC9]/80 bg-[#FAF5E8]/80 py-5 px-4 text-center text-xs sm:text-sm text-[#456863]">
        בין לבין · מרחבים לנשים — מפגש • תוכן • חוויה | בהנחיית דלית כורה ואלסי זיסלמן
      </footer>
    </div>
  );
}
