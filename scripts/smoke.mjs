// End-to-end smoke test against a running dev server: node scripts/smoke.mjs [baseUrl]
// It reads DATABASE_URL from .env.local so it can look up correct answers and drive medal scenarios.
import fs, { readFileSync } from "node:fs";
import pg from "pg";

const base = process.argv[2] ?? "http://localhost:4100";
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();

let cookie = "";
async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const set = res.headers.get("set-cookie");
  if (set) cookie = set.split(";")[0];
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}
async function page(path) {
  const res = await fetch(base + path, { headers: { cookie }, redirect: "manual" });
  return { status: res.status, html: await res.text() };
}

function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : extra}`);
  if (!ok) process.exitCode = 1;
}

const username = "smoke" + Math.floor(Math.random() * 1e6);
const hintsOf = async () => (await db.query("SELECT hints_available h FROM kid_profile WHERE lower(username)=$1", [username])).rows[0].h;
const quizRows = async (id) =>
  (await db.query("SELECT question_id, topic_id, snapshot FROM quiz_response WHERE attempt_id=$1 ORDER BY position", [id])).rows;

/** Start a quiz and answer it, getting `rightCount` correct. Returns the attempt id. */
async function play(subject, difficulty, rightCount, answerCount = 10) {
  const start = await call("POST", "/api/quizzes", { subject, difficulty });
  if (start.status !== 201) throw new Error(`start failed ${start.status} ${JSON.stringify(start.data)}`);
  const id = start.data.id;
  const rows = await quizRows(id);
  for (const [i, r] of rows.slice(0, answerCount).entries()) {
    const right = Number(r.snapshot.correctIndex);
    const pick = i < rightCount ? right : (right + 1) % r.snapshot.options.length;
    const a = await call("POST", `/api/quizzes/${id}/answer`, { questionId: r.question_id, selectedIndex: pick });
    if (a.status !== 200) throw new Error(`answer failed ${a.status} ${JSON.stringify(a.data)}`);
  }
  const done = await call("POST", `/api/quizzes/${id}/complete`);
  return { id, rows, done };
}

// ---- Profile and access ----
let r = await call("POST", "/api/profiles", { name: "Tiny", username: "tiny" + username, age: 2 });
check("rejects age below 3", r.status === 400, JSON.stringify(r.data));
r = await call("POST", "/api/profiles", { name: "Big", username: "big" + username, age: 13 });
check("rejects age above 12", r.status === 400, JSON.stringify(r.data));
r = await call("POST", "/api/quizzes", { subject: "science", difficulty: "easy" });
check("quiz requires sign-in", r.status === 401);
r = await call("POST", "/api/profiles", { name: "Aarav", username, age: 9, pin: "1234" });
check("creates profile", r.status === 201, JSON.stringify(r.data));
check("new profile starts with 2 hints", (await hintsOf()) === 2);
r = await call("POST", "/api/profiles", { name: "Other", username: username.toUpperCase(), age: 10 });
check("rejects duplicate username (case-insensitive)", r.status === 409);

// ---- Subjects ----
let p = await page("/subjects");
const subjectsHtml = p.html.replace(/<!-- -->/g, "");
for (const tab of ["Learn", "Think", "Explore", "Have Fun", "Good Habits"]) {
  check(`subjects page has a "${tab}" tab`, subjectsHtml.includes(`role="tab"`) && subjectsHtml.includes(tab));
}
check("tabs are buttons, not a dropdown", !/<select/i.test(subjectsHtml));
for (const name of ["Science", "Geography", "Computer", "Mathematics", "History", "English", "Environment", "India &amp; Culture", "Money &amp; Finance", "Logical Reasoning", "General Knowledge", "Animals &amp; Nature", "Art &amp; Creativity", "Space &amp; Astronomy", "Inventions &amp; Discoveries", "Movies", "Sports", "Super Heroes", "Music &amp; Entertainment", "Health &amp; Hygiene", "Good Manners &amp; Values", "Responsibility &amp; Time", "Digital Safety"]) {
  check(`subjects page lists ${name}`, subjectsHtml.includes(name));
}
// Each subject sits in the right tab.
const panelOf = (id) => subjectsHtml.split(`id="panel-${id}"`)[1]?.split("</section>")[0] ?? "";
const expectInTab = {
  learn: ["Computer", "Mathematics", "Science", "Geography", "History", "English", "Environment", "India &amp; Culture", "Money &amp; Finance"],
  think: ["Logical Reasoning", "General Knowledge"],
  explore: ["Animals &amp; Nature", "Art &amp; Creativity", "Space &amp; Astronomy", "Inventions &amp; Discoveries"],
  fun: ["Movies", "Sports", "Super Heroes", "Music &amp; Entertainment"],
  habits: ["Health &amp; Hygiene", "Good Manners &amp; Values", "Responsibility &amp; Time", "Digital Safety"],
};
for (const [tab, names] of Object.entries(expectInTab)) {
  const panel = panelOf(tab);
  check(`${tab} tab holds ${names.join(", ")}`, names.every((n) => panel.includes(n)), panel.slice(0, 80));
}
const learnPanel = panelOf("learn");
check("Learn tab does not hold Movies or Sports", !learnPanel.includes("Movies") && !learnPanel.includes("Sports"));
const funPanel = panelOf("fun");
check("Have Fun tab does not hold Environment or Money", !funPanel.includes("Environment") && !funPanel.includes("Money &amp; Finance"));
check("subjects page offers Low / Medium / High", p.html.includes("Low") && p.html.includes("Medium") && p.html.includes("High"));
check("header shows hint count", p.html.includes("💡"));

// ---- Levels ----
r = await call("POST", "/api/quizzes", { subject: "science" });
check("a level is required to start a quiz", r.status === 400);
r = await call("POST", "/api/quizzes", { subject: "science", difficulty: "extreme" });
check("rejects an unknown level", r.status === 400);

// ---- Hints ----
const a = await call("POST", "/api/quizzes", { subject: "science", difficulty: "easy" });
check("creates Low quiz", a.status === 201);
const aRows = await quizRows(a.data.id);
check("every question matches the chosen level", aRows.every((x) => x.snapshot.difficulty === "easy"));
check("quiz has 10 questions", aRows.length === 10);
const html = (await page(`/quiz/${a.data.id}`)).html;
check("quiz page renders", html.includes("Question"));
check("hint text is not sent with the page", !aRows.some((x) => html.includes(x.snapshot.hint)));
check("correct answer is not sent with the page", !html.includes("correctIndex"));

let h = await call("POST", `/api/quizzes/${a.data.id}/hint`, { questionId: aRows[0].question_id });
check("first hint works", h.status === 200 && h.data.hint === aRows[0].snapshot.hint && h.data.hintsLeft === 1, JSON.stringify(h.data));
h = await call("POST", `/api/quizzes/${a.data.id}/hint`, { questionId: aRows[0].question_id });
check("asking again for the same question is free", h.status === 200 && h.data.hintsLeft === 1 && (await hintsOf()) === 1);
h = await call("POST", `/api/quizzes/${a.data.id}/hint`, { questionId: aRows[1].question_id });
check("second hint works", h.status === 200 && h.data.hintsLeft === 0);
h = await call("POST", `/api/quizzes/${a.data.id}/hint`, { questionId: aRows[2].question_id });
check("no hint when the balance is 0", h.status === 409 && (await hintsOf()) === 0, JSON.stringify(h.data));
const reload = (await page(`/quiz/${a.data.id}`)).html;
check("a spent hint is still visible after reload", reload.includes(aRows[0].snapshot.hint.replace(/'/g, "&#x27;")) || reload.includes(aRows[0].snapshot.hint));


// ---- Gold: 10 correct => +3 hints ----
for (const row of aRows) {
  await call("POST", `/api/quizzes/${a.data.id}/answer`, { questionId: row.question_id, selectedIndex: Number(row.snapshot.correctIndex) });
}
const replay = await call("POST", `/api/quizzes/${a.data.id}/answer`, { questionId: aRows[0].question_id, selectedIndex: (Number(aRows[0].snapshot.correctIndex) + 1) % aRows[0].snapshot.options.length });
check("answers are final", replay.data.isCorrect === true);
r = await call("POST", `/api/quizzes/${a.data.id}/complete`);
check("10/10 earns Gold and 3 hints", r.data.medal === "gold" && r.data.hintsAwarded === 3 && (await hintsOf()) === 3, JSON.stringify(r.data));
r = await call("POST", `/api/quizzes/${a.data.id}/complete`);
check("completing twice does not award twice", (await hintsOf()) === 3 && r.data.medal === "gold");
let res = await page(`/results/${a.data.id}`);
const resText = res.html.replace(/<!-- -->/g, "");
check("results page shows the medal and hints earned", resText.includes("Gold medal") && resText.includes("You earned 3 hints"), `status ${res.status}; has Gold: ${resText.includes("Gold medal")}; text: ${resText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400)}`);

// ---- Silver, Bronze, None ----
let q = await play("science", "medium", 8);
check("8/10 earns Silver and 2 hints", q.done.data.medal === "silver" && (await hintsOf()) === 5, JSON.stringify(q.done.data));
q = await play("maths", "hard", 5);
check("5/10 earns Bronze and 1 hint", q.done.data.medal === "bronze" && (await hintsOf()) === 6, JSON.stringify(q.done.data));
check("High level serves only High questions", q.rows.every((x) => x.snapshot.difficulty === "hard"));
q = await play("sports", "easy", 4);
check("4/10 earns no medal and no hints", q.done.data.medal === "none" && (await hintsOf()) === 6, JSON.stringify(q.done.data));
q = await play("movies", "medium", 9);
check("9/10 is Gold", q.done.data.medal === "gold" && (await hintsOf()) === 9);
q = await play("superheroes", "easy", 7);
check("7/10 is Silver", q.done.data.medal === "silver" && (await hintsOf()) === 11);
q = await play("sports", "medium", 6);
check("6/10 is Bronze", q.done.data.medal === "bronze" && (await hintsOf()) === 12);

// ---- Skipping ----
q = await play("computer", "easy", 6, 6);
check("finishing with 4 questions skipped works and scores only answered ones", q.done.status === 200 && q.done.data.medal === "bronze" && (await hintsOf()) === 13, JSON.stringify(q.done.data));
res = await page(`/results/${q.id}`);
const skipText = res.html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
check("results page reports skipped questions", skipText.includes("Skipped") && skipText.includes("You skipped this question"), skipText.slice(0, 300));
check("skipped questions are stored as unanswered", (await db.query("SELECT count(*) n FROM quiz_response WHERE attempt_id=$1 AND selected_index IS NULL", [q.id])).rows[0].n === "4");

// ---- Quizzes list shows what was taken ----
p = await page("/subjects");
const listText = p.html.replace(/<!-- -->/g, "");
check("levels already taken are ticked", listText.includes("already taken"));
check("a level won with a medal shows the medal", listText.includes("Medium level, already taken, Gold medal") || listText.includes("Low level, already taken, Gold medal"), "no gold label");
check("a level finished with no medal is ticked without a medal", listText.includes("Low level, already taken\""), "no plain tick");

// ---- New subjects build full quizzes at every level ----
for (const subject of ["history", "english", "logical-reasoning", "animals-nature", "art-creativity", "space-astronomy", "environment", "inventions-discoveries", "india-culture", "general-knowledge", "money-finance", "music-entertainment", "health-hygiene", "manners-values", "responsibility-time", "digital-safety"]) {
  for (const difficulty of ["easy", "medium", "hard"]) {
    const s = await call("POST", "/api/quizzes", { subject, difficulty });
    const rows = s.status === 201 ? await quizRows(s.data.id) : [];
    check(`${subject} ${difficulty} builds a 10-question quiz`, rows.length === 10 && rows.every((x) => x.snapshot.difficulty === difficulty), JSON.stringify(s.data));
    if (s.status === 201) await db.query("DELETE FROM quiz_attempt WHERE id=$1", [s.data.id]);
  }
}
check("a finished quiz links back to its own tab", (await page(`/results/${q.id}`)).html.replace(/<!-- -->/g, "").includes("/subjects?tab=learn"));

// ---- Photos ----
const topicPhotos = (await db.query("SELECT count(*) n, count(image) with_image FROM topic")).rows[0];
check("every topic has a banner photo", topicPhotos.n === topicPhotos.with_image, JSON.stringify(topicPhotos));
const missingFiles = (await db.query("SELECT image->>'path' p FROM topic WHERE image IS NOT NULL UNION SELECT image->>'path' FROM question WHERE image IS NOT NULL")).rows
  .map((r) => r.p).filter((p) => !fs.existsSync("public" + p));
check("every photo file exists on disk", missingFiles.length === 0, missingFiles.join(", "));
check("every photo carries a credit and licence", (await db.query("SELECT count(*) n FROM topic WHERE image IS NOT NULL AND (coalesce(image->>'author','')='' OR coalesce(image->>'license','')='' OR coalesce(image->>'sourceUrl','')='')")).rows[0].n === "0");
const fb = await call("POST", "/api/quizzes", { subject: "sports", difficulty: "easy" });
const fbHtml = (await page(`/quiz/${fb.data.id}`)).html;
check("quiz page shows the topic banner photo", /\/images\/topics\/sports-/.test(fbHtml));
const hidden = (await db.query("SELECT code FROM question WHERE hide_backdrop")).rows.length;
check("answer-revealing banners are switched off where needed", hidden >= 15, String(hidden));
await db.query("DELETE FROM quiz_attempt WHERE id=$1", [fb.data.id]);

// ---- Shuffling ----
const first = aRows.map((x) => x.question_id);
const again = await call("POST", "/api/quizzes", { subject: "science", difficulty: "easy" });
const second = (await quizRows(again.data.id)).map((x) => x.question_id);
check("a new attempt has a different question set or order", JSON.stringify(first) !== JSON.stringify(second));
const unseen = second.filter((id) => !first.includes(id)).length;
check("a new attempt prefers questions not seen before", unseen >= 6, `only ${unseen} new`);
const positions = new Set();
for (let i = 0; i < 6; i++) {
  const t = await call("POST", "/api/quizzes", { subject: "geography", difficulty: "easy" });
  const rows = await quizRows(t.data.id);
  rows.filter((x) => x.snapshot.type === "single_choice").forEach((x) => positions.add(x.snapshot.correctIndex));
  await db.query("DELETE FROM quiz_attempt WHERE id=$1", [t.data.id]);
}
check("answer choices are shuffled (correct answer lands in several positions)", positions.size >= 3, [...positions].join(","));

// ---- Progress ----
p = await page("/progress");
check("progress page shows medals and hints", p.html.includes("Medals won") && p.html.includes("Hints available"));

// ---- Isolation and auth ----
const mine = cookie;
cookie = "";
await call("POST", "/api/profiles", { name: "Other", username: "o" + username, age: 11 });
res = await page(`/results/${a.data.id}`);
check("other kid cannot open this result", res.status === 404);
const other = await call("POST", `/api/quizzes/${again.data.id}/hint`, { questionId: second[0] });
check("other kid cannot spend a hint on this quiz", other.status === 404);
const otherAns = await call("POST", `/api/quizzes/${again.data.id}/answer`, { questionId: second[0], selectedIndex: 0 });
check("other kid cannot answer", otherAns.status === 404);
cookie = "";
r = await call("POST", "/api/session", { username, pin: "0000" });
check("wrong PIN rejected", r.status === 401);
r = await call("POST", "/api/session", { username, pin: "1234" });
check("correct PIN accepted", r.status === 200);
const forged = await fetch(`${base}/subjects`, { headers: { cookie: "wl_session=00000000-0000-0000-0000-000000000000.forged" }, redirect: "manual" });
check("forged cookie bounced", forged.status >= 300 && forged.status < 400);

// ---- Clean up test data ----
await db.query("DELETE FROM kid_profile WHERE username LIKE '%smoke%'");
await db.end();
console.log(process.exitCode ? "\nSOME CHECKS FAILED" : "\nAll checks passed");
void mine;
