"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/shared";
import { ComponentCard } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { NarrativeView } from "@/features/reports/NarrativeView";

import { generateMonthlySummary } from "./actions";

interface MonthlySummaryProps {
  year: number;
  month: number;
  hasTasks: boolean;
  initialNarrative: string | null;
  /** The dates covered, shown under the title. */
  description?: string;
  /** How to lay the text out; see `NarrativeView`. */
  layout?: "rows" | "columns";
}

export function MonthlySummary({
  year,
  month,
  hasTasks,
  initialNarrative,
  description,
  layout = "rows",
}: MonthlySummaryProps) {
  const [narrative, setNarrative] = useState<string | null>(initialNarrative);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate(): Promise<void> {
    setBusy(true);
    setError(null);
    const result = await generateMonthlySummary(year, month);
    setBusy(false);
    if (result.ok) {
      setNarrative(result.value.narrative);
    } else {
      setError("Couldn't generate the summary. Please try again.");
    }
  }

  if (!hasTasks) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Nothing to summarize"
        message="There's no activity this month yet — complete some tasks and check back."
      />
    );
  }

  return (
    <ComponentCard
      title="AI summary"
      {...(description ? { description } : {})}
      action={
        <Button onClick={() => void generate()} loading={busy}>
          {busy ? "Generating…" : narrative !== null ? "Regenerate" : "Generate summary"}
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
        <NarrativeView narrative={narrative} layout={layout} />
      ) : (
        <p className="text-sm text-text-muted">No summary generated yet.</p>
      )}

      {error !== null ? <p className="mt-4 text-sm text-danger-ink">{error}</p> : null}
    </ComponentCard>
  );
}
