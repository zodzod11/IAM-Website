import { NextRequest, NextResponse } from "next/server";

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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Single-line fields must not carry header-style line breaks. */
function oneLine(v: unknown, max = 200): string | undefined {
  if (typeof v !== "string") return undefined;
  return v.replace(/[\r\n]+/g, " ").trim().slice(0, max);
}

function validate(body: Record<string, unknown>): body is ContactPayload {
  if (typeof body.name !== "string" || body.name.trim().length === 0) return false;
  if (typeof body.email !== "string" || !EMAIL_RE.test(body.email.trim())) return false;
  if (typeof body.projectType !== "string" || body.projectType.length === 0)
    return false;
  if (typeof body.details !== "string" || body.details.trim().length < 10)
    return false;
  return true;
}

function isSpam(body: Record<string, unknown>): boolean {
  // Honeypot check — if the hidden field is filled, it's a bot
  if (typeof body.honeypot === "string" && body.honeypot.length > 0) {
    return true;
  }
  return false;
}

function formatSubmission(data: ContactPayload): string {
  return [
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

/**
 * POST /api/contact
 *
 * Accepts JSON contact form submissions with honeypot spam protection.
 * Validates, sends via Resend if configured, logs to console otherwise.
 */
export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();

    // Reject oversized payloads before parsing (spam / quota protection).
    if (raw.length > 20_000) {
      return NextResponse.json({ error: "Request too large." }, { status: 413 });
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "We could not read that request. Please try again." },
        { status: 400 },
      );
    }

    for (const field of ["name", "organization", "email", "phone", "projectType", "eventDate", "attendees"] as const) {
      if (field in body) body[field] = oneLine(body[field]);
    }
    if (typeof body.details === "string") body.details = body.details.slice(0, 5000);

    // ── Spam check (silently reject bots) ─────────
    if (isSpam(body)) {
      // Return success to bots so they don't learn they're blocked
      console.log("Spam submission blocked (honeypot triggered)");
      return NextResponse.json({ success: true });
    }

    if (!validate(body)) {
      return NextResponse.json(
        { error: "Please fill in all required fields (name, email, project type, and details)." },
        { status: 400 },
      );
    }

    const data = body as ContactPayload;

    // ── Log the submission ──────────────────────────
    console.log("=== Contact Form Submission ===");
    console.log(formatSubmission(data));
    console.log("================================");

    // ── Send via Resend (if configured) ─────────────
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            // Sender must be on a domain verified in Resend; CONTACT_FROM_EMAIL
            // lets that change without a code edit once the domain is verified.
            from: process.env.CONTACT_FROM_EMAIL ?? "IAM Website <onboarding@resend.dev>",
            to: [process.env.CONTACT_TO_EMAIL ?? "hello@impactaudiomedia.com"],
            subject: `New Inquiry: ${data.projectType} — ${data.name}`,
            text: formatSubmission(data),
          }),
        });

        if (!res.ok) {
          console.error("Resend API error:", await res.text());
        } else {
          console.log("Email sent via Resend");
        }
      } catch (err) {
        console.error("Failed to send via Resend:", err);
      }
    } else {
      console.log("RESEND_API_KEY not set — submission logged to console only.");
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Contact form error:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again or email us directly at hello@impactaudiomedia.com." },
      { status: 500 },
    );
  }
}
