import { getSupabase } from '@/lib/supabaseClient';
import type { SessionItem } from '@/lib/sessionTypes';

interface SaveSessionInput {
  sessionId: string;
  topic: string;
  sessionData: SessionItem[];
  userId: string;
}

/**
 * Creates the session on its first save and updates the same row afterwards.
 * The update also matches on user_id, so a user can never overwrite someone
 * else's session by sending its ID: the insert then fails on the primary key.
 */
export async function saveSession({ sessionId, topic, sessionData, userId }: SaveSessionInput): Promise<void> {
  const supabase = getSupabase();

  const { data: updated, error: updateError } = await supabase
    .from('interview_sessions')
    .update({ topic, session_data: sessionData, updated_at: new Date().toISOString() })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select('id');

  if (updateError) throw updateError;
  if (updated.length > 0) return;

  const { error: insertError } = await supabase
    .from('interview_sessions')
    .insert({ id: sessionId, topic, session_data: sessionData, user_id: userId });

  if (insertError) throw insertError;
}
