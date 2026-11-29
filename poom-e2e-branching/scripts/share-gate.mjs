// Password gate for sharing the e2e-branch server publicly through Tailscale Funnel (poom-e2e-branching "share").
// The branch holds real customer rows and every visitor is signed in as the dev admin, so the public link never opens
// without the password. Funnel points at this gate (127.0.0.1:3182), never at the app (3181).
//
// Run from the PlayerboxOS checkout:  node ~/.claude/skills/poom-e2e-branching/scripts/share-gate.mjs
// Each start makes a NEW password in .scratch/share-password.txt (0600); "unshare" deletes it.
// Password page + cookie, not HTTP basic auth: browsers don't send basic auth on the `/_next/hmr` websocket, and
// without that socket Turbopack's dev page renders but never hydrates (nothing is clickable). Cookies go with it.
import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";

const dir = path.resolve(process.env.GATE_DIR ?? ".scratch");
if (!fs.existsSync(dir)) { console.error(`share-gate: ${dir} not found; run from the PlayerboxOS checkout`); process.exit(1); }
const pwFile = path.join(dir, "share-password.txt");
// Unambiguous characters, grouped in fours so it is easy to read out or type on a phone.
const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
const password = Array.from({ length: 16 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("").match(/.{4}/g).join("-");
fs.writeFileSync(pwFile, password + "\n", { mode: 0o600 });
const token = crypto.createHmac("sha256", password).update("pbos-e2e-gate").digest("hex");
const COOKIE = "pbos_e2e_gate";
const LOGIN = "/__gate/login";
const TARGET = Number(process.env.GATE_TARGET ?? 3181), PORT = Number(process.env.GATE_PORT ?? 3182);

const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function authorised(req) {
  const m = (req.headers.cookie ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]+)`));
  return !!m && same(m[1], token);
}
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeNext = (n) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/");

function loginPage(res, next, wrong) {
  res.writeHead(wrong ? 401 : 200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PlayerboxOS · test</title>
<style>body{font-family:system-ui,sans-serif;background:#1c3996;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0}
form{background:#fff;color:#1c3996;padding:28px;border-radius:16px;width:min(340px,90vw)}h1{font-size:20px;margin:0 0 6px}
p{margin:0 0 16px;font-size:14px;color:#555}input,button{width:100%;box-sizing:border-box;font-size:16px;padding:12px;border-radius:10px}
input{border:2px solid #c9d0e6;margin-bottom:12px}button{border:0;background:#1c3996;color:#fff;font-weight:700}.e{color:#d1005f}</style>
<form method="post" action="${LOGIN}"><h1>PlayerboxOS · ทดสอบ</h1><p>ใส่รหัสผ่านที่ได้รับ / Enter the shared password</p>
${wrong ? '<p class="e">รหัสไม่ถูก / Wrong password</p>' : ""}
<input type="password" name="password" autofocus autocomplete="current-password" required>
<input type="hidden" name="next" value="${esc(next)}"><button>เข้า / Enter</button></form>`);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname === LOGIN && req.method === "POST") {
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 4096) req.destroy(); });
    req.on("end", () => {
      const f = new URLSearchParams(body);
      const next = safeNext(f.get("next"));
      if (!same((f.get("password") ?? "").trim().toLowerCase(), password)) return setTimeout(() => loginPage(res, next, true), 800);
      res.writeHead(303, { Location: next, "Set-Cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800` });
      res.end();
    });
    return;
  }
  if (!authorised(req)) {
    if (req.method === "GET" && (req.headers.accept ?? "").includes("text/html")) return loginPage(res, req.url ?? "/", false);
    res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Password required / ต้องใส่รหัสผ่าน");
  }
  const up = http.request({ host: "127.0.0.1", port: TARGET, method: req.method, path: req.url, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  up.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end("e2e-branch server is not running"); });
  req.pipe(up);
});

// Hot-reload websocket: same cookie check, then a raw pipe.
server.on("upgrade", (req, socket, head) => {
  if (!authorised(req)) { socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n"); return; }
  const up = net.connect(TARGET, "127.0.0.1", () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(lines.join("\r\n") + "\r\n\r\n");
    if (head?.length) up.write(head);
    up.pipe(socket); socket.pipe(up);
  });
  up.on("error", () => socket.destroy());
  socket.on("error", () => up.destroy());
});

// Turning sharing off deletes the password, even when the gate is stopped with a signal.
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { try { fs.rmSync(pwFile, { force: true }); } catch {} process.exit(0); });
server.listen(PORT, "127.0.0.1", () => console.log(`share-gate: 127.0.0.1:${PORT} -> ${TARGET}; new password in ${pwFile}`));
