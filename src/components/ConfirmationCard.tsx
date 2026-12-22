import { useState } from 'react';
import { Check, Copy, ExternalLink, Calendar, Clock, MapPin, ArrowRight } from 'lucide-react';
import { BIT_GROUP_URL } from '../services/registrationService';
import type { RegisterResponse } from '../types';

interface ConfirmationCardProps {
  result: RegisterResponse;
  onReset: () => void;
}

export function ConfirmationCard({ result, onReset }: ConfirmationCardProps) {
  const [copiedName, setCopiedName] = useState(false);

  const handleCopyName = async () => {
    try {
      await navigator.clipboard.writeText(result.fullName);
      setCopiedName(true);
      setTimeout(() => setCopiedName(false), 2500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const isWaitlist = result.registrationStatus === 'רשימת המתנה';
  const rawPaymentUrl = result.payboxUrl?.trim() || '';
  const bitPaymentUrl =
    rawPaymentUrl && !/payboxapp\.com/i.test(rawPaymentUrl) ? rawPaymentUrl : BIT_GROUP_URL;

  return (
    <div className="bg-[#FFFDF8] rounded-3xl border border-[#E5DEC9] shadow-[0_12px_40px_-12px_rgba(15,67,62,0.08)] p-6 sm:p-8 text-right">
      <div className="flex items-center gap-3 mb-5">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            isWaitlist ? 'bg-[#F2B34B]/20 text-[#9A6008]' : 'bg-[#C9DFD7] text-[#0F433E]'
          }`}
        >
          <Check className="w-6 h-6" strokeWidth={2.5} />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-[#0F433E] leading-tight">
            {isWaitlist ? 'נרשמת לרשימת ההמתנה בהצלחה!' : 'פרטייך נקלטו בהצלחה!'}
          </h2>
          <p className="text-sm text-[#456863] mt-0.5">{result.sessionTitle}</p>
        </div>
      </div>

      {!isWaitlist ? (
        <div className="space-y-4 text-[#0F433E]">
          <p className="text-base sm:text-lg leading-relaxed font-medium">
            כעת נותר רק להשלים את התשלום בסך <strong className="tabular-nums">{result.priceNis} ש״ח</strong> בקבוצת הביט (Bit).
          </p>

          <div className="bg-[#FAF5E8] border border-[#E5DEC9] rounded-2xl p-4 space-y-2.5">
            <p className="text-sm sm:text-base text-[#0F433E] leading-relaxed">
              בעת התשלום יש לציין את שמך המלא כפי שהוזן בטופס ההרשמה:
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF8] border border-[#E5DEC9] rounded-xl px-4 py-2.5">
              <span className="font-bold text-base text-[#0F433E]">{result.fullName}</span>
              <button
                type="button"
                onClick={handleCopyName}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F433E] hover:text-[#E0634B] transition-colors min-h-[36px] px-2.5 rounded-lg bg-[#FAF5E8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedName ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#5C9B8F]" />
                    <span>השם הועתק</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>העתקת השם</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <a
            href={bitPaymentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-[#E0634B] hover:bg-[#CC523B] text-white font-display font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-md shadow-[#E0634B]/20 transition-all active:scale-[0.99]"
          >
            <span>מעבר לתשלום בביט ({result.priceNis} ש״ח)</span>
            <ExternalLink className="w-5 h-5 shrink-0" />
          </a>

          <p className="text-xs sm:text-sm text-[#456863] text-center leading-relaxed">
            הקישור פותח את קבוצת התשלום בביט (Bit). מקומך יובטח לאחר קבלת התשלום.
          </p>
        </div>
      ) : (
        <div className="space-y-4 text-[#0F433E]">
          <p className="text-base leading-relaxed">
            המפגש מלא כרגע, ולכן שמרנו את פרטייך ברשימת ההמתנה. אין צורך לבצע תשלום בשלב זה — ניצור איתך קשר במידה ויתפנה מקום.
          </p>
        </div>
      )}

      {/* Compact summary of booked session */}
      <div className="mt-6 pt-5 border-t border-[#E5DEC9] grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-[#456863]">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#5C9B8F] shrink-0" />
          <span>{result.dateLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#5C9B8F] shrink-0" />
          <span>{result.timeLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#5C9B8F] shrink-0" />
          <span>{result.location}</span>
        </div>
      </div>

      {/* Warm closing signature */}
      <div className="mt-6 pt-5 border-t border-[#E5DEC9] space-y-1 text-[#0F433E]">
        <p className="text-base font-medium">מחכות לפגוש אותך ולגלות יחד מה נפתח...</p>
        <p className="font-display font-bold text-base">דלית ואלסי</p>
        <p className="text-sm text-[#456863]">בין לבין | מרחבים לנשים</p>
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#456863] hover:text-[#0F433E] transition-colors min-h-[44px] cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>חזרה לדף ההרשמה</span>
        </button>
      </div>
    </div>
  );
}
