import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Task } from "@/features/tasks/types";

import { PeriodNumbers } from "../PeriodNumbers";
import { PeriodProgress } from "../PeriodProgress";
import { PeriodSwitch } from "../PeriodSwitch";
import { buildReportPrompt, periodFacts, periodFilter, tasksInPeriod } from "../facts";

const period = {
  start: new Date("2026-06-15T00:00:00.000Z"),
  end: new Date("2026-06-21T23:59:59.999Z"),
};
const now = new Date("2026-06-18T12:00:00.000Z");

function task(overrides: Partial<Task>): Task {
  return {
    id: "t",
    workspaceId: "w",
    title: "Task",
    description: null,
    status: "todo",
    priority: "medium",
    tags: [],
    dueDate: null,
    dueAt: null,
    estimatedMinutes: null,
    source: "manual",
    requestedBy: null,
    carriedOver: false,
    carryCount: 0,
    statusHistory: [],
    completedAt: null,
    createdAt: "2026-06-16T09:00:00.000Z",
    updatedAt: "2026-06-16T09:00:00.000Z",
    ...overrides,
  };
}

const tasks = [
  task({ title: "Overdue one", tags: ["sparkpay"], dueDate: "2026-06-17" }),
  task({ title: "Moving", status: "in_progress", tags: ["sparkpay"], dueDate: "2026-06-20" }),
  task({ title: "Not begun" }),
  task({ title: "Called off", status: "cancelled", tags: ["umrah"] }),
  task({
    title: "Made earlier, finished now",
    status: "done",
    tags: ["sparkpay"],
    createdAt: "2026-06-01T09:00:00.000Z",
    completedAt: "2026-06-16T09:00:00.000Z",
  }),
  task({
    title: "On time",
    status: "done",
    tags: ["kraken"],
    dueDate: "2026-06-17",
    completedAt: "2026-06-17T09:00:00.000Z",
  }),
  task({
    title: "Late",
    status: "done",
    dueDate: "2026-06-16",
    completedAt: "2026-06-18T09:00:00.000Z",
  }),
  task({ title: "Another week", createdAt: "2026-06-01T09:00:00.000Z" }),
];

describe("periodFacts", () => {
  it("counts work finished in the period even when it was created earlier", () => {
    expect(periodFacts(tasks, period, now)).toEqual({
      created: 6,
      finished: 3,
      open: 3,
      overdue: 1,
      areas: [
        { area: "sparkpay", done: 1, total: 3 },
        { area: "kraken", done: 1, total: 1 },
      ],
    });
    expect(tasksInPeriod(tasks, period).map((t) => t.title)).not.toContain("Another week");
  });

  it("asks the database for the same tasks", () => {
    expect(periodFilter(period)).toBe(
      "and(created_at.gte.2026-06-15T00:00:00.000Z,created_at.lte.2026-06-21T23:59:59.999Z),and(completed_at.gte.2026-06-15T00:00:00.000Z,completed_at.lte.2026-06-21T23:59:59.999Z)",
    );
  });
});

describe("buildReportPrompt", () => {
  it("gives each task's real state, unfinished work first", () => {
    const prompt = buildReportPrompt("week", "the week of Jun 15", tasks, period, now);
    expect(prompt).toContain("- open, overdue: Overdue one (sparkpay)");
    expect(prompt).toContain("- in progress: Moving (sparkpay)");
    expect(prompt).toContain("- open, not started: Not begun");
    expect(prompt).toContain("- cancelled: Called off (umrah)");
    expect(prompt).toContain("- finished: Made earlier, finished now (sparkpay)");
    expect(prompt).toContain("- finished on time: On time (kraken)");
    expect(prompt).toContain("- finished late: Late");
    expect(prompt.indexOf("Overdue one")).toBeLessThan(prompt.indexOf("Late"));
    expect(prompt).toContain("this week is not over");
    expect(prompt).not.toContain("Paragraph 1");
  });

  it("caps a long list and treats a past period as finished", () => {
    const many = Array.from({ length: 45 }, () => task({ title: "a\nb" }));
    const later = new Date("2026-07-01T00:00:00.000Z");
    const prompt = buildReportPrompt("week", "that week", many, period, later);
    expect(prompt).toContain("- and 5 more not listed");
    expect(prompt).toContain("open, not started: a b");
    expect(prompt).toContain("no areas tagged");
    expect(prompt).not.toContain("is not over");
  });
});

describe("report panels", () => {
  it("shows the figures, completion and progress by area", () => {
    const facts = periodFacts(tasks, period, now);
    render(
      <>
        <PeriodNumbers facts={facts} />
        <PeriodProgress facts={facts} />
      </>,
    );
    expect(screen.getByText("Overdue").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("3 of 6")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("1 of 3 done")).toBeInTheDocument();
  });

  it("copes with nothing finished, nothing late and no areas", () => {
    const facts = { created: 0, finished: 0, open: 0, overdue: 0, areas: [] };
    render(
      <>
        <PeriodNumbers facts={facts} />
        <PeriodProgress facts={facts} />
      </>,
    );
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.queryByText("Progress by area")).not.toBeInTheDocument();
  });

  it("marks the chosen period", () => {
    render(<PeriodSwitch current="month" />);
    expect(screen.getByRole("link", { name: "This month" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "This week" })).not.toHaveAttribute("aria-current");
  });
});
