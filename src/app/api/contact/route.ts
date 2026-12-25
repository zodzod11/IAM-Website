import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 15;

const MAIL_TO = "hello@impactaudiomedia.com";
const DIRECT = `Please email us directly at ${MAIL_TO}.`;
const MAX_BODY_BYTES = 20_000;
const RL_WINDOW_S = 600;
const RL_MAX = 5;
const PROVIDER_TIMEOUT_MS = 5_000;
const MAX_ATTEMPTS = 2;

const ALLOWED_PROJECT_TYPES = new Set([
  "event", "system", "training", "staffing", "photo", "consultation", "other",
]);

const EMAIL_RE = /^[A-Za-z0-9._%+'\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

type ContactPayload = {
  name: string;
  organization?: string;
  email: string;
  phone?: string;
  projectType: string;
  eventDate?: string;
  attendees?: string;
  details: string;
  honeypot?: string;
};

type ErrorCode =
  | "invalid_payload"
  | "unsupported_media_type"
  | "forbidden_origin"
  | "too_large"
  | "rate_limited"
  | "misconfigured"
  | "provider_rejected"
  | "provider_unavailable";

/* ─────────────────────────────────────────────────────────────
 * Structured, redacted logging.
 * PII (name, email local part, phone, message) never reaches stdout.
 * ───────────────────────────────────────────────────────────── */
function logEvent(fields: Record<string, unknown>): void {
  console.log(JSON.stringify({ ts: new Date().toISOString(), svc: "iam.contact", ...fields }));
}

function domainOf(email: string): string {
  const at = email.lastIndexOf("@");
  return at === -1 ? "invalid" : email.slice(at + 1).toLowerCase();
}

/* ─────────────────────────────────────────────────────────────
 * Abuse protection.
 *
 * Cross-instance limiting needs a counter every lambda can read. If a
 * KV/Redis REST endpoint is configured (free tier is ample) we use it;
 * otherwise we fall back to a per-instance window and say so loudly in
 * the logs. The fallback is deliberately fail-open: a limiter outage
 * must never close the lead pipeline.
 * ───────────────────────────────────────────────────────────── */
const localBuckets = new Map<string, number[]>();

function localLimit(key: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const cutoff = now - RL_WINDOW_S * 1000;
  const hits = (localBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= RL_MAX) {
    localBuckets.set(key, hits);
    return { allowed: false, retryAfter: Math.ceil((hits[0] + RL_WINDOW_S * 1000 - now) / 1000) };
  }
  hits.push(now);
  localBuckets.set(key, hits);
  if (localBuckets.size > 2000) {
    for (const [k, v] of localBuckets) if (v[v.length - 1] < cutoff) localBuckets.delete(k);
  }
  return { allowed: true, retryAfter: 0 };
}

async function sharedLimit(
  key: string,
  ref: string,
): Promise<{ allowed: boolean; retryAfter: number }> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    logEvent({ evt: "contact.ratelimit", ref, degraded: "no_shared_store" });
    return localLimit(key);
  }
  try {
    const k = `rl:contact:${key}`;
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", k],
        ["EXPIRE", k, String(RL_WINDOW_S), "NX"],
        ["TTL", k],
      ]),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`kv_${res.status}`);
    const out = (await res.json()) as { result: number }[];
    const count = Number(out[0]?.result ?? 0);
    const ttl = Math.max(Number(out[2]?.result ?? RL_WINDOW_S) || RL_WINDOW_S, 1);
    return { allowed: count <= RL_MAX, retryAfter: count <= RL_MAX ? 0 : ttl };
  } catch (err) {
    logEvent({
      evt: "contact.ratelimit",
      ref,
      degraded: "store_error",
      error: err instanceof Error ? err.name : "unknown",
    });
    return { allowed: true, retryAfter: 0 };
  }
}

/* ─────────────────────────────────────────────────────────────
 * Input handling
 * ───────────────────────────────────────────────────────────── */
