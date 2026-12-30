import { parseNarrative } from "./narrative";

/** A generated narrative, laid out as short titled sections. */
export function NarrativeView({ narrative }: { narrative: string }) {
  return (
    <div className="max-w-prose space-y-5 text-sm leading-relaxed text-text-secondary">
      {parseNarrative(narrative).map((section, index) => (
        <div key={index} className="space-y-1.5">
          {section.heading !== null ? (
            <h4 className="font-semibold text-text-primary">{section.heading}</h4>
          ) : null}
          {section.blocks.map((block, position) =>
            block.type === "list" ? (
              <ul key={position} className="list-disc space-y-1 pl-5">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{item}</li>
                ))}
              </ul>
            ) : (
              <p key={position}>{block.text}</p>
            ),
          )}
        </div>
      ))}
    </div>
  );
}
