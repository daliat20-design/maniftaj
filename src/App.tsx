import { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Coins, Sparkles, Image as ImageIcon, X } from 'lucide-react';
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
import { fetchPublicSessions } from './services/registrationService';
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Invitation & Event Details Column */}
            <section className="lg:col-span-5 space-y-5 text-right">
              {/* Brand Emblem + Butterfly Accent */}
              <div className="flex items-center justify-between gap-3">
                <BrandCrest className="w-20 h-20 sm:w-24 sm:h-24" />
                <FlyerButterflyAccent className="w-28 sm:w-32 h-auto shrink-0" />
              </div>

              <div className="space-y-3">
                {/* Main Headline matching poster typography */}
                <div className="inline-block">
                  <h1
                    className="font-display font-extrabold text-[#0F433E] leading-none tracking-tight"
                    style={{ fontSize: 'clamp(2.7rem, 6.5vw, 3.85rem)', textWrap: 'balance' }}
                  >
                    מה נפתח<span className="text-[#E0634B]">?</span>
                  </h1>
                  {/* Golden brush underline */}
                  <svg
                    viewBox="0 0 220 14"
                    className="w-48 sm:w-60 h-3 mt-1.5"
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

              {/* Welcome Copy */}
              <div className="space-y-2 text-[#0F433E] text-base sm:text-lg leading-relaxed max-w-prose">
                <p className="font-bold">שמחות שבחרת להצטרף אלינו!</p>
                <p className="text-[#27514C]">
                  בחרי את המפגש המתאים לך, מלאי את פרטייך והמשיכי לתשלום להבטחת מקומך.
                </p>
              </div>

              {/* Flyer-inspired Golden & Heart Divider */}
              <HeartDivider />

              {/* Event Details Block */}
              <div className="bg-[#FFFDF8]/92 rounded-2xl border border-[#E5DEC9] p-5 space-y-3.5 shadow-[0_6px_24px_-10px_rgba(15,67,62,0.06)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-base text-[#0F433E]">
                    פרטי המפגש
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowFlyerModal(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#456863] hover:text-[#E0634B] transition-colors min-h-[36px] px-2 rounded-lg hover:bg-[#FAF5E8] cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>להזמנה המלאה</span>
                  </button>
                </div>

                <dl className="divide-y divide-[#E5DEC9]/80 text-sm sm:text-base">
                  <div className="py-2.5 flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-[#E0634B] shrink-0" />
                    <dt className="sr-only">מיקום</dt>
                    <dd className="font-medium text-[#0F433E]">
                      {sessions[0]?.location || 'מרכז קהילתי זאב גלר, כפר סבא'}
                    </dd>
                  </div>

                  <div className="py-2.5 flex items-center gap-3">
                    <Clock className="w-4 h-4 text-[#5C9B8F] shrink-0" />
                    <dt className="text-[#456863]">שעות:</dt>
                    <dd className="font-semibold text-[#0F433E] tabular-nums">
                      {sessions.length > 1 && sessions[0].timeLabel !== sessions[1].timeLabel
                        ? `${sessions[0].timeLabel} / ${sessions[1].timeLabel}`
                        : sessions[0]?.timeLabel || '19:00 עד 20:15'}
                    </dd>
                  </div>

                  <div className="py-2.5 flex items-center gap-3">
                    <Coins className="w-4 h-4 text-[#E89B25] shrink-0" />
                    <dt className="text-[#456863]">עלות השתתפות:</dt>
                    <dd className="font-bold text-[#0F433E] tabular-nums">
                      {sessions.length > 1 && sessions[0].priceNis !== sessions[1].priceNis
                        ? `${sessions[0].priceNis} / ${sessions[1].priceNis} ש״ח`
                        : `${sessions[0]?.priceNis ?? 50} ש״ח`}
                    </dd>
                  </div>

                  {sessions.length > 0 && (
                    <div className="pt-3 flex items-start gap-3">
                      <Calendar className="w-4 h-4 text-[#E0634B] shrink-0 mt-1" />
                      <div className="flex-1 space-y-2">
                        <div className="text-xs font-semibold text-[#456863]">מועדי המפגשים:</div>
                        <div className="space-y-1.5">
                          {sessions.map((s) => (
                            <div
                              key={s.id}
                              className="flex flex-wrap items-baseline justify-between gap-2 text-sm sm:text-base"
                            >
                              <span className="font-semibold text-[#0F433E]">{s.title}</span>
                              <span className="font-display font-bold text-[#0F433E] tabular-nums">
                                {s.dateLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </dl>

                <div className="pt-3 border-t border-[#E5DEC9]/80 text-sm text-[#456863]">
                  בהנחיית <strong className="text-[#0F433E]">דלית כורה ואלסי זיסלמן</strong> · בין לבין | מרחבים לנשים
                </div>
              </div>

              {/* Game Motif (Dice & Fanned Heart Cards from Flyer) */}
              <div className="flex items-center justify-between gap-4 pt-1 bg-[#FAF5E8]/60 rounded-2xl px-4 py-3 border border-[#E5DEC9]/70">
                <GameMotifIllustration className="w-44 sm:w-56 shrink-0" />
                <div className="text-xs sm:text-sm text-[#456863] leading-relaxed">
                  <Sparkles className="w-4 h-4 text-[#E89B25] mb-1" />
                  <p className="font-display font-semibold text-[#0F433E]">
                    מגלגלות קובייה,
                    <br />
                    פותחות שיחה,
                    <br />
                    מגלות עולמות.
                  </p>
                </div>
              </div>
            </section>

            {/* Registration Form / Confirmation Column */}
            <section className="lg:col-span-7">
              {confirmation ? (
                <ConfirmationCard
                  result={confirmation}
                  onReset={() => setConfirmation(null)}
                />
              ) : (
                <RegistrationForm
                  sessions={sessions}
                  loadingSessions={loadingSessions}
                  onSuccess={(res) => setConfirmation(res)}
                  onRefreshSessions={fetchSessions}
                />
              )}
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
