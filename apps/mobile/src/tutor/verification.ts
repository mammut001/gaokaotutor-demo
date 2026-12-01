import type { Verification } from './types';

export type VerificationTone = 'good' | 'bad' | 'neutral';

/** What the badge says. Only checks the server made itself are shown, never the model's opinion. */
export function verificationLabel(v: Verification | undefined): { text: string; tone: VerificationTone } | null {
  if (!v) return null;
  if (v.source === 'consensus') {
    return v.verdict === 'correct'
      ? { text: '✓ 与三次独立求解的结果一致', tone: 'good' }
      : { text: '✗ 与三次独立求解的结果不一致', tone: 'bad' };
  }
  switch (v.verdict) {
    case 'correct':
      return { text: '✓ 已精确验算：结果正确', tone: 'good' };
    case 'wrong':
      return { text: '✗ 已精确验算：结果不对', tone: 'bad' };
    case 'checked':
      return { text: '✓ 最后结果已精确验算', tone: 'good' };
    case 'corrected':
      return { text: '最后结果按精确验算作了更正', tone: 'neutral' };
    default:
      return null;
  }
}
