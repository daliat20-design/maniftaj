export type SessionId = 'age_45_60' | 'age_60_plus';

export type RegistrationStatus = 'רשומה' | 'רשימת המתנה';
export type PaymentStatus =
  | 'לא שולם'
  | 'שולם בפייבוקס'
  | 'שולם בביט'
  | 'שולם במזומן'
  | 'ממתינה לתשלום'
  | 'שולם'
  | 'רשימת המתנה';
export type ConfirmationSentStatus = 'טרם נשלח' | 'נשלח בוואטסאפ' | 'נשלח במייל';

export const HOW_HEARD_OPTIONS = [
  'דרך המרכז הקהילתי',
  'קבוצת ווטסאפ',
  'פייסבוק',
  'המלצה מחברה',
  'מכירה את בין לבין',
  'אחר',
] as const;

export const AGE_GROUP_OPTIONS = ['45-50', '50-55', '55-60', '60+'] as const;
export type AgeGroupOption = (typeof AGE_GROUP_OPTIONS)[number];

export interface SessionConfig {
  id: SessionId;
  title: string;
  dateLabel: string;
  timeLabel: string;
  location: string;
  priceNis: number;
  quota: number;
  payboxUrl: string;
}

export interface PublicSessionInfo {
  id: SessionId;
  title: string;
  dateLabel: string;
  timeLabel: string;
  location: string;
  priceNis: number;
  quota: number;
  registeredCount: number;
  waitlistCount: number;
  remainingSpots: number;
  isFull: boolean;
  payboxUrl: string;
}

export interface AdminSessionInfo extends PublicSessionInfo {}

export interface RegistrationRecord {
  id: string;
  createdAtMs: number;
  createdAtFormatted: string;
  sessionId: SessionId;
  sessionTitle: string;
  sessionDateLabel: string;
  firstName: string;
  lastName: string;
  phone: string;
  normalizedPhone: string;
  email: string;
  city: string;
  ageGroup: string;
  howHeard: string;
  updatesConsent: boolean;
  registrationStatus: RegistrationStatus;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  confirmationSentStatus: ConfirmationSentStatus;
}

export interface AdminUserRecord {
  email: string;
  name?: string;
  addedBy: string;
}

export interface RegisterPayload {
  sessionId: SessionId;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  city: string;
  ageGroup?: string;
  howHeard: string;
  updatesConsent: boolean;
  joinWaitlist?: boolean;
}

export interface RegisterResponse {
  success: boolean;
  registrationId: string;
  registrationStatus: RegistrationStatus;
  fullName: string;
  sessionTitle: string;
  dateLabel: string;
  timeLabel: string;
  location: string;
  priceNis: number;
  payboxUrl: string | null;
}
