interface DashboardSummaryProps {
  averageScore: number;
  totalSessions: number;
  answeredQuestions: number;
}

export function DashboardSummary({ averageScore, totalSessions, answeredQuestions }: DashboardSummaryProps) {
  const stats = [
    { label: 'Average score', value: `${averageScore}%` },
    { label: totalSessions === 1 ? 'Session' : 'Sessions', value: totalSessions },
    { label: answeredQuestions === 1 ? 'Answer' : 'Answers', value: answeredQuestions },
  ];

  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-6">
      {stats.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="text-4xl font-medium tracking-tight tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
