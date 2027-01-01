import type { SessionItem } from '@/lib/sessionTypes';

/**
 * Percentage (0-100) of attempted questions that were answered correctly.
 * Questions without feedback were not attempted and do not affect the score.
 */
export function calculateSessionScore(sessionData: SessionItem[]): number {
  const attempted = sessionData.filter((item) => item.ai_feedback);
  if (attempted.length === 0) return 0;

  const correct = attempted.filter((item) => item.ai_feedback?.is_correct_enough).length;
  return Math.round((correct / attempted.length) * 100);
}
