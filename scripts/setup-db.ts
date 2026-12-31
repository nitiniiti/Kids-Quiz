import { config } from "dotenv";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";

config({ path: ".env.local" });

type QuestionFile = {
  subject: { slug: string; name: string; emoji: string; blurb: string; category?: string; order?: number };
  topics: {
    slug: string;
    name: string;
    questions: {
      code: string;
      difficulty: "easy" | "medium" | "hard";
      ageMin: number;
      ageMax: number;
      type: "single_choice" | "true_false";
      text: string;
      options: string[];
      answer: number;
      explanation: string;
      hint: string;
      emoji?: string;
      /** Hide the topic banner photo for this question because it would give the answer away. */
      hideBackdrop?: boolean;
    }[];
  }[];
};

function validate(file: string, data: QuestionFile) {
  for (const topic of data.topics) {
    for (const q of topic.questions) {
      const where = `${file}: ${q.code}`;
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
        throw new Error(`${where}: answer index is out of range`);
      }
      if (q.type === "true_false" && q.options.length !== 2) throw new Error(`${where}: true_false needs 2 options`);
      if (q.type === "single_choice" && q.options.length < 3) throw new Error(`${where}: single_choice needs 3+ options`);
      if (!q.explanation || !q.hint) throw new Error(`${where}: explanation and hint are required`);
      if (new Set(q.options).size !== q.options.length) throw new Error(`${where}: options must be unique`);
    }
  }
}

type PhotoCredit = { path: string; alt: string; title: string; author: string; license: string; licenseUrl: string; sourceUrl: string };

/** Photos downloaded by scripts/fetch-images.mjs. Missing file means the app runs without photos. */
function loadPhotos(): Record<string, PhotoCredit> {
  if (!existsSync("content/images.lock.json")) return {};
  return JSON.parse(readFileSync("content/images.lock.json", "utf8").replace(/^\uFEFF/, ""));
}

async function main() {
  const photos = loadPhotos();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  const pool = new pg.Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    await client.query(readFileSync("db/schema.sql", "utf8").replace(/^\uFEFF/, ""));

    const dir = "content";
    const seenCodes: string[] = [];
    let count = 0;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("images"))) {
      const data = JSON.parse(readFileSync(path.join(dir, file), "utf8").replace(/^\uFEFF/, "")) as QuestionFile;
      validate(file, data);
      await client.query("BEGIN");
      const s = data.subject;
      const sub = await client.query(
        `INSERT INTO subject (slug, name, emoji, blurb, category, sort_order) VALUES ($1,$2,$3,$4,COALESCE($5,'learn'),COALESCE($6,0))
         ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, emoji=EXCLUDED.emoji, blurb=EXCLUDED.blurb,
           category=COALESCE($5, subject.category), sort_order=COALESCE($6, subject.sort_order)
         RETURNING id`,
        [s.slug, s.name, s.emoji, s.blurb, s.category ?? null, s.order ?? null],
      );
      const subjectId = sub.rows[0].id as number;
      for (const t of data.topics) {
        const top = await client.query(
          `INSERT INTO topic (subject_id, slug, name, image) VALUES ($1,$2,$3,$4::jsonb)
           ON CONFLICT (subject_id, slug) DO UPDATE SET name=EXCLUDED.name, image=EXCLUDED.image RETURNING id`,
          [subjectId, t.slug, t.name, photos[`${s.slug}/${t.slug}`] ? JSON.stringify(photos[`${s.slug}/${t.slug}`]) : null],
        );
        const topicId = top.rows[0].id as number;
        for (const q of t.questions) {
          if (seenCodes.includes(q.code)) throw new Error(`${file}: duplicate question code ${q.code}`);
          seenCodes.push(q.code);
          await client.query(
            `INSERT INTO question
               (code, subject_id, topic_id, age_min, age_max, difficulty, question_type,
                question_text, options, correct_index, explanation, hint, emoji, is_active, image, hide_backdrop)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,TRUE,$14::jsonb,$15)
             ON CONFLICT (code) DO UPDATE SET
               version = CASE WHEN question.question_text IS DISTINCT FROM EXCLUDED.question_text
                                OR question.options IS DISTINCT FROM EXCLUDED.options
                                OR question.correct_index IS DISTINCT FROM EXCLUDED.correct_index
                                OR question.explanation IS DISTINCT FROM EXCLUDED.explanation
                              THEN question.version + 1 ELSE question.version END,
               subject_id=EXCLUDED.subject_id, topic_id=EXCLUDED.topic_id,
               age_min=EXCLUDED.age_min, age_max=EXCLUDED.age_max, difficulty=EXCLUDED.difficulty,
               question_type=EXCLUDED.question_type, question_text=EXCLUDED.question_text,
               options=EXCLUDED.options, correct_index=EXCLUDED.correct_index,
               explanation=EXCLUDED.explanation, hint=EXCLUDED.hint, emoji=EXCLUDED.emoji, is_active=TRUE,
               image=EXCLUDED.image, hide_backdrop=EXCLUDED.hide_backdrop`,
            [q.code, subjectId, topicId, q.ageMin, q.ageMax, q.difficulty, q.type, q.text,
            JSON.stringify(q.options), q.answer, q.explanation, q.hint, q.emoji ?? null,
             photos[q.code] ? JSON.stringify(photos[q.code]) : null, q.hideBackdrop ?? false],
          );
          count++;
        }
      }
      await client.query("COMMIT");
    }
    // Questions removed from the content files stop being served but stay for history.
    await client.query("UPDATE question SET is_active = FALSE WHERE NOT (code = ANY($1::text[]))", [seenCodes]);

    // Every subject needs at least one full quiz (10 questions) at every level.
    const counts = await client.query<{ name: string; difficulty: string; n: string }>(
      `SELECT s.name, q.difficulty, count(*) AS n
         FROM question q JOIN subject s ON s.id = q.subject_id
        WHERE q.is_active GROUP BY s.name, q.difficulty ORDER BY s.name, q.difficulty`,
    );
    const table = new Map<string, Record<string, number>>();
    for (const r of counts.rows) table.set(r.name, { ...(table.get(r.name) ?? {}), [r.difficulty]: Number(r.n) });
    const problems: string[] = [];
    for (const [name, levels] of table) {
      const low = levels.easy ?? 0, med = levels.medium ?? 0, high = levels.hard ?? 0;
      console.log(`${name.padEnd(14)} total ${low + med + high}  (Low ${low}, Medium ${med}, High ${high})`);
      for (const [level, n] of [["Low", low], ["Medium", med], ["High", high]] as const) {
        if (n < 10) problems.push(`${name} has only ${n} ${level} questions. At least 10 are needed.`);
      }
    }
    if (problems.length) console.warn("WARNING:\n  " + problems.join("\n  "));
    console.log(`Database ready. ${count} questions loaded.`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => { });
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
