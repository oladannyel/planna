import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NarrativeView } from "../NarrativeView";
import { parseNarrative } from "../narrative";

describe("parseNarrative", () => {
  it("cleans the labels saved in older reports", () => {
    const saved =
      "**Paragraph 1: What was accomplished.** In December you created 31 tasks.\n\n**Paragraph 2: Where momentum broke down.** 15 are open.";
    expect(parseNarrative(saved)).toEqual([
      {
        heading: "What was accomplished",
        blocks: [{ type: "text", text: "In December you created 31 tasks." }],
      },
      {
        heading: "Where momentum broke down",
        blocks: [{ type: "text", text: "15 are open." }],
      },
    ]);
  });

  it("reads hash headings and joins wrapped lines", () => {
    expect(parseNarrative("## Next step\nPick one\ntask.\n\nThen rest.")).toEqual([
      {
        heading: "Next step",
        blocks: [
          { type: "text", text: "Pick one task." },
          { type: "text", text: "Then rest." },
        ],
      },
    ]);
  });

  it("keeps bold words inside a sentence as text, without the stars", () => {
    expect(parseNarrative("**16 tasks** were *really* finished, `all` good.")).toEqual([
      {
        heading: null,
        blocks: [{ type: "text", text: "16 tasks were really finished, all good." }],
      },
    ]);
  });

  it("drops an unbolded paragraph label and horizontal rules", () => {
    expect(parseNarrative("Paragraph 1: You did well.\n---\n**Next step**: Rest.")).toEqual([
      { heading: null, blocks: [{ type: "text", text: "You did well." }] },
      { heading: "Next step", blocks: [{ type: "text", text: "Rest." }] },
    ]);
  });

  it("groups bullets, and leaves ordinary arithmetic alone", () => {
    expect(parseNarrative("- one\n* two\n\n2 * 3 * 4 is 24")).toEqual([
      {
        heading: null,
        blocks: [
          { type: "list", items: ["one", "two"] },
          { type: "text", text: "2 * 3 * 4 is 24" },
        ],
      },
    ]);
  });

  it("returns nothing for blank text", () => {
    expect(parseNarrative(" \n ")).toEqual([]);
  });
});

describe("NarrativeView", () => {
  it("renders headings, text and lists", () => {
    render(<NarrativeView narrative={"## Next step\nRest.\n- Sleep"} />);
    expect(screen.getByRole("heading", { name: "Next step" })).toBeInTheDocument();
    expect(screen.getByText("Rest.")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Sleep");
  });

  it("lays three titled sections out in columns, each with an icon", () => {
    const { container } = render(
      <NarrativeView layout="columns" narrative={"## A\nx\n## B\ny\n## C\nz"} />,
    );
    expect(container.firstElementChild).toHaveClass("lg:grid-cols-3");
    expect(container.querySelectorAll("svg")).toHaveLength(3);
  });

  it("shows older reports without headings as plain paragraphs", () => {
    const { container } = render(<NarrativeView narrative={"One.\n\nTwo."} />);
    expect(container.querySelectorAll("p")).toHaveLength(2);
    expect(container.querySelector("svg")).toBeNull();
  });
});
