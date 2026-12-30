import { addDays, endOfDay, endOfMonth, format, parseISO } from "date-fns";

import { PageHeader } from "@/components/layout";
import { MonthlySummary, getMonthlySummary, monthLabel, resolveMonth } from "@/features/monthly";
import {
  PeriodNumbers,
  PeriodProgress,
  PeriodSwitch,
  WeeklyReport,
  getWeeklyReport,
  periodFacts,
  tasksInPeriod,
} from "@/features/reports";
import { getTasks } from "@/features/tasks/queries";
import { getWeekStart } from "@/features/weekly";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const monthly = (await searchParams).period === "month";
  const today = new Date();
  const weekStart = getWeekStart(today);
  const monthRef = resolveMonth(undefined, today);

  const start = monthly ? new Date(monthRef.year, monthRef.month - 1, 1) : parseISO(weekStart);
  const end = monthly ? endOfMonth(start) : endOfDay(addDays(start, 6));
  const label = monthly
    ? monthLabel(monthRef)
    : `${format(start, "MMM d")} to ${format(end, "MMM d, yyyy")}`;

  const [result, stored] = await Promise.all([
    getTasks(),
    monthly ? getMonthlySummary(monthRef.year, monthRef.month) : getWeeklyReport(weekStart),
  ]);
  const tasks = result.ok ? result.value : [];
  const hasTasks = tasksInPeriod(tasks, { start, end }).length > 0;
  const facts = periodFacts(tasks, { start, end }, today);
  const initialNarrative = stored.ok && stored.value ? stored.value.narrative : null;

  const report = monthly ? (
    <MonthlySummary
      year={monthRef.year}
      month={monthRef.month}
      hasTasks={hasTasks}
      initialNarrative={initialNarrative}
      description={label}
    />
  ) : (
    <WeeklyReport
      weekStart={weekStart}
      hasTasks={hasTasks}
      initialNarrative={initialNarrative}
      description={label}
    />
  );

  return (
    <div className="space-y-4 xl:space-y-5">
      <PageHeader
        title="Reports"
        crumbs={[{ label: "Home", href: "/" }, { label: "Reports" }]}
        action={<PeriodSwitch current={monthly ? "month" : "week"} />}
      />
      <h2 className="sr-only">{monthly ? "This month" : "This week"}</h2>

      {hasTasks ? (
        <>
          <PeriodNumbers facts={facts} />
          <div className="grid gap-4 xl:grid-cols-3 xl:gap-5">
            {/* Stretched, so the report ends level with the column beside it. */}
            <div className="xl:col-span-2 xl:[&>*]:h-full">{report}</div>
            <PeriodProgress facts={facts} />
          </div>
        </>
      ) : (
        report
      )}
    </div>
  );
}
