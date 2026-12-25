/**
 * Independent verification of the next 16.4.0 -> 16.4.6 bump.
 *
 *   node verify.mjs            # everything
 *   node verify.mjs routes    # section filter
 *
 * Analytics gate: the app only measures on the two production hostnames, so
 * Chrome resolves www.impactaudiomedia.com to 127.0.0.1:3100 via
 * --host-resolver-rules. GA collection endpoints are blocked at the network
 * layer; every event is captured from window.dataLayer instead.
 */
import { launch, withPage, sleep, collectRequests } from "./cdp.mjs";
import { CONTRAST_SCRIPT } from "./contrast.mjs";

const BASE_HOST = "www.impactaudiomedia.com";
const ORIGIN = `http://${BASE_HOST}`;
const HOST_MAP = `MAP ${BASE_HOST} 127.0.0.1:3100`;
const GA_BLOCKED = ["*google-analytics.com*", "*analytics.google.com*"];

const PAGES = [
  "/",
  "/about",
  "/contact",
  "/privacy",
  "/services",
  "/services/church-av",
  "/services/events",
  "/services/systems",
  "/work",
];
const NON_PAGES = ["/robots.txt", "/sitemap.xml", "/_not-found"];
const SERVICE_PAGES = {
  "/services/church-av": "church_av",
  "/services/events": "events",
  "/services/systems": "systems",
};

// PII sentinels: every one of these must stay out of the analytics stream.
const PII = {
  name: "Marcus Delacroix",
  organization: "Beacon Hill Fellowship",
  email: "marcus.delacroix@beaconhillfellowship.org",
  phone: "6175550143",
  details: "We need audio and video coverage for our spring gala in Dorchester.",
};

const CAPTURE = String.raw`
window.__events = [];
window.__mailto = null;
window.__mailtoPatchError = null;
(() => {
  const arr = [];
  const orig = Array.prototype.push;
  arr.push = function (...args) {
    for (const a of args) {
      if (a && typeof a === "object" && a.length !== undefined) {
        try { window.__events.push(Array.from(a)); } catch (e) {}
      } else {
        try { window.__events.push(a); } catch (e) {}
      }
    }
    return orig.apply(this, args);
  };
  window.dataLayer = arr;
  try {
    const d = Object.getOwnPropertyDescriptor(Location.prototype, "href");
    Object.defineProperty(Location.prototype, "href", {
      configurable: true,
      enumerable: d.enumerable,
      get: d.get,
      set(v) { window.__mailto = String(v); },
    });
    window.__mailtoPatched = typeof Object.getOwnPropertyDescriptor(Location.prototype, "href").set === "function";
  } catch (e) {
    window.__mailtoPatchError = String(e);
  }
})();
`;

const results = [];
function check(section, name, ok, detail) {
  results.push({ section, name, ok: ok === true, detail });
  const mark = ok === true ? "PASS" : ok === "skip" ? "SKIP" : "FAIL";
  console.log(`[${mark}] ${section} :: ${name}${detail === undefined ? "" : " -> " + (typeof detail === "string" ? detail : JSON.stringify(detail))}`);
  return ok === true;
}

/* ── event helpers ─────────────────────────────────────────────── */
function eventsOf(raw) {
  // window.dataLayer holds ["config", id, params] arrays and {event:...} objects.
  return raw
    .filter((e) => Array.isArray(e) && e[0] === "event")
    .map((e) => ({ name: e[1], params: e[2] ?? {} }));
}
function count(events, name) {
  return events.filter((e) => e.name === name).length;
}
function only(events, name) {
  return events.find((e) => e.name === name);
}
function allValues(events) {
  const vals = [];
  for (const e of events) {
    vals.push(e.name);
    for (const [k, v] of Object.entries(e.params ?? {})) {
      vals.push(k);
      if (v !== null && typeof v === "object") vals.push(JSON.stringify(v));
      else vals.push(String(v));
    }
  }
  return vals;
}

