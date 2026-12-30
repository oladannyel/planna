import { addDays, endOfDay, endOfMonth, parseISO } from "date-fns";

import { PageHeader } from "@/components/layout";
import { MonthlySummary, getMonthlySummary, resolveMonth } from "@/features/monthly";
import {
  PeriodNumbers,
  WeeklyReport,
  getWeeklyReport,
  periodFacts,
  tasksInPeriod,
} from "@/features/reports";
import { getTasks } from "@/features/tasks/queries";
import { getWeekStart } from "@/features/weekly";

export default async function ReportsPage() {
  const today = new Date();
  const weekStart = getWeekStart(today);
  const monthRef = resolveMonth(undefined, today);

  const result = await getTasks();
  const all = result.ok ? result.value : [];

  const week = { start: parseISO(weekStart), end: endOfDay(addDays(parseISO(weekStart), 6)) };
  const monthStart = new Date(monthRef.year, monthRef.month - 1, 1);
  const month = { start: monthStart, end: endOfMonth(monthStart) };
  const weekHasTasks = tasksInPeriod(all, week).length > 0;
  const monthHasTasks = tasksInPeriod(all, month).length > 0;

  const weekly = await getWeeklyReport(weekStart);
  const monthly = await getMonthlySummary(monthRef.year, monthRef.month);

  return (
    <div className="space-y-8">
      <PageHeader title="Reports" crumbs={[{ label: "Home", href: "/" }, { label: "Reports" }]} />

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-text-secondary">This week</h2>
        {weekHasTasks ? <PeriodNumbers facts={periodFacts(all, week, today)} /> : null}
        <WeeklyReport
          weekStart={weekStart}
          hasTasks={weekHasTasks}
          initialNarrative={weekly.ok && weekly.value ? weekly.value.narrative : null}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-text-secondary">This month</h2>
        {monthHasTasks ? <PeriodNumbers facts={periodFacts(all, month, today)} /> : null}
        <MonthlySummary
          year={monthRef.year}
          month={monthRef.month}
          hasTasks={monthHasTasks}
          initialNarrative={monthly.ok && monthly.value ? monthly.value.narrative : null}
        />
      </section>
    </div>
  );
}
