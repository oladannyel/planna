import Anthropic from "@anthropic-ai/sdk";

import { env } from "@/lib/env";

/**
 * Thinking tokens count against `max_tokens`, and current Claude models think
 * before answering. The budgets callers pass were sized for the visible answer
 * alone, so they are raised to this floor rather than risk a truncated reply.
 */
const MIN_MAX_TOKENS = 16_000;

/** Someone is watching a spinner, so give up well before the SDK's 10 minutes. */
const TIMEOUT_MS = 60_000;

/** Models that accept server-side refusal fallbacks. Others reject the field. */
const SUPPORTS_FALLBACKS = /^claude-(fable-5|opus-5|sonnet-5-[56])/;

let client: Anthropic | null = null;

function getAnthropicClient(): Anthropic {
  client ??= new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    timeout: TIMEOUT_MS,
    maxRetries: 1,
  });
  return client;
}

/** Is Claude the configured provider? Setting its key is the whole switch. */
export function usesAnthropic(): boolean {
  return Boolean(env.ANTHROPIC_API_KEY);
}

export interface AnthropicRequest {
  system?: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  maxTokens?: number;
}

export interface AnthropicAnswer {
  /** The visible text, or "" when Claude declined to answer. */
  content: string;
  /** The model that actually answered. */
  model: string;
  stopReason: string | null;
}

/**
 * One message to Claude through Anthropic's own API.
 *
 * No `temperature`: current Claude models reject it. Effort is the equivalent
 * control, and `low` suits short extraction and short prose.
 *
 * SDK errors carry an HTTP `status` and propagate untouched, so
 * `classifyProviderError` reads them exactly as it does any other provider's.
 */
export async function askClaude(request: AnthropicRequest): Promise<AnthropicAnswer> {
  const model = env.ANTHROPIC_MODEL;
  const response = await getAnthropicClient().beta.messages.create({
    model,
    max_tokens: Math.max(request.maxTokens ?? 0, MIN_MAX_TOKENS),
    output_config: { effort: "low" },
    ...(request.system ? { system: request.system } : {}),
    messages: request.messages,
    ...(SUPPORTS_FALLBACKS.test(model)
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  });

  // A refusal can arrive with partial text, which must not pass for an answer.
  const content =
    response.stop_reason === "refusal"
      ? ""
      : response.content.map((block) => (block.type === "text" ? block.text : "")).join("");

  return { content, model: response.model, stopReason: response.stop_reason };
}
