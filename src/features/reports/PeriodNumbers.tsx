import type { PeriodFacts } from "./facts";

/** The figures behind a report, counted from the board rather than by the AI. */
export function PeriodNumbers({ facts }: { facts: PeriodFacts }) {
  const cards = [
    { label: "Created", value: facts.created },
    { label: "Finished", value: facts.finished },
    { label: "Still open", value: facts.open },
    { label: "Overdue", value: facts.overdue, alert: facts.overdue > 0 },
  ];

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="surface flex flex-col-reverse p-4">
            <dt className="text-xs text-text-secondary">{card.label}</dt>
            <dd className={`text-xl font-bold ${card.alert ? "text-danger-ink" : ""}`}>
              {card.value}
            </dd>
          </div>
        ))}
      </dl>

      {facts.areas.length > 0 ? (
        <div className="surface space-y-3 p-4">
          <h3 className="text-sm font-medium">Progress by area</h3>
          <ul className="space-y-2.5">
            {facts.areas.map(({ area, done, total }) => (
              <li
                key={area}
                className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-sm"
              >
                <span className="truncate text-text-secondary" title={area}>
                  {area}
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-border" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-chart-2"
                    style={{ width: `${(done / total) * 100}%` }}
                  />
                </span>
                <span className="text-xs text-text-secondary">
                  {done} of {total} done
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
