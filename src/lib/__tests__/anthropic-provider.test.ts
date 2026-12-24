// @vitest-environment node
// The Anthropic SDK refuses to construct in a browser-like environment, which
// is right: the key must only ever exist on the server.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Check from "@/features/ai-health/check";
import type * as Parser from "@/features/tasks/parser";

const ORIGINAL_ENV = process.env;

vi.mock("@/lib/logger", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

interface Sent {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}

let sent: Sent[] = [];

/** The real SDK runs; only the network is replaced. */
function stubNetwork(body: unknown, status = 200): void {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      sent.push({
        url: input instanceof Request ? input.url : input.toString(),
        headers: new Headers(init?.headers),
        body: JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<
          string,
          unknown
        >,
      });
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json", "x-should-retry": "false" },
        }),
      );
    }),
  );
}

function message(text: string, stopReason = "end_turn"): unknown {
  return {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-haiku-5-5",
    content: [
      { type: "thinking", thinking: "", signature: "s" },
      { type: "text", text },
    ],
    stop_reason: stopReason,
    usage: { input_tokens: 1, output_tokens: 1 },
  };
}

function apiError(type: string): unknown {
  return { type: "error", error: { type, message: type } };
}

const TASKS = JSON.stringify({
  tasks: [
    { title: "Deploy WakaTours", priority: "high", tags: [], status: "todo", confidence: 0.9 },
  ],
});

async function loadParser(): Promise<typeof Parser> {
  return import("@/features/tasks/parser");
}

async function loadCheck(): Promise<typeof Check> {
  return import("@/features/ai-health/check");
}

beforeEach(() => {
  vi.resetModules();
  sent = [];
  process.env = { ...ORIGINAL_ENV, ANTHROPIC_API_KEY: "test-anthropic-key\n" };
});

afterEach(() => {
  vi.unstubAllGlobals();
  process.env = ORIGINAL_ENV;
});

describe("task parsing with ANTHROPIC_API_KEY set", () => {
  it("calls Anthropic rather than the other configured provider", async () => {
    stubNetwork(message(TASKS));
    const { parseMultipleTasksFromText } = await loadParser();
    const result = await parseMultipleTasksFromText("wakatours prod deployment");

    expect(result.ok && result.value[0]?.title).toBe("Deploy WakaTours");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
    // Trimmed: a pasted trailing newline would otherwise be a rejected key.
    expect(sent[0]?.headers.get("authorization")).toBe("Bearer test-anthropic-key");
  });

  it("sends a request current Claude models accept", async () => {
    stubNetwork(message(TASKS));
    const { parseMultipleTasksFromText } = await loadParser();
    await parseMultipleTasksFromText("wakatours prod deployment");

    const body = sent[0]?.body;
    expect(body).not.toHaveProperty("temperature");
    expect(body?.model).toBe("claude-haiku-5-5");
    expect(body?.system).toContain("task parser");
    expect(body?.messages).toEqual([{ role: "user", content: "wakatours prod deployment" }]);
    // Thinking is billed against max_tokens, so the caller's 2000 is not enough.
    expect(body?.max_tokens).toBeGreaterThanOrEqual(16_000);
    // Haiku rejects the field outright.
    expect(body).not.toHaveProperty("fallbacks");
  });

  it("honours ANTHROPIC_MODEL, and asks for refusal fallbacks where supported", async () => {
    process.env.ANTHROPIC_MODEL = "claude-sonnet-5-6";
    stubNetwork(message(TASKS));
    const { parseMultipleTasksFromText } = await loadParser();
    await parseMultipleTasksFromText("x");
    expect(sent[0]?.body.model).toBe("claude-sonnet-5-6");
    expect(sent[0]?.body.fallbacks).toBe("default");
  });

  it.each([
    [401, "authentication_error", "AI_UNAVAILABLE"],
    [402, "billing_error", "AI_UNAVAILABLE"],
    [404, "not_found_error", "AI_UNAVAILABLE"],
    [429, "rate_limit_error", "RATE_LIMIT"],
  ])("reports HTTP %i as a service fault, not bad input", async (status, type, code) => {
    stubNetwork(apiError(type), status);
    const { parseMultipleTasksFromText } = await loadParser();
    const result = await parseMultipleTasksFromText("x");
    expect(!result.ok && result.error.code).toBe(code);
  });

  it("does not mistake the partial text of a refusal for an answer", async () => {
    stubNetwork(message(TASKS, "refusal"));
    const { parseMultipleTasksFromText } = await loadParser();
    const result = await parseMultipleTasksFromText("x");
    expect(!result.ok && result.error.code).toBe("AI_ERROR");
  });
});

describe("health check with ANTHROPIC_API_KEY set", () => {
  it("probes Claude and reports it healthy", async () => {
    stubNetwork(message('{"ok":true}'));
    const { runHealthCheck } = await loadCheck();
    const report = await runHealthCheck();
    expect(report.healthy).toBe(true);
    expect(report.models).toMatchObject([{ model: "claude-haiku-5-5", verdict: "ok" }]);
    expect(sent).toHaveLength(1);
  });

  it("reports an empty answer as degraded", async () => {
    stubNetwork(message(""));
    const { runHealthCheck } = await loadCheck();
    expect(await runHealthCheck()).toMatchObject({
      healthy: true,
      models: [{ verdict: "degraded" }],
    });
  });

  it.each([
    [401, false, false, "dead"],
    [404, true, false, "dead"],
    [429, true, true, "degraded"],
  ])("tells a dead key from a dead model on HTTP %i", async (status, alive, healthy, verdict) => {
    stubNetwork(apiError("error"), status);
    const { runHealthCheck } = await loadCheck();
    const report = await runHealthCheck();
    expect(report).toMatchObject({ healthy, key: { alive }, models: [{ verdict }] });
  });
});

describe("environment", () => {
  function dropOtherKeys(): void {
    delete process.env.AI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
  }

  it("needs no other provider's key", async () => {
    dropOtherKeys();
    await expect(import("../env")).resolves.toBeDefined();
  });

  it("treats a blank key as unset and still demands a provider", async () => {
    dropOtherKeys();
    process.env.ANTHROPIC_API_KEY = "  ";
    await expect(import("../env")).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });

  it("rejects the example value", async () => {
    process.env.ANTHROPIC_API_KEY = "your-anthropic-api-key";
    await expect(import("../env")).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });
});
