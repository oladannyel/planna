import { ComponentCard } from "@/components/ui";

import type { PeriodFacts } from "./facts";

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Share finished, as a ring. The figures sit in text beside it. */
function CompletionCard({ finished, open }: { finished: number; open: number }) {
  const total = finished + open;
  const share = total === 0 ? 0 : finished / total;

  return (
    <ComponentCard title="Completion">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-display text-title-lg font-bold tabular-nums text-text-primary">
            {finished} of {total}
          </p>
          <p className="mt-1 text-sm text-text-secondary">tasks finished</p>
        </div>
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              strokeWidth="10"
              className="stroke-field"
            />
            {share > 0 ? (
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                strokeWidth="10"
                className="stroke-chart-2"
                strokeDasharray={`${share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              />
            ) : null}
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-title-sm font-bold tabular-nums text-text-primary">
            {Math.round(share * 100)}%
          </span>
        </div>
      </div>
    </ComponentCard>
  );
}

/** The narrow column beside a report: how much is done, and where. */
export function PeriodProgress({ facts }: { facts: PeriodFacts }) {
  return (
    <div className="grid content-start gap-4 md:grid-cols-2 xl:grid-cols-1 xl:gap-5">
      <CompletionCard finished={facts.finished} open={facts.open} />
      {facts.areas.length > 0 ? (
        <ComponentCard title="Progress by area">
          <ul className="space-y-4">
            {facts.areas.map(({ area, done, total }) => (
              <li key={area}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-text-primary">{area}</span>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {done} of {total} done
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-field" aria-hidden>
                  <div
                    className="h-full rounded-full bg-chart-2"
                    style={{ width: `${(done / total) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </ComponentCard>
      ) : null}
    </div>
  );
}
