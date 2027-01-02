import { getSupabase } from '@/lib/supabaseClient';
import { countRatings, getScore } from '@/lib/interview/rules';
import type { InterviewListItem, InterviewState, Turn } from '@/lib/interview/types';

/** Longer than one turn can take, so a crashed request cannot block the interview for good. */
const LOCK_MS = 150_000;

const toRow = (state: InterviewState) => ({
  state,
  is_finished: state.report !== null,
  score: state.report ? getScore(state.turns) : null,
});

export async function createInterview(userId: string, state: InterviewState): Promise<string> {
  const { data, error } = await getSupabase()
    .from('interviews')
    .insert({ user_id: userId, target: state.target, level: state.level, ...toRow(state) })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

/** Returns null if the interview does not exist or belongs to someone else. */
export async function getInterview(userId: string, id: string): Promise<InterviewState | null> {
  const { data, error } = await getSupabase()
    .from('interviews')
    .select('state')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.state ?? null;
}

/**
 * Like getInterview, but also reserves the interview for one request, so a double
 * click cannot answer twice. Returns null if it is finished or already reserved.
 */
export async function lockInterview(userId: string, id: string): Promise<InterviewState | null> {
  const now = new Date();
  const { data, error } = await getSupabase()
    .from('interviews')
    .update({ locked_until: new Date(now.getTime() + LOCK_MS).toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .eq('is_finished', false)
    .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
    .select('state')
    .maybeSingle();

  if (error) throw error;
  return data?.state ?? null;
}

/** Saves the new state, if there is one, and lets the next request in. */
export async function unlockInterview(userId: string, id: string, state?: InterviewState): Promise<void> {
  const { error } = await getSupabase()
    .from('interviews')
    .update({
      ...(state && toRow(state)),
      locked_until: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) throw error;
}

type InterviewRow = Omit<InterviewListItem, 'ratings'> & { is_finished: boolean; turns: Turn[] };

/** The user's interviews, newest first. */
export async function listInterviews(userId: string): Promise<InterviewListItem[]> {
  const { data, error } = await getSupabase()
    .from('interviews')
    .select('id, target, level, score, is_finished, created_at, turns:state->turns')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .overrideTypes<InterviewRow[], { merge: false }>();

  if (error) throw error;
  // Only the counts leave the server. Ratings of a running interview are still secret.
  return data.map(({ turns, is_finished, ...interview }) => ({
    ...interview,
    ratings: is_finished ? countRatings(turns) : null,
  }));
}
