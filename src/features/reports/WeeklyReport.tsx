"use client";

import { FileText } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/shared";
import { ComponentCard } from "@/components/ui";
import { Button } from "@/components/ui/Button";

import { NarrativeView } from "./NarrativeView";
import { generateWeeklyReport } from "./actions";

interface WeeklyReportProps {
  weekStart: string;
  hasTasks: boolean;
  initialNarrative: string | null;
  /** The dates covered, shown under the title. */
  description?: string;
}

export function WeeklyReport({
  weekStart,
  hasTasks,
  initialNarrative,
  description,
}: WeeklyReportProps) {
  const [narrative, setNarrative] = useState<string | null>(initialNarrative);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate(): Promise<void> {
    setBusy(true);
    setError(null);
    const result = await generateWeeklyReport(weekStart);
    setBusy(false);
    if (result.ok) {
      setNarrative(result.value.narrative);
    } else {
      setError("Couldn't generate the report. Please try again.");
    }
  }

  if (!hasTasks) {
    return (
      <EmptyState
        icon={FileText}
        title="No activity this week"
        message="Once you create or complete tasks this week, you can generate a report."
      />
    );
  }

  return (
    <ComponentCard
      title="Weekly report"
      {...(description ? { description } : {})}
      action={
        <Button onClick={() => void generate()} loading={busy}>
          {busy ? "Generating…" : narrative !== null ? "Regenerate" : "Generate report"}
        </Button>
      }
    >
      {busy ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-3 w-full animate-pulse rounded bg-field" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-field" />
          <div className="h-3 w-4/6 animate-pulse rounded bg-field" />
        </div>
      ) : narrative !== null ? (
        <NarrativeView narrative={narrative} />
      ) : (
        <p className="text-sm text-text-muted">No report generated yet.</p>
      )}

      {error !== null ? <p className="mt-4 text-sm text-danger-ink">{error}</p> : null}
    </ComponentCard>
  );
}