function oneLine(v: unknown, max = 200): string | undefined {
  if (typeof v !== "string") return undefined;
  return v
    .replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function validate(body: Record<string, unknown>): { ok: true } | { ok: false; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  if (typeof body.name !== "string" || body.name.trim().length === 0) {
    fields.name = "Enter your name";
  }
  if (typeof body.email !== "string" || !EMAIL_RE.test(body.email.trim())) {
    fields.email = "Enter a valid email address";
  }
  if (typeof body.projectType !== "string" || body.projectType.length === 0) {
    fields.projectType = "Choose a project type";
  }
  if (typeof body.details !== "string" || body.details.trim().length < 10) {
    fields.details = "Tell us a little more (at least 10 characters)";
  }
  if (
    body.attendees !== undefined &&
    body.attendees !== "" &&
    !/^\d{1,7}$/.test(String(body.attendees))
  ) {
    fields.attendees = "Enter a number";
  }
  if (body.eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(String(body.eventDate))) {
    fields.eventDate = "Use the date picker";
  }
  return Object.keys(fields).length === 0 ? { ok: true } : { ok: false, fields };
}

function renderEmailBody(data: ContactPayload, ref: string): string {
  return [
    `Reference: ${ref}`,
    `Reply to this email to respond to the customer directly.`,
    `---`,
    `Name: ${data.name}`,
    `Organization: ${data.organization || "—"}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone || "—"}`,
    `Project Type: ${data.projectType}`,
    `Event Date: ${data.eventDate || "—"}`,
    `Attendance: ${data.attendees || "—"}`,
    `---`,
    data.details,
  ].join("\n");
}

/* ─────────────────────────────────────────────────────────────
 * Provider
 * ───────────────────────────────────────────────────────────── */
type SendResult =
  | { ok: true; providerId?: string }
  | { ok: false; kind: "rejected" | "rate_limited" | "unavailable" | "timeout"; status?: number; retryAfter?: number; providerName?: string };

async function sendViaResend(
  args: { apiKey: string; from: string; to: string; ref: string; data: ContactPayload },
  attempt = 1,
): Promise<SendResult> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${args.apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      cache: "no-store",
      body: JSON.stringify({
        from: args.from,
        to: [args.to],
        reply_to: [args.data.email],
        subject: `[${args.ref}] New inquiry: ${args.data.projectType} — ${args.data.name}`,
        text: renderEmailBody(args.data, args.ref),
        headers: { "X-IAM-Ref": args.ref },
      }),
    });

    if (res.ok) {
      const payload = (await res.json().catch(() => null)) as { id?: string } | null;
      return { ok: true, providerId: payload?.id };
    }

    // Resend's `message` can echo addresses — never log it, only the machine name.
    const body = (await res.json().catch(() => null)) as { name?: string } | null;
    const retryAfterHdr = Number(res.headers.get("retry-after") ?? 0);
    const retryable = res.status === 429 || res.status >= 500;

    if (retryable && attempt < MAX_ATTEMPTS) {
      const backoff = res.status === 429 && retryAfterHdr
        ? retryAfterHdr * 1000
        : 250 * 4 ** (attempt - 1);
      await new Promise((r) => setTimeout(r, backoff + Math.random() * 100));
      return sendViaResend(args, attempt + 1);
    }

    if (res.status === 429) {
      return { ok: false, kind: "rate_limited", status: 429, retryAfter: retryAfterHdr || 60, providerName: body?.name };
    }
    if (res.status >= 500) {
      return { ok: false, kind: "unavailable", status: res.status, providerName: body?.name };
    }
    return { ok: false, kind: "rejected", status: res.status, providerName: body?.name };
  } catch (err) {
    const name = err instanceof Error ? err.name : "unknown";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    if (!timedOut && attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, 250 * 4 ** (attempt - 1)));
      return sendViaResend(args, attempt + 1);
    }
    return { ok: false, kind: timedOut ? "timeout" : "unavailable" };
  }
}

/* ─────────────────────────────────────────────────────────────
 * Route
 * ───────────────────────────────────────────────────────────── */
