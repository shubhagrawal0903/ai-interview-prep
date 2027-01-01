import { getSupabase } from '@/lib/supabaseClient';
import type { InterviewSession } from '@/lib/sessionTypes';

/** Returns the given Clerk user's sessions, newest first. Throws if the query fails. */
export async function getPastSessions(userId: string): Promise<InterviewSession[]> {
  const { data, error } = await getSupabase()
    .from('interview_sessions')
    .select('id, topic, session_data, created_at, updated_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
}
