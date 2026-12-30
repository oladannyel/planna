import Link from "next/link";

import { cn } from "@/lib/cn";

export type ReportPeriod = "week" | "month";

const OPTIONS: { value: ReportPeriod; label: string; href: string }[] = [
  { value: "week", label: "This week", href: "/reports" },
  { value: "month", label: "This month", href: "/reports?period=month" },
];

export function PeriodSwitch({ current }: { current: ReportPeriod }) {
  return (
    <nav aria-label="Report period" className="inline-flex rounded-lg bg-field p-1">
      {OPTIONS.map(({ value, label, href }) => (
        <Link
          key={value}
          href={href}
          aria-current={value === current ? "page" : undefined}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium transition-colors",
            value === current
              ? "bg-card text-text-primary shadow-theme-xs"
              : "text-text-secondary hover:text-text-primary",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