function fail(
  status: number,
  code: ErrorCode,
  error: string,
  ref: string,
  extra?: { retryAfter?: number; fields?: Record<string, string> },
) {
  return NextResponse.json(
    {
      ok: false,
      code,
      error,
      ref,
      ...(extra?.retryAfter ? { retryAfter: extra.retryAfter } : {}),
      ...(extra?.fields ? { fields: extra.fields } : {}),
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(extra?.retryAfter ? { "Retry-After": String(extra.retryAfter) } : {}),
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const ref = `inq_${randomUUID().replace(/-/g, "").slice(0, 10)}`;
  const startedAt = Date.now();

  try {
    /* 1. Origin — a browser on another site cannot drive this endpoint. */
    const origin = request.headers.get("origin");
    if (origin) {
      const allowed = new Set(
        [process.env.NEXT_PUBLIC_SITE_URL, "https://impactaudiomedia.com",
         "https://www.impactaudiomedia.com", "http://localhost:3000"]
          .filter(Boolean)
          .map((u) => {
            try { return new URL(u as string).origin; } catch { return null; }
          })
          .filter(Boolean) as string[],
      );
      if (!allowed.has(origin)) {
        logEvent({ evt: "contact.submission", ref, outcome: "forbidden_origin", origin });
        return fail(403, "forbidden_origin", "Request rejected.", ref);
      }
    }

    /* 2. Content type + declared size, before buffering anything. */
    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.startsWith("application/json")) {
      return fail(415, "unsupported_media_type", "Unsupported request format.", ref);
    }
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BODY_BYTES) {
      return fail(413, "too_large", `That message is too long. ${DIRECT}`, ref);
    }

    /* 3. Rate limit, before parsing or provider work. */
    const rawIp =
      request.headers.get("x-real-ip") ??
      request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ??
      "unknown";
    const ipKey = rawIp === "unknown" ? "unknown" : rawIp;
    const limit = await sharedLimit(ipKey, ref);
    if (!limit.allowed) {
      logEvent({ evt: "contact.submission", ref, outcome: "rate_limited", retryAfter: limit.retryAfter });
      return fail(
        429,
        "rate_limited",
        `Too many submissions from this location. Please try again in ${Math.ceil(limit.retryAfter / 60)} minutes, or email us directly at ${MAIL_TO}.`,
        ref,
        { retryAfter: limit.retryAfter },
      );
    }

    /* 4. Body */
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return fail(413, "too_large", `That message is too long. ${DIRECT}`, ref);
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return fail(400, "invalid_payload", "We could not read that request. Please try again.", ref);
    }

    for (const f of ["name", "organization", "email", "phone", "projectType", "eventDate", "attendees"] as const) {
      if (f in body) body[f] = oneLine(body[f]);
    }
    if (typeof body.details === "string") {
      body.details = body.details.replace(/\u0000/g, "").slice(0, 5000);
    }
    if (typeof body.projectType === "string" && !ALLOWED_PROJECT_TYPES.has(body.projectType)) {
      body.projectType = "other";
    }

    /* 5. Honeypot — opaque to bots, distinguishable in logs. */
    if (typeof body.honeypot === "string" && body.honeypot.length > 0) {
      logEvent({ evt: "contact.submission", ref, outcome: "spam" });
      return NextResponse.json(
        { ok: true, code: "accepted", ref },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }

    /* 6. Validation */
    const verdict = validate(body);
    if (verdict.ok === false) {
      logEvent({ evt: "contact.submission", ref, outcome: "invalid_payload", durationMs: Date.now() - startedAt });
      return fail(
        400,
        "invalid_payload",
        "Please check the highlighted fields — name, email, project type and details are required.",
        ref,
        { fields: verdict.fields },
      );
    }

    const data = body as unknown as ContactPayload;

    /* 7. Configuration — a missing key is an honest failure, never a fake success. */
    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.CONTACT_FROM_EMAIL;
    const toEmail = process.env.CONTACT_TO_EMAIL ?? MAIL_TO;

    if (!resendApiKey || !fromEmail) {
      logEvent({
        evt: "contact.submission",
        ref,
        outcome: "misconfigured",
        missing: !resendApiKey ? "RESEND_API_KEY" : "CONTACT_FROM_EMAIL",
        projectType: data.projectType,
        emailDomain: domainOf(data.email),
        detailsChars: data.details.length,
      });
      return fail(
        503,
        "misconfigured",
        `Our contact form is temporarily unavailable. ${DIRECT}`,
        ref,
      );
    }

    /* 8. Send */
    const result = await sendViaResend({ apiKey: resendApiKey, from: fromEmail, to: toEmail, ref, data });

    const base = {
      evt: "contact.submission",
      ref,
      projectType: data.projectType,
      emailDomain: domainOf(data.email),
      orgPresent: Boolean(data.organization),
      phoneProvided: Boolean(data.phone),
      detailsChars: data.details.length,
      durationMs: Date.now() - startedAt,
    } as const;

    if (result.ok === true) {
      logEvent({ ...base, outcome: "delivered", providerId: result.providerId });
      return NextResponse.json(
        { ok: true, code: "delivered", ref },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }

    logEvent({
      ...base,
      outcome: result.kind,
      providerStatus: result.status,
      providerName: result.providerName,
    });

    if (result.kind === "rejected") {
      return fail(502, "provider_rejected", `We could not deliver your message right now. ${DIRECT}`, ref);
    }
    if (result.kind === "rate_limited") {
      return fail(503, "provider_unavailable", `Our email service is busy right now. ${DIRECT}`, ref, {
        retryAfter: result.retryAfter ?? 60,
      });
    }
    if (result.kind === "timeout") {
      return fail(504, "provider_unavailable", `Sending took too long. ${DIRECT}`, ref);
    }
    return fail(502, "provider_unavailable", `Our email service is temporarily unavailable. ${DIRECT}`, ref);
  } catch (err) {
    logEvent({
      evt: "contact.submission",
      ref,
      outcome: "unhandled",
      error: err instanceof Error ? err.name : "unknown",
    });
    return fail(500, "provider_unavailable", `Something went wrong. ${DIRECT}`, ref);
  }
}
