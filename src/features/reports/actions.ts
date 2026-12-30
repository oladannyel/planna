"use server";

import { addDays, endOfDay, format, parseISO } from "date-fns";
import { revalidatePath } from "next/cache";

import type { InsightStats } from "@/features/analytics/metrics";
import { monthlyStats } from "@/features/analytics/metrics";
import { generateMonthlySummary } from "@/features/monthly/actions";
import type { MonthlySummaryResult } from "@/features/monthly/actions";
import { TASK_COLUMNS } from "@/features/tasks/columns";
import { rowToTask } from "@/features/tasks/mappers";
import { getAuthedContext } from "@/features/workspace/queries";
import { createCompletion } from "@/lib/ai-completion";
import { classifyProviderError } from "@/lib/ai-errors";
import { env } from "@/lib/env";
import { err, ok } from "@/lib/result";
import type { Result } from "@/lib/result";
import type { Json } from "@/types/database";

import { buildReportPrompt, createdInPeriod, periodFilter } from "./facts";

export interface WeeklyReportResult {
  narrative: string;
  stats: InsightStats;
}

function statsToJson(stats: InsightStats): Json {
  return {
    totalCreated: stats.totalCreated,
    totalCompleted: stats.totalCompleted,
    totalCarried: stats.totalCarried,
    completionRate: stats.completionRate,
    carryoverRate: stats.carryoverRate,
    avgCycleTimeHours: stats.avgCycleTimeHours,
    onTimeRate: stats.onTimeRate,
    topTags: stats.topTags.map((tag) => ({ tag: tag.tag, count: tag.count })),
  };
}

/** Generate (or regenerate) the weekly report and persist it. Skips empty weeks. */
export async function generateWeeklyReport(weekStart: string): Promise<Result<WeeklyReportResult>> {
  const ctx = await getAuthedContext();
  if (!ctx.ok) return ctx;

  const start = parseISO(weekStart);
  const period = { start, end: endOfDay(addDays(start, 6)) };
  const { data, error } = await ctx.value.supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("workspace_id", ctx.value.workspaceId)
    .or(periodFilter(period));

  if (error) {
    return err({ code: "DB_ERROR", message: error.message });
  }

  const tasks = data.map(rowToTask);
  if (tasks.length === 0) {
    return err({ code: "VALIDATION_ERROR", message: "No tasks to report for this week" });
  }

  const stats = monthlyStats(createdInPeriod(tasks, period));
  const label = `the week of ${format(start, "MMM d, yyyy")}`;
  const prompt = buildReportPrompt("week", label, tasks, period, new Date());

  let narrative = "Report unavailable.";
  try {
    const response = await createCompletion(
      {
        model: env.AI_REPORT_MODEL,
        max_tokens: 1500,
        temperature: 0.4,
        messages: [{ role: "user", content: prompt }],
      },
      // A reasoning model can spend its whole budget on the scratchpad and
      // return 200 with no content. Saving that as the narrative would write
      // the placeholder into the database as though it were the report.
      { accept: (content) => content.trim().length > 0 },
    );
    narrative = response.choices[0]?.message?.content?.trim() || narrative;
  } catch (cause) {
    const classified = classifyProviderError(cause);
    if (classified) return err(classified);
    return err({ code: "AI_ERROR", message: "Weekly report generation failed", cause });
  }

  const { error: upsertError } = await ctx.value.supabase.from("weekly_reports").upsert(
    {
      workspace_id: ctx.value.workspaceId,
      week_start: weekStart,
      narrative,
      stats: statsToJson(stats),
    },
    { onConflict: "workspace_id,week_start" },
  );

  if (upsertError) {
    return err({ code: "DB_ERROR", message: upsertError.message });
  }

  revalidatePath("/reports");
  return ok({ narrative, stats });
}

/** The monthly report reuses the monthly summary generation. */
export async function generateMonthlyReport(
  year: number,
  month: number,
): Promise<Result<MonthlySummaryResult>> {
  return generateMonthlySummary(year, month);
}

/**
 * Yearly summary — not yet implemented (spec §10 stub). Must stay `async`
 * because "use server" requires all exports to be async functions.
 */
// eslint-disable-next-line @typescript-eslint/require-await
export async function generateYearlySummary(year: number): Promise<Result<never>> {
  return err({
    code: "NOT_FOUND",
    message: `Yearly summary for ${String(year)} not yet implemented`,
  });
}
