import Link from 'next/link';
import type { InterviewView, Rating } from '@/lib/interview/types';

const RATING_LABELS: Record<Rating, { text: string; className: string }> = {
  strong: { text: 'Strong answer.', className: 'text-good' },
  partial: { text: 'Partly there.', className: 'text-ink' },
  weak: { text: 'Not there yet.', className: 'text-weak' },
};

function Points({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-medium">{title}</h2>
      <ul className="mt-3 list-disc space-y-3 pl-5 leading-relaxed marker:text-muted">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function InterviewReport({ interview }: { interview: InterviewView }) {
  const { report, score, topicScores, turns } = interview;
  if (!report) return null;

  return (
    <div className="appear">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Your interview report</h1>
          <p className="mt-2 line-clamp-2 max-w-prose text-muted">
            {interview.level}, {interview.target}
          </p>
        </div>
        <Link href="/interview" className="btn-primary">
          New interview
        </Link>
      </div>

      <p className="mt-8 max-w-prose text-lg leading-relaxed">{report.summary}</p>

      <section className="mt-10">
        <h2 className="flex justify-between text-lg font-medium">
          Overall <span className="tabular-nums">{score}%</span>
        </h2>
        <ul className="mt-4 space-y-3">
          {topicScores.map(({ topic, score: topicScore }) => (
            <li key={topic} className="grid grid-cols-[1fr_6rem_3rem] items-center gap-4 sm:grid-cols-[1fr_12rem_3rem]">
              <span className="break-words">{topic}</span>
              <span aria-hidden="true" className="h-1 rounded-full bg-line">
                <span className="block h-full rounded-full bg-ink" style={{ width: `${topicScore}%` }} />
              </span>
              <span className="text-right text-muted tabular-nums">{topicScore}%</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          A strong answer counts as 100, a partly correct one as 50 and a weak one as 0.
        </p>
      </section>

      <Points title="What went well" items={report.strengths} />
      <Points title="What to improve" items={report.improvements} />
      <Points title="What to study next" items={report.study_next} />

      <section className="mt-14">
        <h2 className="text-lg font-medium">Question by question</h2>
        <ol className="mt-3 divide-y divide-line border-y border-line">
          {turns.map((turn, index) => (
            <li key={index} className="grid grid-cols-[1.75rem_1fr] py-5">
              <span className="text-muted tabular-nums">{index + 1}</span>
              <div className="max-w-prose min-w-0 break-words">
                <p className="font-medium">{turn.question}</p>
                <p className="mt-2 whitespace-pre-wrap text-muted">{turn.answer}</p>
                {turn.rating && (
                  <p className="mt-2">
                    <span className={RATING_LABELS[turn.rating].className}>{RATING_LABELS[turn.rating].text}</span>{' '}
                    {turn.note}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