const htmlTitle = async (path) => {
  const res = await fetch(`http://127.0.0.1:3100${path}`, { redirect: "manual" });
  const body = await res.text();
  const m = body.match(/<title>([\s\S]*?)<\/title>/);
  return m ? m[1].replace(/&amp;/g, "&").trim() : "";
};

/* ═══ 1 · BUILD ══════════════════════════════════════════════════ */
async function sectionVersions() {
  const { readFileSync, existsSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const pkg = JSON.parse(readFileSync(root + "node_modules/next/package.json", "utf8"));
  const ecn = JSON.parse(readFileSync(root + "node_modules/eslint-config-next/package.json", "utf8"));
  const declared = JSON.parse(readFileSync(root + "package.json", "utf8"));
  check("1-build", "installed next", pkg.version === "16.4.6", pkg.version);
  check("1-build", "installed eslint-config-next", ecn.version === "16.4.6", ecn.version);
  check("1-build", "package.json declares next 16.4.6", declared.dependencies.next === "16.4.6", declared.dependencies.next);
  check("1-build", "package.json declares eslint-config-next 16.4.6", declared.devDependencies["eslint-config-next"] === "16.4.6", declared.devDependencies["eslint-config-next"]);

  // The brief claimed `next build` is gated on security advisories and needs a
  // retry. Advisory logic exists only in the `next upgrade` CLI, not in the
  // build path — verify that directly against the installed package.
  const { execSync } = await import("node:child_process");
  const nm = root + "node_modules/next/dist/";
  const buildHits = execSync(
    `grep -rl "security advisory" ${JSON.stringify(nm + "build")} ${JSON.stringify(nm + "cli/next-build.js")} 2>/dev/null || true`,
  ).toString().trim();
  const allHits = execSync(`grep -rl "security advisory" ${JSON.stringify(nm)} 2>/dev/null || true`)
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((p) => p.replace(nm, ""));
  check("1-build", "no advisory check in the build path (only `next upgrade`)", buildHits === "", allHits);
}

/* ═══ 2 · ROUTES ═════════════════════════════════════════════════ */
async function sectionRoutes() {
  const seen = [];
  for (const p of [...PAGES, ...NON_PAGES]) {
    const res = await fetch(`http://127.0.0.1:3100${p}`, { redirect: "manual" });
    seen.push({ path: p, status: res.status, type: res.headers.get("content-type") });
  }
  for (const r of seen) {
    if (r.path === "/_not-found") {
      check("2-routes", `GET ${r.path}`, r.status === 404, `${r.status} (the not-found page is served with 404 by design)`);
    } else {
      check("2-routes", `GET ${r.path}`, r.status === 200, `${r.status} ${r.type ?? ""}`.trim());
    }
  }

  // /api/contact POST contract
  // The route rate-limits per x-real-ip (5 per 10 min, per instance). Each
  // contract check gets its own bucket so one check cannot poison the next.
  let ipN = 0;
  const post = async (body, headers = {}) =>
    fetch("http://127.0.0.1:3100/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": `10.9.${Math.floor(++ipN / 250)}.${ipN % 250}`, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  const valid = {
    name: PII.name,
    email: PII.email,
    projectType: "event",
    details: PII.details,
  };

  const r1 = await post(valid);
  const j1 = await r1.json();
  check("2-routes", "POST /api/contact valid payload", Boolean(j1.ok === false && j1.code), `${r1.status} ${JSON.stringify(j1)}`);

  const r2 = await post(valid, { "Content-Type": "text/plain" });
  const j2 = await r2.json();
  check("2-routes", "POST /api/contact non-JSON -> 415", r2.status === 415 && j2.code === "unsupported_media_type", `${r2.status} ${j2.code}`);

  const r3 = await post({ name: "", email: "nope", projectType: "", details: "short" });
  const j3 = await r3.json();
  check("2-routes", "POST /api/contact invalid -> 400 + field errors", r3.status === 400 && j3.code === "invalid_payload" && Boolean(j3.fields?.name && j3.fields?.email && j3.fields?.details), `${r3.status} ${JSON.stringify(j3.fields)}`);

  const r4 = await post({ ...valid, honeypot: "bot-was-here" });
  const j4 = await r4.json();
  check("2-routes", "POST /api/contact honeypot -> 200 accepted (not delivered)", r4.status === 200 && j4.code === "accepted", `${r4.status} ${j4.code}`);

  const r5 = await post(valid, { Origin: "https://evil.example" });
  const j5 = await r5.json();
  check("2-routes", "POST /api/contact foreign origin -> 403", r5.status === 403 && j5.code === "forbidden_origin", `${r5.status} ${j5.code}`);

  const r6 = await fetch("http://127.0.0.1:3100/api/contact");
  check("2-routes", "GET /api/contact -> 405", r6.status === 405, r6.status);

  // Rate limiter: 6 submissions from one IP -> 429 on the 6th, honest message.
  const rlHeaders = { "X-Real-IP": "10.10.10.10" };
  const codes = [];
  let lastBody = null;
  for (let i = 0; i < 6; i++) {
    const r = await post(valid, rlHeaders);
    codes.push(r.status);
    lastBody = await r.json();
  }
  check("2-routes", "6 rapid submissions from one IP -> 429 rate_limited", codes[5] === 429 && lastBody?.code === "rate_limited" && Boolean(lastBody?.retryAfter), `${codes.join(",")} ${lastBody?.code}`);
}

/* ═══ 3 · ANALYTICS ══════════════════════════════════════════════ */
async function sectionAnalytics(browser) {
  const perRoute = [];
  for (const path of PAGES) {
    const expectedTitle = await htmlTitle(path);
    const captured = await withPage(
      browser.conn,
      async (page) => {
        await page.goto(ORIGIN + path);
        await sleep(1800);
        const info = await page.eval(`({
          host: location.hostname,
          docTitle: document.title,
          events: window.__events,
          gaLoaded: !!document.querySelector('script[src*="googletagmanager"]'),
        })`);
        const reqs = collectRequests(page);
        return { ...info, requests: reqs };
      },
      { blockedUrls: GA_BLOCKED, initScripts: [CAPTURE] },
    );

    const events = eventsOf(captured.events);
    const pageViews = events.filter((e) => e.name === "page_view");
    const serviceViews = events.filter((e) => e.name === "service_view");
    const gaBlocked = captured.requests.filter((r) => /google-analytics\.com|analytics\.google\.com/.test(r.url));
    const gaSent = captured.requests.filter((r) => /google-analytics\.com|analytics\.google\.com/.test(r.url) && !r.blocked);

    perRoute.push({ path, expectedTitle, docTitle: captured.docTitle, events, pageViews: pageViews.length, serviceViews: serviceViews.length, gaBlocked: gaBlocked.length, gaSent: gaSent.length });

    check("3-analytics", `${path} hostname gate open`, captured.host === BASE_HOST, captured.host);
    check("3-analytics", `${path} exactly one page_view`, pageViews.length === 1, pageViews.length);
    const pv = pageViews[0];
    check("3-analytics", `${path} page_view.page_path`, pv?.params?.page_path === path, pv?.params?.page_path);
    check("3-analytics", `${path} page_view.page_title non-empty`, Boolean(pv?.params?.page_title && pv.params.page_title.trim()), pv?.params?.page_title);
    check("3-analytics", `${path} page_title matches served <title>`, pv?.params?.page_title === expectedTitle, `${pv?.params?.page_title} vs ${expectedTitle}`);
    check("3-analytics", `${path} page_location has no query string`, pv?.params?.page_location === `${ORIGIN}${path}`, pv?.params?.page_location);
    const expectedService = SERVICE_PAGES[path] ?? null;
    if (expectedService) {
      check("3-analytics", `${path} one service_view=${expectedService}`, serviceViews.length === 1 && serviceViews[0].params.service_slug === expectedService, serviceViews.map((s) => s.params.service_slug));
    } else {
      check("3-analytics", `${path} no service_view`, serviceViews.length === 0, serviceViews.length);
    }
    check("3-analytics", `${path} GA collection blocked (attempts), none delivered`, gaSent.length === 0, `attempts=${gaBlocked.length} delivered=${gaSent.length}`);
  }
  return perRoute;
}

/* ═══ 4 · CONTACT FORM ═══════════════════════════════════════════ */
async function fillForm(page) {
  // Real focus -> React onFocusCapture -> contact_form_start (entry_field).
  await page.eval(`document.getElementById('field-name').focus()`);
  await sleep(120);
  const setNative = (id, value) => `(() => {
    const el = document.getElementById(${JSON.stringify(id)});
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : proto, 'value');
    desc.set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`;
  await page.eval(setNative("field-name", PII.name));
  await page.eval(setNative("field-organization", PII.organization));
  await page.eval(setNative("field-email", PII.email));
  await page.eval(setNative("field-phone", PII.phone));
  await page.eval(setNative("field-project-type", "event"));
  await page.eval(setNative("field-attendees", "120"));
  await page.eval(setNative("field-details", PII.details));
  await sleep(150);
}

function mockFetcher(mode, ref) {
  return (msg, sessionId, rawSend) => {
    const send = (method, params) => rawSend(method, params, sessionId);
    if (msg.method !== "Fetch.requestPaused") return;
    const p = msg.params;
    if (!p.request.url.includes("/api/contact")) {
      send("Fetch.continueRequest", { requestId: p.requestId });
      return;
    }
    const delivered = mode === "delivered";
    const body = delivered
      ? { ok: true, code: "delivered", ref }
      : {
          ok: false,
          code: "provider_unavailable",
          error: "We could not deliver your message right now. Please email us directly at hello@impactaudiomedia.com.",
          ref,
        };
    const raw = JSON.stringify(body);
    send("Fetch.fulfillRequest", {
      requestId: p.requestId,
      responseCode: delivered ? 200 : 502,
      responsePhrase: delivered ? "OK" : "Bad Gateway",
      responseHeaders: [
        { name: "Content-Type", value: "application/json" },
        { name: "Cache-Control", value: "no-store" },
      ],
      body: Buffer.from(raw).toString("base64"),
    });
  };
}

async function contactScenario(browser, mode) {
  const ref = mode === "delivered" ? "inq_verify_delivered" : "inq_verify_502";
  const handler = mockFetcher(mode, ref);
  return withPage(
    browser.conn,
    async (page) => {
      await page.send("Fetch.enable", { patterns: [{ urlPattern: "*api/contact*", requestStage: "Request" }] });
      await page.goto(ORIGIN + "/contact");
      await sleep(1500);

      const idle = await page.eval(`({
        alert: !!document.querySelector('[role="alert"]'),
        form: !!document.querySelector('form'),
        submitLabel: document.querySelector('button[type="submit"]')?.textContent?.trim() ?? null,
      })`);
      const idleContrast = await page.eval(CONTRAST_SCRIPT);

      await fillForm(page);
      await page.eval(`document.querySelector('button[type="submit"]').click()`);

      const settled = await page.waitFor(`!!document.querySelector('[role="alert"]') || document.body.innerText.includes('Thanks for reaching out!')`, 10000);

      const after = await page.eval(`({
        alert: !!document.querySelector('[role="alert"]'),
        alertText: document.querySelector('[role="alert"]')?.innerText ?? null,
        successHeading: Array.from(document.querySelectorAll('h2')).map((h) => h.textContent.trim()).find((t) => t === 'Thanks for reaching out!') ?? null,
        successBody: document.body.innerText.includes('Your inquiry has been sent to our team'),
        submitAnother: !!Array.from(document.querySelectorAll('button')).find((b) => /Submit another inquiry/i.test(b.textContent)),
        formGone: !document.querySelector('form'),
        fallbackButton: (() => {
          const b = document.querySelector('button[data-cta="contact_error_mailto_fallback"]');
          return b ? { cta: b.dataset.cta, surface: b.dataset.surface, destination: b.dataset.destination, text: b.textContent.trim() } : null;
        })(),
      })`);

      const contrastAfter = await page.eval(CONTRAST_SCRIPT);

      let mailto = null;
      if (after.fallbackButton) {
        await page.eval(`document.querySelector('button[data-cta="contact_error_mailto_fallback"]').click()`);
        await sleep(400);
        mailto = await page.eval(`({ captured: window.__mailto, patched: window.__mailtoPatched ?? null, patchError: window.__mailtoPatchError })`);
        // location.href may legitimately still be the page URL if the patch failed.
        const nav = page.events.filter((m) => m.method === "Page.frameRequestedNavigation");
        mailto.frameNavigations = nav.map((m) => m.params.url).filter((u) => String(u).startsWith("mailto:"));
      }

      await sleep(600);
      const events = eventsOf(await page.eval(`window.__events`));
      return { idle, idleContrast, after, settled: Boolean(settled), contrastAfter, mailto, events, ref };
    },
    { blockedUrls: GA_BLOCKED, initScripts: [CAPTURE], onEvent: handler },
  );
}

async function sectionContact(browser) {
  /* ── state: idle (part of the delivered run) + success ── */
  const delivered = await contactScenario(browser, "delivered");
  check("4-contact", "idle state renders form, no alert, submit ready", delivered.idle.form === true && delivered.idle.alert === false && delivered.idle.submitLabel === "Send Inquiry", delivered.idle);
  check("4-contact", "success state: heading", delivered.after.successHeading === "Thanks for reaching out!", delivered.after.successHeading);
  check("4-contact", "success state: confirmation copy + reset control present", delivered.after.successBody === true && delivered.after.submitAnother === true, { successBody: delivered.after.successBody, submitAnother: delivered.after.submitAnother });
  check("4-contact", "success state: form replaced", delivered.after.formGone === true, delivered.after.formGone);

  /* ── analytics on the delivered run ── */
  const dEvents = delivered.events;
  check("3-analytics", "contact_form_start fired exactly once", count(dEvents, "contact_form_start") === 1, count(dEvents, "contact_form_start"));
  const cfs = only(dEvents, "contact_form_start");
  check("3-analytics", "contact_form_start.entry_field is a real field", Boolean(cfs?.params?.entry_field && cfs.params.entry_field !== "unknown"), cfs?.params?.entry_field);
  check("3-analytics", "generate_lead exactly once for delivered", count(dEvents, "generate_lead") === 1, count(dEvents, "generate_lead"));
  check("3-analytics", "no inquiry_failed on delivered", count(dEvents, "inquiry_failed") === 0, count(dEvents, "inquiry_failed"));
  const gl = only(dEvents, "generate_lead");
  check("3-analytics", "generate_lead.project_type is categorical", gl?.params?.project_type === "event", gl?.params?.project_type);
  check("3-analytics", "generate_lead.inquiry_ref carries the reference", gl?.params?.inquiry_ref === delivered.ref, gl?.params?.inquiry_ref);

  /* ── state: error + mailto fallback ── */
  const failed = await contactScenario(browser, "failed");
  check("4-contact", "error state renders role=alert banner", failed.after.alert === true && Boolean(failed.after.alertText), (failed.after.alertText ?? "").slice(0, 80));
  check("4-contact", "error state keeps the form", failed.after.formGone === false, failed.after.formGone);
  check("4-contact", "error banner exposes mailto fallback button", failed.after.fallbackButton?.cta === "contact_error_mailto_fallback" && failed.after.fallbackButton?.destination === "mailto", failed.after.fallbackButton);

  /* ── contrast across all three states ── */
  const contrastLine = (label, c) =>
    `${label}: ${c.below45}/${c.total} below 4.5:1 page-wide; ${c.below45Content}/${c.contentTotal} outside nav; ${c.unmeasurableGradient} node(s) over a background-image`;
  const states = [
    ["idle", delivered.idleContrast],
    ["success", delivered.contrastAfter],
    ["error", failed.contrastAfter],
  ];
  for (const [label, c] of states) {
    console.log(`   contrast ${contrastLine(label, c)}`);
    if (c.failures45.length) console.log(`     page-wide below 4.5:1 -> ` + JSON.stringify(c.failures45));
    if (c.failuresWCAG.length) console.log(`     WCAG failures incl. large-text allowance -> ` + JSON.stringify(c.failuresWCAG));
  }
  check("4-contact", "contact content: 0 text nodes below 4.5:1 in idle/success/error", states.every(([, c]) => c.below45Content === 0), states.map(([l, c]) => contrastLine(l, c)).join(" | "));
  check("4-contact", "whole page: 0 text nodes below 4.5:1 in idle/success/error", states.every(([, c]) => c.below45 === 0), states.map(([l, c]) => `${l}=${c.below45}`).join(", "));


  const captured = failed.mailto?.captured ?? failed.mailto?.frameNavigations?.[0] ?? null;
  check("4-contact", "mailto fallback navigated to a mailto: URL", typeof captured === "string" && captured.startsWith("mailto:hello@impactaudiomedia.com"), captured ? captured.slice(0, 120) + "…" : captured);
  if (typeof captured === "string" && captured.startsWith("mailto:")) {
    const u = new URL(captured);
    const subject = decodeURIComponent(u.searchParams.get("subject") ?? "");
    const body = decodeURIComponent(u.searchParams.get("body") ?? "");
    const parts = {
      to: u.pathname,
      subjectHasName: subject.includes(PII.name),
      subjectHasProjectType: /Event Production/.test(subject),
      bodyHasName: body.includes(PII.name),
      bodyHasOrg: body.includes(PII.organization),
      bodyHasEmail: body.includes(PII.email),
      bodyHasPhone: body.includes(PII.phone),
      bodyHasDetails: body.includes(PII.details),
      bodyHasReference: body.includes(failed.ref),
    };
    check("4-contact", "mailto is fully formed", parts.to === "hello@impactaudiomedia.com" && parts.subjectHasName && parts.subjectHasProjectType && parts.bodyHasName && parts.bodyHasOrg && parts.bodyHasEmail && parts.bodyHasPhone && parts.bodyHasDetails && parts.bodyHasReference, parts);
  }
  check("4-contact", "email_click fired on the fallback", count(failed.events, "email_click") === 1, count(failed.events, "email_click"));

  /* ── analytics on the failed run ── */
  check("3-analytics", "generate_lead is ZERO for a 502", count(failed.events, "generate_lead") === 0, count(failed.events, "generate_lead"));
  check("3-analytics", "inquiry_failed exactly once for a 502", count(failed.events, "inquiry_failed") === 1, count(failed.events, "inquiry_failed"));
  const inf = only(failed.events, "inquiry_failed");
  check("3-analytics", "inquiry_failed.failure_code + http_status", inf?.params?.failure_code === "provider_unavailable" && inf?.params?.http_status === 502, inf?.params);

  /* ── PII sweep across every event captured in this process ── */
  const allEvents = [...dEvents, ...failed.events];
  const values = allValues(allEvents);
  const sentinels = [PII.name, PII.organization, PII.details, PII.phone];
  const hits = [];
  for (const v of values) {
    if (/@/.test(v)) hits.push({ kind: "at-sign", value: v });
    for (const s of sentinels) if (v.includes(s)) hits.push({ kind: "sentinel", value: v });
    if (v.includes(PII.email)) hits.push({ kind: "email", value: v });
  }
  check("3-analytics", "no PII in the event stream", hits.length === 0, hits.length ? hits.slice(0, 5) : `${values.length} values scanned, 0 hits`);
  check("3-analytics", "event names are within the reviewed set", allEvents.every((e) => ["page_view", "service_view", "contact_form_start", "generate_lead", "inquiry_failed", "email_click", "cta_click", "form_validation_error", "inquiry_suppressed", "phone_click", "file_download", "ministry_care_interest"].includes(e.name)), [...new Set(allEvents.map((e) => e.name))]);

  return { allEvents };
}

/* ═══ 5/6 · next/image ═══════════════════════════════════════════ */
async function sectionImage() {
  const probe = async (url) => {
    const res = await fetch(url);
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, contentType: res.headers.get("content-type"), bytes: buf.length, body: buf.toString("utf8").slice(0, 200), buf };
  };

  const ok = await probe("http://127.0.0.1:3100/_next/image?url=%2Fimages%2Fog%2Fiam-og.jpg&w=64&q=75");
  const isJpeg = ok.buf[0] === 0xff && ok.buf[1] === 0xd8 && ok.buf[2] === 0xff;
  check("5-image", "optimised jpg -> 200", ok.status === 200, ok.status);
  check("5-image", "optimised jpg content-type", ok.contentType === "image/jpeg", ok.contentType);
  check("5-image", "optimised jpg is a real JPEG", isJpeg, `${ok.bytes} bytes, magic=${ok.buf.slice(0, 3).toString("hex")}`);

  const svg = await probe("http://127.0.0.1:3100/_next/image?url=%2Ffavicon.svg&w=64&q=75");
  check("5-image", "SVG through /_next/image refused", svg.status === 400, svg.status);
  check("5-image", "SVG refusal body", svg.body === '"url" parameter is valid but image type is not allowed', svg.body);

  const ext = await probe("http://127.0.0.1:3100/_next/image?url=https%3A%2F%2Fexample.com%2Fa.jpg&w=64&q=75");
  check("6-image", "absolute external URL refused", ext.status === 400, `${ext.status} ${ext.body}`);

  const proto = await probe("http://127.0.0.1:3100/_next/image?url=%2F%2Fexample.com%2Fa.jpg&w=64&q=75");
  check("6-image", "protocol-relative URL refused", proto.status === 400, `${proto.status} ${proto.body}`);

  const missing = await probe("http://127.0.0.1:3100/_next/image?w=64&q=75");
  check("6-image", "missing url param refused", missing.status === 400, `${missing.status} ${missing.body}`);
}

/* ═══ main ═══════════════════════════════════════════════════════ */
const only1 = process.argv[2] ?? "all";
const browser = await launch({ hostMap: HOST_MAP });

try {
  if (only1 === "all" || only1 === "versions") await sectionVersions();
  if (only1 === "all" || only1 === "routes") await sectionRoutes();
  if (only1 === "all" || only1 === "image") await sectionImage();
  if (only1 === "all" || only1 === "analytics") await sectionAnalytics(browser);
  if (only1 === "all" || only1 === "contact") await sectionContact(browser);
} finally {
  browser.conn.close();
  browser.proc.kill();
}

const failedChecks = results.filter((r) => !r.ok);
console.log("\n================ SUMMARY ================");
console.log(`checks: ${results.length}  passed: ${results.filter((r) => r.ok).length}  failed: ${failedChecks.length}`);
for (const f of failedChecks) console.log(`FAIL ${f.section} :: ${f.name} -> ${JSON.stringify(f.detail)}`);
console.log("\nSections covered: " + [...new Set(results.map((r) => r.section))].join(", "));
const { writeFileSync } = await import("node:fs");
writeFileSync(new URL("./last-run.json", import.meta.url), JSON.stringify(results, null, 1));
process.exitCode = failedChecks.length ? 1 : 0;
