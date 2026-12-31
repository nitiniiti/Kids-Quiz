// Checks the PWA pieces of a running server: node scripts/pwa-check.mjs [baseUrl]
const base = process.argv[2] ?? "http://localhost:4100";
const get = async (p) => {
  const r = await fetch(base + p);
  return { r, buf: Buffer.from(await r.arrayBuffer()) };
};
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : extra}`);
  if (!ok) process.exitCode = 1;
}

let x = await get("/manifest.webmanifest");
check("manifest is served", x.r.status === 200, String(x.r.status));
const m = JSON.parse(x.buf.toString());
check("manifest opens as a standalone app from /", m.display === "standalone" && m.start_url === "/", JSON.stringify(m));
check("manifest has 192, 512 and maskable icons",
  ["192x192", "512x512"].every((s) => m.icons.some((i) => i.sizes === s)) && m.icons.some((i) => i.purpose === "maskable"));

for (const icon of m.icons) {
  x = await get(icon.src);
  const isPng = x.buf.subarray(0, 4).toString("hex") === "89504e47";
  check(`icon ${icon.src} is a PNG`, x.r.status === 200 && isPng, `${x.r.status} ${x.r.headers.get("content-type")}`);
}
for (const p of ["/apple-icon", "/icon"]) {
  x = await get(p);
  check(`${p} is a PNG`, x.r.status === 200 && x.buf.subarray(0, 4).toString("hex") === "89504e47", String(x.r.status));
}
x = await get("/sw.js");
check("service worker is served as JavaScript", x.r.status === 200 && /javascript/.test(x.r.headers.get("content-type") ?? ""));
x = await get("/offline.html");
check("offline page is served", x.r.status === 200 && x.buf.toString().includes("offline"));

x = await get("/");
const html = x.buf.toString();
check("page links the manifest", /rel="manifest"/.test(html));
check("page has an Apple touch icon", /rel="apple-touch-icon"/.test(html));
check("page sets a theme colour", /name="theme-color"/.test(html));
