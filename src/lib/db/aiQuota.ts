import { getSupabase } from '@/lib/supabaseClient';

/** AI requests each user may make per day (UTC). */
const DAILY_LIMITS = {
  generate: 10,
  feedback: 60,
  interview: 3,
  document: 5,
};

type AiRequestKind = keyof typeof DAILY_LIMITS;

export const DAILY_LIMIT_MESSAGE = 'You have reached your daily limit. Please come back tomorrow.';

/**
 * Counts one AI request for the user. Returns false once the daily limit is used up.
 * If the count itself fails, the request is allowed: practice matters more than the limit.
 */
export async function spendAiQuota(userId: string, kind: AiRequestKind): Promise<boolean> {
  try {
    const { data, error } = await getSupabase().rpc('use_ai_quota', {
      p_user_id: userId,
      p_kind: kind,
      p_limit: DAILY_LIMITS[kind],
    });
    if (error) throw error;
    return data === true;
  } catch (error) {
    console.error('Could not check the daily AI limit:', error);
    return true;
  }
}

/** Gives back one request that failed. Best effort: a lost refund only costs the user one request. */
export async function refundAiQuota(userId: string, kind: AiRequestKind): Promise<void> {
  try {
    const row = { user_id: userId, kind, day: new Date().toISOString().slice(0, 10) };
    const { data, error } = await getSupabase().from('ai_usage').select('used').match(row).single();
    if (error) throw error;

    // Matching on the old count keeps a request made in the meantime from being lost
    const { error: updateError } = await getSupabase()
      .from('ai_usage')
      .update({ used: Math.max(data.used - 1, 0) })
      .match({ ...row, used: data.used });
    if (updateError) throw updateError;
  } catch (error) {
    console.error('Could not refund a failed AI request:', error);
  }
}
