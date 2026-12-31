// Downloads the photos listed in content/images.json from Wikimedia Commons.
//
//   node scripts/fetch-images.mjs              fetch anything not fetched yet
//   node scripts/fetch-images.mjs --only=sports/football
//   node scripts/fetch-images.mjs --refresh    fetch everything again
//   node scripts/fetch-images.mjs --dry        show candidates only, download nothing
//
// Only photos with a free licence that allows reuse (public domain, CC0, CC BY, CC BY-SA) are used.
// Photos are saved under public/images/ and credits go to content/images.lock.json.
// The app serves the saved files, so phones never contact Wikimedia.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const UA = "WonderLearnImageFetcher/0.1 (educational quiz app for kids; contact: dev@example.com)";
const API = "https://commons.wikimedia.org/w/api.php";
const args = process.argv.slice(2);
const refresh = args.includes("--refresh");
const dry = args.includes("--dry");
const only = args.find((a) => a.startsWith("--only="))?.slice(7);

const manifest = JSON.parse(readFileSync("content/images.json", "utf8"));
const lockPath = "content/images.lock.json";
const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, "utf8")) : {};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(2000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    return res.json();
  }
  throw new Error(`Gave up on ${url}`);
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
const text = (html) => decodeEntities(String(html ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Accept only licences that allow free reuse with credit. */
function licenceOk(short) {
  const s = String(short ?? "");
  if (/\b(NC|ND)\b/i.test(s) || /non-?commercial|no derivs/i.test(s)) return false;
  return /^(CC0|CC BY(-SA)? \d(\.\d)?|CC-BY(-SA)?-\d(\.\d)?|Public domain|PD\b|PD-)/i.test(s);
}

const BAD_TITLE = /diagram|\bmap of\b|\.svg|logo|poster|flag of|coat of arms|sketch|drawing|painting|screenshot|cartoon/i;

function pick(pages, kind) {
  const minWidth = kind === "topic" ? 1000 : 640;
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const m = ii.extmetadata ?? {};
    const why = [];
    if (!/^image\/(jpeg|png)$/.test(ii.mime)) why.push(`type ${ii.mime}`);
    if (ii.width < minWidth) why.push(`narrow ${ii.width}`);
    if (kind === "topic" && ii.width / ii.height < 1.0) why.push("portrait");
    if (kind === "question" && ii.width / ii.height < 0.9) why.push("portrait");
    if (!licenceOk(m.LicenseShortName?.value)) why.push(`licence ${m.LicenseShortName?.value ?? "unknown"}`);
    if (BAD_TITLE.test(p.title)) why.push("title");
    out.push({ p, ii, m, why });
  }
  return out;
}

async function lookup(entry, kind) {
  const width = kind === "topic" ? 1000 : 800;
  const info = `&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=${width}&format=json`;
  const byTitles = async (titles) => {
    const j = await getJson(`${API}?action=query&titles=${encodeURIComponent(titles.join("|"))}${info}`);
    return Object.values(j.query?.pages ?? {});
  };
  if (entry.file) return pick(await byTitles([entry.file]), kind);

  // Step 1: find file names (fast). Step 2: fetch details for them. Retry because a busy API can answer with nothing.
  let titles = [];
  for (let attempt = 0; attempt < 6 && titles.length === 0; attempt++) {
    if (attempt) await sleep(4000);
    const j = await getJson(`${API}?action=query&list=search&srsearch=${encodeURIComponent(entry.search + " filetype:bitmap")}&srnamespace=6&srlimit=30&format=json`);
    titles = (j.query?.search ?? []).map((r) => r.title);
  }
  if (titles.length === 0) return [];
  let pages = await byTitles(titles);
  const order = new Map(titles.map((x, i) => [x, i]));
  pages.sort((x, y) => (order.get(x.title) ?? 99) - (order.get(y.title) ?? 99));
  if (entry.match) pages = pages.filter((p) => p.title.toLowerCase().includes(entry.match.toLowerCase()));
  return pick(pages, kind);
}

async function download(url, dest) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) {
      await sleep(3000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} downloading ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 5000) throw new Error(`suspiciously small file (${buf.length} bytes)`);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
    return buf.length;
  }
  throw new Error(`Gave up downloading ${url}`);
}

const entries = [
  ...Object.entries(manifest.topics).map(([key, v]) => ({ key, kind: "topic", ...v })),
  ...Object.entries(manifest.questions).map(([key, v]) => ({ key, kind: "question", ...v })),
];

let failures = 0;
for (const e of entries) {
  if (only && e.key !== only) continue;
  if (lock[e.key] && !refresh && !only) continue;
  try {
    const cands = await lookup(e, e.kind);
    const good = cands.filter((c) => c.why.length === 0);
    console.log(`\n${e.key}  (${e.file ?? e.search})  ${cands.length} results`);
    for (const c of cands.slice(0, 8)) {
      console.log(`   ${c.why.length ? "x" : "+"} ${c.p.title.slice(5)} | ${c.ii.width}x${c.ii.height} | ${c.m.LicenseShortName?.value ?? "?"}${c.why.length ? " | " + c.why.join(", ") : ""}`);
    }
    if (good.length === 0) {
      console.log("   NO SUITABLE PHOTO. Change the search text in content/images.json.");
      failures++;
      continue;
    }
    const best = good[0];
    if (dry) { await sleep(1500); continue; }
    const ext = best.ii.mime === "image/png" ? "png" : "jpg";
    const slug = e.key.replace(/\//g, "-");
    const rel = `/images/${e.kind === "topic" ? "topics" : "questions"}/${slug}.${ext}`;
    // Drop the tracking query string. Wikimedia refuses some requests that carry it.
    const clean = (u) => String(u).split("?")[0];
    let bytes;
    const attempts = [
      clean(best.ii.thumburl ?? best.ii.url),
      clean(best.ii.url),
      `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(best.p.title.replace(/^File:/, ""))}?width=${e.kind === "topic" ? 1000 : 800}`,
    ];
    let lastErr;
    for (const u of attempts) {
      try {
        bytes = await download(u, path.join("public", rel));
        lastErr = undefined;
        break;
      } catch (err) {
        lastErr = err;
        await sleep(1500);
      }
    }
    if (lastErr) throw lastErr;
    lock[e.key] = {
      path: rel,
      alt: e.alt,
      title: best.p.title.replace(/^File:/, ""),
      author: text(best.m.Artist?.value).slice(0, 120) || "Unknown",
      license: best.m.LicenseShortName?.value ?? "",
      licenseUrl: best.m.LicenseUrl?.value ?? "",
      sourceUrl: best.ii.descriptionurl,
    };
    console.log(`   saved ${rel} (${Math.round(bytes / 1024)} KB) by ${lock[e.key].author}, ${lock[e.key].license}`);
    writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
    await sleep(1200);
  } catch (err) {
    console.log(`   ERROR ${e.key}: ${err.message}`);
    failures++;
  }
}
console.log(`\nDone. ${Object.keys(lock).length} photos recorded, ${failures} need attention.`);
