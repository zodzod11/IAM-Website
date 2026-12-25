"use client";

import { Icon } from "@/components/ui/Icon";
import { track } from "@/lib/analytics";
import { useRef, useState } from "react";

type FormState = "idle" | "submitting" | "success" | "error";

type FormData = {
  name: string;
  organization: string;
  email: string;
  phone: string;
  projectType: string;
  eventDate: string;
  attendees: string;
  details: string;
  honeypot: string; // Hidden anti-spam field
};

const INITIAL_DATA: FormData = {
  name: "",
  organization: "",
  email: "",
  phone: "",
  projectType: "",
  eventDate: "",
  attendees: "",
  details: "",
  honeypot: "",
};

const PROJECT_TYPES = [
  { value: "", label: "Select a project type…" },
  { value: "event", label: "Event Production" },
  { value: "system", label: "AV System" },
  { value: "training", label: "Church AV & Ministry Support" },
  { value: "staffing", label: "Managed AV Support" },
  { value: "photo", label: "Photography / Video" },
  { value: "consultation", label: "Consultation" },
  { value: "other", label: "Other" },
] as const;

type FieldProps = {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
};

function Field({ label, required, error, children }: FieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-text-primary mb-1.5">
        {label}
        {required && <span className="text-accent-ink"> *</span>}
      </label>
      {children}
      {error && (
        <p className="mt-1 text-xs text-accent-ink">{error}</p>
      )}
    </div>
  );
}

const DETAILS_MAILTO_MAX = 1200;

