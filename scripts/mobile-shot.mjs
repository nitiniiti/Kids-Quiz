// Takes phone-sized screenshots of the main screens, to check that a quiz question fits without scrolling.
//   node scripts/mobile-shot.mjs [baseUrl] [width] [height]
// Needs a running server, Google Chrome, and the database. It creates a throw-away profile and removes it.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";

const base = process.argv[2] ?? "http://localhost:4100";
const width = Number(process.argv[3] ?? 425);
const height = Number(process.argv[4] ?? 613);
const chrome = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => {
  try { readFileSync(p); return true; } catch { return false; }
});
if (!chrome) throw new Error("Chrome or Edge not found");

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();

// Sign in as a throw-away kid and start a quiz.
const username = "shot" + Math.floor(Math.random() * 1e6);
const reg = await fetch(base + "/api/profiles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Parth", username, age: 9 }) });
const cookie = reg.headers.get("set-cookie").split(";")[0];
const start = await fetch(base + "/api/quizzes", { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify({ subject: "maths", difficulty: "medium" }) });
const quizId = (await start.json()).id;

const profile = mkdtempSync(path.join(os.tmpdir(), "wl-chrome-"));
const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${profile}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 3500));
const targets = await (await fetch("http://127.0.0.1:9333/json")).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send("Network.enable");
await send("Network.setCookie", { name: "wl_session", value: cookie.split("=")[1], url: base });
await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: true });

async function shot(name, url, fn) {
  await send("Page.navigate", { url });
  await new Promise((r) => setTimeout(r, 2500));
  if (fn) { await fn(); await new Promise((r) => setTimeout(r, 600)); }
  const m = await evalJs("JSON.stringify({scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, innerH: innerHeight, innerW: innerWidth})");
  const { data } = (await send("Page.captureScreenshot", { format: "png" })).result;
  const out = path.join(os.tmpdir(), `mobile-${name}.png`);
  writeFileSync(out, Buffer.from(data, "base64"));
  console.log(name, m, out);
}

await shot("quiz", `${base}/quiz/${quizId}`);
await shot("quiz-answered", `${base}/quiz/${quizId}`, async () => {
  await new Promise((r) => setTimeout(r, 2500)); // let the page finish loading before tapping
  await evalJs(`document.querySelector('[aria-label="Answer choices"] button').click()`);
  await new Promise((r) => setTimeout(r, 1500));
});
await shot("subjects", `${base}/subjects`);
await shot("progress", `${base}/progress`);

ws.close();
proc.kill();
await db.query("DELETE FROM kid_profile WHERE username=$1", [username]);
await db.end();
