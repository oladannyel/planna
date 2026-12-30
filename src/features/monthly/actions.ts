"use server";

import { endOfMonth, format, startOfMonth } from "date-fns";
import { revalidatePath } from "next/cache";

import type { InsightStats } from "@/features/analytics/metrics";
import { monthlyStats } from "@/features/analytics/metrics";
import { buildReportPrompt, createdInPeriod, periodFilter } from "@/features/reports/facts";
import { TASK_COLUMNS } from "@/features/tasks/columns";
import { rowToTask } from "@/features/tasks/mappers";
import { getAuthedContext } from "@/features/workspace/queries";
import { createCompletion } from "@/lib/ai-completion";
import { classifyProviderError } from "@/lib/ai-errors";
import { env } from "@/lib/env";
import { err, ok } from "@/lib/result";
import type { Result } from "@/lib/result";
import type { Json } from "@/types/database";

export interface MonthlySummaryResult {
  narrative: string;
  stats: InsightStats;
}

function topTagsToJson(stats: InsightStats): Json {
  return stats.topTags.map((tag) => ({ tag: tag.tag, count: tag.count }));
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
    topTags: topTagsToJson(stats),
  };
}

/**
 * Generate (or regenerate) the AI monthly summary and persist it. Returns a
 * VALIDATION_ERROR for an empty month so the caller skips AI + storage entirely.
 */
export async function generateMonthlySummary(
  year: number,
  month: number,
): Promise<Result<MonthlySummaryResult>> {
  const ctx = await getAuthedContext();
  if (!ctx.ok) return ctx;

  const first = new Date(year, month - 1, 1);
  const period = { start: startOfMonth(first), end: endOfMonth(first) };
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
    return err({ code: "VALIDATION_ERROR", message: "No tasks to summarize this month" });
  }

  const stats = monthlyStats(createdInPeriod(tasks, period));
  const label = format(first, "MMMM yyyy");
  const prompt = buildReportPrompt("month", label, tasks, period, new Date());

  let narrative = "Summary unavailable.";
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
    return err({ code: "AI_ERROR", message: "Monthly summary generation failed", cause });
  }

  const { error: upsertError } = await ctx.value.supabase.from("monthly_summaries").upsert(
    {
      workspace_id: ctx.value.workspaceId,
      year,
      month,
      narrative,
      stats: statsToJson(stats),
      top_categories: topTagsToJson(stats),
    },
    { onConflict: "workspace_id,year,month" },
  );

  if (upsertError) {
    return err({ code: "DB_ERROR", message: upsertError.message });
  }

  revalidatePath("/monthly");
  revalidatePath("/reports");
  return ok({ narrative, stats });
}
