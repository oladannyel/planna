import { z } from "zod";

const envSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

    // Any OpenAI-compatible chat-completions endpoint. plAnna makes no call that
    // is specific to one vendor: no JSON mode, no tool calling, no structured
    // outputs — the task parser asks for JSON in the prompt and tolerates a
    // model that wraps it in a code fence or omits null keys. OpenRouter is the
    // default because its free tier makes the project free to run, not because
    // anything depends on it.
    // Required unless ANTHROPIC_API_KEY is set — see the refinement below.
    AI_API_KEY: z.string().default(""),
    AI_BASE_URL: z.string().url().default("https://openrouter.ai/api/v1"),
    AI_MODEL: z.string().default("openrouter/free"),
    AI_REPORT_MODEL: z.string().default("openrouter/free"),

    // Comma-separated models to try when the configured one fails in a way
    // another model could fix — retired (404), capped (429), or unwell (5xx).
    // Empty by default: failover is opt-in, because a silent switch to a model
    // you did not choose should be something you asked for.
    AI_MODEL_FALLBACKS: z.string().default(""),

    // Claude, through Anthropic's own API. Setting the key is the whole switch:
    // it takes precedence over every AI_* variable above, whose model names
    // belong to a different provider. Trimmed, because a key pasted into a
    // dashboard with a trailing newline is rejected as an invalid key.
    ANTHROPIC_API_KEY: z.string().trim().optional(),
    ANTHROPIC_MODEL: z.string().trim().min(1).default("claude-haiku-5-5"),

    NEXT_PUBLIC_APP_URL: z.string().url(),

    // Shared secret for the scheduled health check. Optional in the schema and
    // required by the route: a contributor running `pnpm dev` has no cron to
    // authenticate, so demanding it here would fail the whole app at startup
    // over a job that is not running. `/api/cron/ai-health` refuses to serve
    // without it instead, which puts the failure where the risk is.
    CRON_SECRET: z.string().min(16).optional(),

    // ─── Outbound mail ────────────────────────────────────────────────────────
    // Optional on purpose. A self-hosted clone must boot without an email
    // account, so a missing key degrades to a transport that logs the mail it
    // would have sent and leaves the outbox row to retry (D5). Required only
    // for mail to actually leave the machine.
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(3).default("plAnna <onboarding@resend.dev>"),

    // ─── Email task intake ────────────────────────────────────────────────────
    // 32 random bytes, base64, sealing the Gmail refresh token at rest. Absent
    // means the connect flow refuses to start rather than storing a mailbox
    // credential in the clear.
    EMAIL_TOKEN_KEY: z.string().min(1).optional(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  })
  .refine((value) => value.ANTHROPIC_API_KEY || value.AI_API_KEY, {
    path: ["AI_API_KEY"],
    message: "Set ANTHROPIC_API_KEY, or AI_API_KEY for an OpenAI-compatible provider",
  });

/**
 * The AI settings were once named `OPENROUTER_*`. Those names still work, so
 * nobody's existing deployment breaks on upgrade, but the neutral names are
 * the documented ones — the old prefix claimed a vendor lock-in that the code
 * does not actually have.
 */
function withLegacyAliases(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const aliases: Record<string, string> = {
    AI_API_KEY: "OPENROUTER_API_KEY",
    AI_BASE_URL: "OPENROUTER_BASE_URL",
    AI_MODEL: "OPENROUTER_FREE_MODEL",
    AI_REPORT_MODEL: "OPENROUTER_REPORT_MODEL",
  };

  const resolved: NodeJS.ProcessEnv = { ...source };
  for (const [preferred, legacy] of Object.entries(aliases)) {
    const legacyValue = source[legacy];
    if (!resolved[preferred] && legacyValue) resolved[preferred] = legacyValue;
  }
  return resolved;
}

/**
 * The literal values shipped in `.env.local.example`.
 *
 * `cp .env.local.example .env.local` and nothing else leaves these in place,
 * and every one of them is *shape*-valid — `https://your-project.supabase.co`
 * is a perfectly good URL — so Zod accepts them, the server boots, and the
 * login page renders looking entirely functional. The failure only surfaces
 * when the user clicks "Send magic link" and the browser reports
 * `Failed to fetch`, which says nothing about the cause.
 *
 * A clean-clone run of the README ended exactly there. Checking for the
 * placeholders turns a confusing dead end near the finish into a precise
 * message at startup, which is what the README has always claimed happens.
 */
const PLACEHOLDERS: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "https://your-project.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "your-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "your-service-role-key",
  AI_API_KEY: "your-api-key",
  ANTHROPIC_API_KEY: "your-anthropic-api-key",
  CRON_SECRET: "your-cron-secret",
};

function rejectPlaceholders(source: NodeJS.ProcessEnv): void {
  const unfilled = Object.entries(PLACEHOLDERS)
    .filter(([name, placeholder]) => source[name] === placeholder)
    // The example AI_API_KEY is harmless when Claude is the provider.
    .filter(([name]) => name !== "AI_API_KEY" || !source.ANTHROPIC_API_KEY?.trim())
    .map(([name]) => name);

  if (unfilled.length === 0) return;

  throw new Error(
    [
      "Your .env.local still has the example values for:",
      ...unfilled.map((name) => `  - ${name}`),
      "",
      "Fill them in before starting the app. The fastest way to get real",
      "values is the local stack, which needs no Supabase account:",
      "",
      "  supabase start          # prints the URL and keys to use",
      "  supabase db reset       # applies migrations and seeds a demo workspace",
      "",
      "See the Quick start in README.md.",
    ].join("\n"),
  );
}

function readEnv(source: NodeJS.ProcessEnv) {
  const resolved = withLegacyAliases(source);
  rejectPlaceholders(resolved);
  return envSchema.parse(resolved);
}

export const env = readEnv(process.env);
export type Env = z.infer<typeof envSchema>;
