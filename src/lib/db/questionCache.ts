import { getSupabase } from '@/lib/supabaseClient';

export interface Question {
  question: string;
  answer: string;
}

export interface QuestionSet {
  id: string;
  questions: Question[];
}

/** "  React  Hooks" and "react hooks" share their question sets. */
const toTopicKey = (topic: string) => topic.trim().replace(/\s+/g, ' ').toLowerCase();

/** All saved question sets for a topic, oldest first. */
export async function getQuestionSets(topic: string): Promise<QuestionSet[]> {
  const { data, error } = await getSupabase()
    .from('question_sets')
    .select('id, questions')
    .eq('topic_key', toTopicKey(topic))
    .order('created_at');

  if (error) throw error;
  return data;
}

/** Questions from this user's saved sessions on the topic. */
export async function getPracticedQuestions(userId: string, topic: string): Promise<Set<string>> {
  // ilike ignores case; its wildcards must be escaped to match literally
  const pattern = topic.trim().replace(/[\\%_]/g, '\\$&');
  const { data, error } = await getSupabase()
    .from('interview_sessions')
    .select('session_data')
    .eq('user_id', userId)
    .ilike('topic', pattern);

  if (error) throw error;
  return new Set(data.flatMap(({ session_data }) => session_data.map((item: Question) => item.question)));
}

/** Saves a new set and returns its ID. */
export async function saveQuestionSet(topic: string, questions: Question[]): Promise<string> {
  const { data, error } = await getSupabase()
    .from('question_sets')
    .insert({ topic_key: toTopicKey(topic), questions })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}
