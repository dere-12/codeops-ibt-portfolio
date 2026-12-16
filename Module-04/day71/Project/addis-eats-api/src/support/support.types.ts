export const SUPPORT_CATEGORIES = [
  'DELIVERY_FAILURE',
  'FOOD_QUALITY',
  'PAYMENT',
  'ACCOUNT',
  'OTHER',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const URGENCY_LEVELS = ['LOW', 'HIGH'] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

export type SupportMessageStatus = 'PENDING' | 'CLASSIFIED';

export interface TriageResult {
  category: SupportCategory;
  urgency: Urgency;
}

export interface SupportMessage {
  id: string;
  message: string;
  status: SupportMessageStatus;
  createdAt: string;
  triage?: TriageResult;
}

export const TRIAGE_FALLBACK: Readonly<TriageResult> = {
  category: 'OTHER',
  urgency: 'LOW',
};