/** Prefilled fallback so a failed submission never loses the inquiry. */
function buildMailto(d: FormData, reference: string): string {
  const label = PROJECT_TYPES.find((o) => o.value === d.projectType)?.label ?? "";
  const details =
    d.details.length > DETAILS_MAILTO_MAX
      ? `${d.details.slice(0, DETAILS_MAILTO_MAX)}\n\n[Message truncated — please paste the remainder here.]`
      : d.details;

  const subject = `Inquiry: ${label || "Project"}${d.name ? ` — ${d.name}` : ""}`;
  const body = [
    `Name: ${d.name}`,
    `Organization: ${d.organization}`,
    `Email: ${d.email}`,
    `Phone: ${d.phone}`,
    `Project type: ${label}`,
    `Event date: ${d.eventDate}`,
    `Attendance: ${d.attendees}`,
    "",
    details,
    "",
    reference ? `Reference: ${reference}` : "",
  ]
    .filter((line) => line !== "")
    .join("\r\n");

  return `mailto:hello@impactaudiomedia.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const INPUT_CLASS =
  "w-full px-4 py-3 rounded bg-base border border-border-dark text-white text-sm placeholder-zinc-400 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 transition-all";

/**
 * Client-side contact form with controlled inputs, inline validation,
 * honeypot spam protection, and async submission to /api/contact.
 */
export function ContactForm() {
  const [data, setData] = useState<FormData>(INITIAL_DATA);
  const [state, setState] = useState<FormState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [errorRef, setErrorRef] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const formStartRef = useRef(false);
  const submittingRef = useRef(false);

  /**
   * Fires once per form instance on the first field interaction. Only the
   * field *name* is reported — never its value.
   */
  function handleFormStart(e: React.FocusEvent<HTMLFormElement>) {
    if (formStartRef.current) return;
    const el = e.target as HTMLElement | null;
    const field = el?.getAttribute("name") || el?.id || "unknown";
    if (field === "honeypot") return;
    formStartRef.current = true;
    track("contact_form_start", {
      form_id: "contact_main",
      entry_field: field,
      page_slug: "contact",
    });
  }

  function updateField(field: keyof FormData, value: string) {
    setData((prev) => ({ ...prev, [field]: value }));
    // Clear field error on change
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validate(): boolean {
    const errors: Partial<Record<keyof FormData, string>> = {};

    if (!data.name.trim()) errors.name = "Name is required";
    if (!data.email.trim() || !data.email.includes("@")) errors.email = "Valid email is required";
    if (!data.projectType) errors.projectType = "Select a project type";
    if (data.details.trim().length < 10) errors.details = "Please include at least a brief description";

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      track("form_validation_error", {
        form_id: "contact_main",
        invalid_fields: Object.keys(errors).join(","),
        page_slug: "contact",
      });
    }
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Ref, not state: a state check is not synchronous, so two clicks
    // dispatched in the same task could both pass it and both become leads.
    if (submittingRef.current) return;
    if (state === "submitting") return;

    setErrorMessage("");
    setErrorRef("");

    if (!validate()) return;

    submittingRef.current = true;
    setState("submitting");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      // A platform error can return HTML; never let that throw us into a silent state.
      const json = (await res.json().catch(() => null)) as
        | { ok?: boolean; code?: string; error?: string; ref?: string; fields?: Partial<Record<keyof FormData, string>> }
        | null;

      if (!json?.ok) {
        setState("error");
        setErrorRef(json?.ref ?? "");
        if (json?.fields) setFieldErrors(json.fields);
        setErrorMessage(
          json?.error ??
            (res.status === 429
              ? "Too many submissions. Please wait a moment and try again."
              : "We could not send your inquiry. Please use the email button below."),
        );
        // A closed pipeline, not a lead. Never counted as a conversion.
        track("inquiry_failed", {
          form_id: "contact_main",
          failure_code: json?.code ?? "unhandled",
          http_status: res.status,
          page_slug: "contact",
        });
        submittingRef.current = false;
        return;
      }

      // `accepted` is the honeypot path: the visitor sees the normal
      // success state, but a bot must never become a lead in the data.
      if (json.code !== "delivered") {
        track("inquiry_suppressed", {
          form_id: "contact_main",
          suppression_reason: "honeypot",
          page_slug: "contact",
        });
        setState("success");
        setData(INITIAL_DATA);
        submittingRef.current = false;
        return;
      }

      // The only lead conversion in the site. The provider accepted the
      // message; independent delivery confirmation still comes from the
      // inbox, not from this event.
      track("generate_lead", {
        form_id: "contact_main",
        project_type: data.projectType,
        inquiry_ref: json.ref ?? "",
        page_slug: "contact",
      });
      setState("success");
      setData(INITIAL_DATA);
      submittingRef.current = false;
    } catch {
      setState("error");
      setErrorMessage(
        "Could not reach the server. Use the email button below — your message is preserved.",
      );
      track("inquiry_failed", {
        form_id: "contact_main",
        failure_code: "network",
        http_status: 0,
        page_slug: "contact",
      });
      submittingRef.current = false;
    }
  }

  if (state === "success") {
    return (
      <div className="surface-card rounded-lg p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/20 text-accent-ink"><Icon name="check" className="h-7 w-7" /></div>
        <h2 className="text-2xl font-bold text-text-primary">Thanks for reaching out!</h2>
        <p className="mt-4 text-lg text-text-muted">
          Your inquiry has been sent to our team. We usually reply within two
          business days.
        </p>
        <p className="mt-4 text-text-muted">
          In the meantime, feel free to email us directly at{" "}
          <a href="mailto:hello@impactaudiomedia.com" className="text-accent-ink underline">
            hello@impactaudiomedia.com
          </a>
        </p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="mt-8 inline-flex items-center px-6 py-3 text-sm font-medium rounded bg-base text-white hover:bg-base-alt transition-all"
        >
          Submit another inquiry
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={handleSubmit}
      onFocusCapture={handleFormStart}
      noValidate
    >
      {/* ── Honeypot — hidden from real users, visible to bots ── */}
      <div className="absolute left-[-9999px]" aria-hidden="true">
        <label htmlFor="honeypot">Do not fill this field</label>
        <input
          id="honeypot"
          name="honeypot"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={data.honeypot}
          onChange={(e) => updateField("honeypot", e.target.value)}
        />
      </div>

      {/* Row: Name + Organization */}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name" required error={fieldErrors.name}>
          <input
            type="text"
            id="field-name"
            name="name"
            required
            placeholder="Your name"
            value={data.name}
            onChange={(e) => updateField("name", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Organization">
          <input
            type="text"
            id="field-organization"
            name="organization"
            placeholder="Church, nonprofit, business, etc."
            value={data.organization}
            onChange={(e) => updateField("organization", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
      </div>

      {/* Row: Email + Phone */}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Email" required error={fieldErrors.email}>
          <input
            type="email"
            id="field-email"
            name="email"
            required
            placeholder="you@organization.org"
            value={data.email}
            onChange={(e) => updateField("email", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Phone">
          <input
            type="tel"
            id="field-phone"
            name="phone"
            placeholder="(555) 123-4567"
            value={data.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
      </div>

      {/* Project Type */}
      <Field label="Type of Project" required error={fieldErrors.projectType}>
        <select
          id="field-project-type"
          name="projectType"
          required
          value={data.projectType}
          onChange={(e) => updateField("projectType", e.target.value)}
          className={INPUT_CLASS}
        >
          {PROJECT_TYPES.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </Field>

      {/* Date + Attendance */}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Project / Event Date">
          <input
            type="date"
            id="field-event-date"
            name="eventDate"
            value={data.eventDate}
            onChange={(e) => updateField("eventDate", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Expected Attendance">
          <input
            type="number"
            id="field-attendees"
            name="attendees"
            placeholder="Approximate guest count"
            value={data.attendees}
            onChange={(e) => updateField("attendees", e.target.value)}
            className={INPUT_CLASS}
          />
        </Field>
      </div>

      {/* Details */}
      <Field label="Tell Us About Your Project" required error={fieldErrors.details}>
        <textarea
          id="field-details"
          name="details"
          required
          rows={5}
          placeholder="Describe your event, AV needs, or training goals. Include venue info, equipment you already have, and any specific requirements."
          value={data.details}
          onChange={(e) => updateField("details", e.target.value)}
          className={`${INPUT_CLASS} resize-y`}
        />
      </Field>

      {/* Error banner — always offers a way to send the same inquiry by email */}
      {state === "error" && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-lg bg-accent/15 border border-accent/40 px-4 py-4 text-sm text-accent-ink"
        >
          <p>{errorMessage}</p>
          {/* A button, not an <a>: the mailto carries the whole inquiry, and
              GA4's automatic outbound-click measurement reads anchor hrefs.
              Building the URL on click keeps form contents out of analytics. */}
          <button
            type="button"
            data-cta="contact_error_mailto_fallback"
            data-surface="error_banner"
            data-destination="mailto"
            onClick={() => {
              window.location.href = buildMailto(data, errorRef);
            }}
            className="mt-3 inline-flex items-center rounded bg-base px-4 py-2 text-sm font-medium text-white hover:bg-base-alt transition-all"
          >
            Email this inquiry instead
          </button>
          <p className="mt-2 text-xs text-accent-ink">
            Opens your mail app with this message filled in.
            {errorRef ? ` Reference: ${errorRef}.` : ""}
          </p>
        </div>
      )}

      {/* Privacy note */}
      <p className="text-xs text-text-muted">
        By submitting this form, you agree that IAM may contact you regarding your inquiry.
        Your information will not be shared with third parties. See our{" "}
        <a href="/privacy" className="text-accent-ink underline">Privacy Policy</a>.
      </p>

      {/* Submit */}
      <button
        type="submit"
        disabled={state === "submitting"}
        className="w-full py-4 text-[1rem] font-medium rounded bg-base text-white hover:bg-base-alt disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
      >
        {state === "submitting" ? "Sending…" : "Send Inquiry"}
      </button>
    </form>
  );
}
