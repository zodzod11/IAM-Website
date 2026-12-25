// Minimal Chrome DevTools Protocol driver (no Playwright/Puppeteer installed).
// Uses Node 22's built-in WebSocket.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME =
  "/Users/zacharydieujuste/.cache/puppeteer/chrome-headless-shell/mac_arm-158.0.8127.88/chrome-headless-shell-mac-arm64/chrome-headless-shell";

export async function launch({ port = 9333, hostMap = null, extraArgs = [] } = {}) {
  const userDataDir = mkdtempSync(join(tmpdir(), "iam-chrome-"));
  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    "--window-size=1280,900",
    "--disable-features=ExternalProtocolDialog",
    ...extraArgs,
  ];
  if (hostMap) args.push(`--host-resolver-rules=${hostMap}`);

  const proc = spawn(CHROME, args, { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  proc.stderr.on("data", (d) => (stderr += d.toString()));

  // Wait for the DevTools endpoint.
  let version = null;
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) {
        version = await res.json();
        break;
      }
    } catch {}
    await sleep(100);
  }
  if (!version) throw new Error(`Chrome did not start.\n${stderr}`);

  const conn = await connect(version.webSocketDebuggerUrl);
  return { proc, conn, version, userDataDir, stderr: () => stderr };
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 0;
  const pending = new Map();
  const handlers = new Set();

  // Closing the socket can surface as an error event; never let that crash a run.
  ws.addEventListener("error", () => {});

  const ready = new Promise((resolve, reject) => {
    ws.onopen = () => resolve();
  });

  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id !== undefined) {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
      else p.resolve(msg.result);
      return;
    }
    for (const h of handlers) h(msg);
  };

  const send = async (method, params = {}, sessionId) => {
    await ready;
    const id = ++nextId;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify(payload));
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error(`CDP timeout: ${method}`));
        }
      }, 60000);
    });
  };

  return {
    ws,
    send,
    on: (fn) => {
      handlers.add(fn);
      return () => handlers.delete(fn);
    },
    close: () => {
      try {
        ws.close();
      } catch {}
    },
  };
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Open a new tab, attach a flat session, run `fn(session)`. */
export async function withPage(conn, fn, { blockedUrls = [], initScripts = [], onEvent = null } = {}) {
  const { targetId } = await conn.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await conn.send("Target.attachToTarget", { targetId, flatten: true });
  const events = [];
  const off = conn.on((m) => {
    if (m.sessionId === sessionId) {
      events.push(m);
      if (handler) handler(m);
    }
  });

  const send = (method, params) => conn.send(method, params, sessionId);
  const sendRaw = (method, params, sid) => conn.send(method, params, sid);
  const handler = onEvent ? (m) => onEvent(m, sessionId, sendRaw) : null;
  const page = {
    sessionId,
    targetId,
    send,
    events,
    eval: async (expression, awaitPromise = true) => {
      const r = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise,
        userGesture: false,
      });
      if (r.exceptionDetails) {
        throw new Error("eval threw: " + JSON.stringify(r.exceptionDetails.exception ?? r.exceptionDetails));
      }
      return r.result.value;
    },
    waitFor: async (expression, timeout = 8000, interval = 100) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        const v = await page.eval(`(()=>{try{return (${expression})}catch(e){return false}})()`);
        if (v) return v;
        await sleep(interval);
      }
      return null;
    },
    goto: async (url) => {
      const loaded = new Promise((resolve) => {
        const t = setTimeout(resolve, 20000);
        const offLoad = conn.on((m) => {
          if (m.sessionId === sessionId && m.method === "Page.loadEventFired") {
            clearTimeout(t);
            offLoad();
            resolve();
          }
        });
      });
      await send("Page.navigate", { url });
      await loaded;
    },
    close: async () => {
      off();
      try {
        await conn.send("Target.closeTarget", { targetId });
      } catch {}
    },
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  if (blockedUrls.length) await send("Network.setBlockedURLs", { urls: blockedUrls });
  for (const source of initScripts) {
    await send("Page.addScriptToEvaluateOnNewDocument", { source });
  }

  try {
    return await fn(page);
  } finally {
    await page.close();
  }
}

/** Requests observed by the session, resolved against Network events. */
export function collectRequests(page) {
  const reqs = new Map();
  for (const m of page.events) {
    if (m.method === "Network.requestWillBeSent") {
      const r = m.params.request;
      const rec = { url: r.url, method: r.method, type: m.params.type, blocked: false };
      reqs.set(m.params.requestId, rec);
    }
    if (m.method === "Network.loadingFailed") {
      const rec = reqs.get(m.params.requestId);
      if (rec) {
        rec.failed = true;
        rec.blockedReason = m.params.blockedReason ?? null;
        rec.errorText = m.params.errorText ?? null;
        if (m.params.blockedReason) rec.blocked = true;
      }
    }
  }
  return [...reqs.values()];
}
