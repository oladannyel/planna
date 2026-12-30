import { ArrowRight, CheckCircle2, CircleAlert } from "lucide-react";

import { cn } from "@/lib/cn";

import { parseNarrative } from "./narrative";
import type { NarrativeBlock } from "./narrative";

/** Every report runs in this order: what got done, what is stuck, what next. */
const MARKERS = [
  { icon: CheckCircle2, tone: "bg-teal/15 text-teal-ink" },
  { icon: CircleAlert, tone: "bg-amber/15 text-amber" },
  { icon: ArrowRight, tone: "bg-purple/15 text-purple-ink" },
];

function Blocks({ blocks }: { blocks: NarrativeBlock[] }) {
  return blocks.map((block, index) =>
    block.type === "list" ? (
      <ul key={index} className="list-disc space-y-1 pl-5">
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex}>{item}</li>
        ))}
      </ul>
    ) : (
      <p key={index}>{block.text}</p>
    ),
  );
}

/**
 * A generated narrative, filling whatever card holds it.
 *
 * `rows` suits a card beside a narrow column. `columns` suits a full-width
 * card, where a single row of text would be too long to read comfortably.
 */
export function NarrativeView({
  narrative,
  layout = "rows",
}: {
  narrative: string;
  layout?: "rows" | "columns";
}) {
  const sections = parseNarrative(narrative);
  const marked = sections.length <= MARKERS.length && sections.every((s) => s.heading !== null);

  return (
    <div
      className={cn(
        "leading-relaxed text-text-secondary",
        layout === "columns" ? "text-sm" : "divide-y divide-border text-[15px]",
        layout === "columns" && sections.length > 1 && "grid gap-6 lg:grid-cols-3",
      )}
    >
      {sections.map((section, index) => {
        const marker = marked ? MARKERS[index] : undefined;
        const Icon = marker?.icon;
        return (
          <div
            key={index}
            className={cn("flex gap-4", layout === "rows" && "py-6 first:pt-2 last:pb-0")}
          >
            {marker && Icon ? (
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  marker.tone,
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
            ) : null}
            <div className="min-w-0 flex-1 space-y-2.5">
              {section.heading !== null ? (
                <h4 className="font-semibold text-text-primary">{section.heading}</h4>
              ) : null}
              <Blocks blocks={section.blocks} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
