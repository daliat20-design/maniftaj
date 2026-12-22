import { useEffect, useState, type FormEvent } from 'react';
import { Lock, AlertCircle, Loader2, ArrowLeft, Calendar, Check } from 'lucide-react';
import {
  AGE_GROUP_OPTIONS,
  HOW_HEARD_OPTIONS,
  type PublicSessionInfo,
  type RegisterResponse,
  type SessionId,
} from '../types';
import {
  normalizeIsraeliPhone,
  RegistrationDomainError,
  submitRegistration,
} from '../services/registrationService';

interface RegistrationFormProps {
  sessions: PublicSessionInfo[];
  loadingSessions: boolean;
  onSuccess: (response: RegisterResponse) => void;
  onRefreshSessions: () => Promise<void>;
}

interface FieldErrors {
  sessionId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  city?: string;
  howHeard?: string;
}

export function RegistrationForm({
  sessions,
  loadingSessions,
  onSuccess,
  onRefreshSessions,
}: RegistrationFormProps) {
  const isSingleSession = sessions.length === 1;
  const [sessionId, setSessionId] = useState<SessionId | ''>(() =>
    sessions.length === 1 ? sessions[0].id : ''
  );
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [howHeard, setHowHeard] = useState('');
  const [updatesConsent, setUpdatesConsent] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (sessions.length === 1 && sessionId !== sessions[0].id) {
      setSessionId(sessions[0].id);
      setErrors((prev) => ({ ...prev, sessionId: undefined }));
    }
  }, [sessions, sessionId]);

  const selectedSession =
    sessions.find((s) => s.id === sessionId) ?? (isSingleSession ? sessions[0] : null);
  const effectiveSessionId = selectedSession?.id ?? sessionId;
  const isSelectedFull = selectedSession?.isFull ?? false;
  const displayPrice = selectedSession?.priceNis ?? sessions[0]?.priceNis ?? 50;

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!effectiveSessionId) {
      next.sessionId = 'יש לבחור את המועד המתאים לך';
    }
    if (!firstName.trim()) {
      next.firstName = 'נא למלא שם פרטי';
    }
    if (!lastName.trim()) {
      next.lastName = 'נא למלא שם משפחה';
    }
    if (!normalizeIsraeliPhone(phone)) {
      next.phone = 'נא להזין מספר טלפון נייד תקין (לדוגמה 050-1234567)';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      next.email = 'נא להזין כתובת מייל תקינה';
    }
    if (!city.trim()) {
      next.city = 'נא למלא יישוב מגורים';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validate() || !effectiveSessionId) return;

    setSubmitting(true);
    try {
      const response = await submitRegistration({
        sessionId: effectiveSessionId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        city: city.trim(),
        ageGroup,
        howHeard,
        updatesConsent,
        joinWaitlist: isSelectedFull,
      });

      await onRefreshSessions();
      onSuccess(response);
    } catch (err) {
      if (err instanceof RegistrationDomainError) {
        if (err.code === 'SESSION_FULL') {
          await onRefreshSessions();
        }
        setServerError(err.message);
      } else {
        setServerError('אירעה שגיאה בשמירת הפרטים. אנא בדקי את החיבור ונסי שוב.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase =
    'w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#FAF5E8]/55 border text-base text-[#0F433E] placeholder:text-[#78938F] transition-colors focus:outline-none focus:bg-[#FFFDF8] focus:ring-2 focus:ring-[#0F433E]/25';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] shadow-[0_12px_40px_-12px_rgba(15,67,62,0.08)] p-5 sm:p-8 space-y-7 text-right"
    >
      {/* 1. מועד המפגש */}
      <fieldset className="space-y-3">
        {isSingleSession ? (
          <div className="space-y-1">
            <legend className="font-display text-lg sm:text-xl font-bold text-[#0F433E]">
              מועד המפגש
            </legend>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <legend className="font-display text-lg sm:text-xl font-bold text-[#0F433E]">
                איזה מועד מתאים לך? <span className="text-[#E0634B]">*</span>
              </legend>
              <span className="text-xs text-[#456863]">בחירה אחת בלבד</span>
            </div>
            <p className="text-sm sm:text-[15px] text-[#456863]">
              שני מועדים לבחירה, אותה חוויה. בחרי את המועד הנוח לך.
            </p>
          </div>
        )}

        {loadingSessions ? (
          <div className="h-16 rounded-2xl bg-[#FAF5E8] animate-pulse" />
        ) : isSingleSession && selectedSession ? (
          <div className="rounded-2xl border-2 border-[#E0634B]/80 bg-[#FDF1EC] px-4 py-3.5 min-h-[60px] flex items-center gap-3 shadow-[0_6px_18px_-8px_rgba(224,99,75,0.3)]">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-xl bg-[#E0634B] text-white flex items-center justify-center shrink-0"
            >
              <Calendar className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-lg text-[#0F433E] tabular-nums">
                {selectedSession.title.replace(/^מפגש\s+/, '')} | {selectedSession.dateLabel}
              </div>
              {selectedSession.isFull && (
                <div className="text-xs sm:text-sm font-semibold text-[#B44A34] mt-0.5">
                  המפגש מלא — ניתן להצטרף לרשימת המתנה
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sessions.map((session) => {
              const selected = sessionId === session.id;
              const dayLabel = session.title.replace(/^מפגש\s+/, '');
              return (
                <label
                  key={session.id}
                  className={`block rounded-2xl border-2 px-4 py-3.5 cursor-pointer transition-all min-h-[64px] ${
                    selected
                      ? 'border-[#E0634B] bg-[#FDF1EC] shadow-[0_6px_18px_-8px_rgba(224,99,75,0.45)]'
                      : 'border-[#E5DEC9] bg-[#FAF5E8]/55 hover:border-[#5C9B8F] hover:bg-[#FAF5E8]'
                  }`}
                >
                  <input
                    type="radio"
                    name="sessionId"
                    value={session.id}
                    checked={selected}
                    onChange={() => {
                      setSessionId(session.id);
                      setErrors((prev) => ({ ...prev, sessionId: undefined }));
                      setServerError(null);
                    }}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          selected ? 'border-[#E0634B] bg-[#E0634B]' : 'border-[#78938F] bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-display font-bold text-base sm:text-[17px] text-[#0F433E] tabular-nums">
                          <Calendar className="w-4 h-4 text-[#E0634B] shrink-0" />
                          <span>
                            {dayLabel} | {session.dateLabel}
                          </span>
                        </div>
                        {session.isFull && (
                          <div className="text-xs sm:text-sm font-semibold text-[#B44A34] mt-1">
                            המפגש מלא — ניתן להצטרף לרשימת המתנה
                          </div>
                        )}
                      </div>
                    </div>
                    {selected && (
                      <span className="text-xs font-bold text-[#B44A34] shrink-0">
                        נבחר
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        )}

        {errors.sessionId && (
          <p className="text-sm text-[#B44A34] font-medium" role="alert">
            {errors.sessionId}
          </p>
        )}
      </fieldset>

      <hr className="border-[#E5DEC9]" />

      {/* 2. פרטים אישיים */}
      <div className="space-y-4">
        <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F433E]">
          פרטים אישיים
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="firstName" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              שם פרטי <span className="text-[#E0634B]">*</span>
            </label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              autoComplete="given-name"
              required
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                if (errors.firstName) setErrors((p) => ({ ...p, firstName: undefined }));
              }}
              className={`${inputBase} ${
                errors.firstName ? 'border-[#E0634B]' : 'border-[#D9D0BA] focus:border-[#0F433E]'
              }`}
              placeholder="לדוגמה: מיכל"
            />
            {errors.firstName && (
              <p className="mt-1 text-xs text-[#B44A34] font-medium">{errors.firstName}</p>
            )}
          </div>

          <div>
            <label htmlFor="lastName" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              שם משפחה <span className="text-[#E0634B]">*</span>
            </label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              autoComplete="family-name"
              required
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                if (errors.lastName) setErrors((p) => ({ ...p, lastName: undefined }));
              }}
              className={`${inputBase} ${
                errors.lastName ? 'border-[#E0634B]' : 'border-[#D9D0BA] focus:border-[#0F433E]'
              }`}
              placeholder="לדוגמה: לוי"
            />
            {errors.lastName && (
              <p className="mt-1 text-xs text-[#B44A34] font-medium">{errors.lastName}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="phone" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              מספר טלפון נייד <span className="text-[#E0634B]">*</span>
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              dir="ltr"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
              }}
              className={`${inputBase} text-right tabular-nums ${
                errors.phone ? 'border-[#E0634B]' : 'border-[#D9D0BA] focus:border-[#0F433E]'
              }`}
              placeholder="050-0000000"
            />
            {errors.phone && (
              <p className="mt-1 text-xs text-[#B44A34] font-medium">{errors.phone}</p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              כתובת מייל <span className="text-[#E0634B]">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              dir="ltr"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
              }}
              className={`${inputBase} text-right ${
                errors.email ? 'border-[#E0634B]' : 'border-[#D9D0BA] focus:border-[#0F433E]'
              }`}
              placeholder="name@example.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-[#B44A34] font-medium">{errors.email}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="city" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              יישוב מגורים <span className="text-[#E0634B]">*</span>
            </label>
            <input
              id="city"
              name="city"
              type="text"
              autoComplete="address-level2"
              required
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                if (errors.city) setErrors((p) => ({ ...p, city: undefined }));
              }}
              className={`${inputBase} ${
                errors.city ? 'border-[#E0634B]' : 'border-[#D9D0BA] focus:border-[#0F433E]'
              }`}
              placeholder="לדוגמה: כפר סבא"
            />
            {errors.city && (
              <p className="mt-1 text-xs text-[#B44A34] font-medium">{errors.city}</p>
            )}
          </div>

          <div>
            <label htmlFor="howHeard" className="block text-sm font-semibold text-[#0F433E] mb-1.5">
              איך שמעת עלינו? <span className="text-xs font-normal text-[#456863]">(רשות)</span>
            </label>
            <select
              id="howHeard"
              name="howHeard"
              value={howHeard}
              onChange={(e) => {
                setHowHeard(e.target.value);
                if (errors.howHeard) setErrors((p) => ({ ...p, howHeard: undefined }));
              }}
              className={`${inputBase} cursor-pointer border-[#D9D0BA] focus:border-[#0F433E]`}
            >
              <option value="">בחרי אפשרות...</option>
              {HOW_HEARD_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="block text-sm font-semibold text-[#0F433E]">
            טווח גילאים <span className="text-xs font-normal text-[#456863]">(רשות)</span>
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {AGE_GROUP_OPTIONS.map((option) => {
              const selected = ageGroup === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setAgeGroup((prev) => (prev === option ? '' : option))}
                  dir="ltr"
                  className={`min-h-[48px] px-3 py-2 rounded-xl border-2 text-base font-semibold tabular-nums transition-all cursor-pointer ${
                    selected
                      ? 'border-[#E0634B] bg-[#FDF1EC] text-[#0F433E] shadow-[0_4px_12px_-6px_rgba(224,99,75,0.45)]'
                      : 'border-[#E5DEC9] bg-[#FAF5E8]/55 text-[#27514C] hover:border-[#5C9B8F] hover:bg-[#FAF5E8]'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      {/* 3. אישור קבלת עדכונים */}
      <div className="pt-1">
        <label className="flex items-start gap-3 cursor-pointer min-h-[44px] py-1">
          <input
            type="checkbox"
            checked={updatesConsent}
            onChange={(e) => setUpdatesConsent(e.target.checked)}
            className="mt-1 w-5 h-5 rounded border-[#78938F] text-[#E0634B] focus:ring-[#0F433E] shrink-0 cursor-pointer accent-[#E0634B]"
          />
          <span className="text-sm text-[#0F433E] leading-relaxed">
            אשמח לקבל עדכונים על מפגשים, סדנאות וחוויות נוספות של בין לבין באמצעות המייל והווטסאפ. ניתן לבטל את ההסכמה בכל עת.
          </span>
        </label>
      </div>

      {/* הודעת פרטיות קצרה */}
      <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#456863] bg-[#FAF5E8]/70 rounded-xl px-3.5 py-2.5 border border-[#E5DEC9]/80">
        <Lock className="w-4 h-4 text-[#5C9B8F] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          הפרטים נאספים ונשמרים באופן מאובטח אך ורק לצורך ניהול ההרשמה והמפגש, ואינם חשופים לציבור.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-[#FDF1EE] border border-[#E0634B]/40 text-[#8F3524] rounded-2xl p-3.5 text-sm font-medium"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#E0634B]" />
          <span>{serverError}</span>
        </div>
      )}

      {/* 4. מעבר לתשלום */}
      <div className="pt-2 border-t border-[#E5DEC9] space-y-3">
        {isSelectedFull && (
          <div className="space-y-1 text-sm sm:text-base text-[#0F433E]">
            <p className="font-semibold text-[#B44A34]">
              המפגש מלא כרגע — הרשמה לרשימת המתנה ללא תשלום.
            </p>
            <p className="text-[#456863]">
              במידה ויתפנה מקום, דלית ואלסי יצרו איתך קשר להסדרת התשלום בביט ({displayPrice} ש&quot;ח).
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || loadingSessions}
          className={`w-full min-h-[56px] px-6 py-3.5 rounded-2xl font-display font-bold text-base sm:text-lg text-white flex items-center justify-center gap-2.5 shadow-md transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer ${
            isSelectedFull
              ? 'bg-[#0F433E] hover:bg-[#0B332F] shadow-[#0F433E]/15'
              : 'bg-[#E0634B] hover:bg-[#CC523B] shadow-[#E0634B]/20'
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>שומר את פרטייך...</span>
            </>
          ) : (
            <>
              <span className="tabular-nums">
                {isSelectedFull
                  ? 'הצטרפות לרשימת המתנה'
                  : `שרייני את מקומך | ${displayPrice} ש"ח`}
              </span>
              <ArrowLeft className="w-5 h-5 shrink-0" />
            </>
          )}
        </button>

        {!isSelectedFull && (
          <p className="text-xs sm:text-sm text-[#456863] text-center leading-relaxed">
            התשלום מתבצע באמצעות קבוצת ביט (Bit). מקומך יובטח לאחר קבלת התשלום.
          </p>
        )}
      </div>
    </form>
  );
}
