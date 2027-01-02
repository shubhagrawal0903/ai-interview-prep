import Link from 'next/link';
import type { InterviewListItem } from '@/lib/interview/types';

export function InterviewList({ interviews }: { interviews: InterviewListItem[] }) {
  if (interviews.length === 0) {
    return (
      <div className="border-t border-line pt-5">
        <p className="text-muted">No interviews yet. Try one when you want more than single questions.</p>
        <Link href="/interview" className="btn-primary mt-6">
          Start an interview
        </Link>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-line border-y border-line">
      {interviews.map(({ id, target, level, score, created_at }) => (
        <li key={id}>
          <Link href={`/interview/${id}`} className="group flex items-center justify-between gap-4 py-4">
            <span className="min-w-0">
              <span className="block truncate font-medium group-hover:underline group-hover:decoration-muted/50 group-hover:underline-offset-4">
                {target}
              </span>
              <span className="mt-0.5 block text-sm text-muted">
                {new Date(created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                {', '}
                {level}
              </span>
            </span>
            <span className={`shrink-0 tabular-nums ${score === null ? 'text-muted' : 'font-medium'}`}>
              {score === null ? 'Continue' : `${score}%`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
