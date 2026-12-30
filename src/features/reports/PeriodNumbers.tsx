import { CheckCircle2, CircleAlert, ListTodo, PlusCircle } from "lucide-react";

import { cn } from "@/lib/cn";

import type { PeriodFacts } from "./facts";

/** The headline row, counted from the board rather than by the AI. */
export function PeriodNumbers({ facts }: { facts: PeriodFacts }) {
  const late = facts.overdue > 0;
  const tiles = [
    {
      label: "Created",
      value: facts.created,
      icon: PlusCircle,
      tone: "bg-purple/15 text-purple-ink",
    },
    {
      label: "Finished",
      value: facts.finished,
      icon: CheckCircle2,
      tone: "bg-teal/15 text-teal-ink",
    },
    { label: "Still open", value: facts.open, icon: ListTodo, tone: "bg-amber/15 text-amber" },
    {
      label: "Overdue",
      value: facts.overdue,
      icon: CircleAlert,
      tone: late ? "bg-danger/15 text-danger-ink" : "bg-field text-text-secondary",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-5">
      {tiles.map(({ label, value, icon: Icon, tone }) => (
        <div key={label} className="surface flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <span
            className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}
          >
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col-reverse">
            <dt className="text-sm text-text-secondary">{label}</dt>
            <dd
              // Not `cn`: it reads the size and the colour as rivals and drops one.
              className={`font-display text-title-lg font-bold tabular-nums ${
                label === "Overdue" && late ? "text-danger-ink" : "text-text-primary"
              }`}
            >
              {value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
