-- Kids Quiz MVP schema. Idempotent: safe to run repeatedly.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS subject (
  id         SERIAL PRIMARY KEY,
  slug       TEXT UNIQUE NOT NULL,
  name       TEXT NOT NULL,
  emoji      TEXT NOT NULL,
  blurb      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS topic (
  id         SERIAL PRIMARY KEY,
  subject_id INT NOT NULL REFERENCES subject(id),
  slug       TEXT NOT NULL,
  name       TEXT NOT NULL,
  UNIQUE (subject_id, slug)
);

CREATE TABLE IF NOT EXISTS question (
  id            SERIAL PRIMARY KEY,
  code          TEXT UNIQUE NOT NULL,            -- stable key from content files
  version       INT NOT NULL DEFAULT 1,
  subject_id    INT NOT NULL REFERENCES subject(id),
  topic_id      INT NOT NULL REFERENCES topic(id),
  age_min       SMALLINT NOT NULL,
  age_max       SMALLINT NOT NULL,
  difficulty    TEXT NOT NULL CHECK (difficulty IN ('easy','medium','hard')),
  question_type TEXT NOT NULL CHECK (question_type IN ('single_choice','true_false')),
  question_text TEXT NOT NULL,
  options       JSONB NOT NULL,                  -- ["A","B","C","D"]
  correct_index SMALLINT NOT NULL,
  explanation   TEXT NOT NULL,
  hint          TEXT NOT NULL,
  emoji         TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS question_pick_idx ON question (subject_id, topic_id, difficulty) WHERE is_active;

CREATE TABLE IF NOT EXISTS kid_profile (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guardian_id       UUID,                        -- reserved for parent accounts (release 2)
  name              TEXT NOT NULL,
  username          TEXT NOT NULL,
  age_years         SMALLINT NOT NULL,
  age_updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  date_of_birth     DATE,
  avatar            TEXT NOT NULL DEFAULT '🧑‍🚀',
  pin_hash          TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS kid_profile_username_uq ON kid_profile (lower(username));

CREATE TABLE IF NOT EXISTS quiz_attempt (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kid_id           UUID NOT NULL REFERENCES kid_profile(id) ON DELETE CASCADE,
  subject_id       INT NOT NULL REFERENCES subject(id),
  age_at_attempt   SMALLINT NOT NULL,
  total_questions  INT NOT NULL,
  correct_answers  INT NOT NULL DEFAULT 0,
  score            NUMERIC(5,2),
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS quiz_attempt_kid_idx ON quiz_attempt (kid_id, started_at DESC);

-- One row per question in an attempt. Holds a snapshot so edits to the question bank never alter history.
CREATE TABLE IF NOT EXISTS quiz_response (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id       UUID NOT NULL REFERENCES quiz_attempt(id) ON DELETE CASCADE,
  position         SMALLINT NOT NULL,
  question_id      INT NOT NULL REFERENCES question(id),
  topic_id         INT NOT NULL REFERENCES topic(id),
  question_version INT NOT NULL,
  snapshot         JSONB NOT NULL,               -- text, options, correct_index, explanation
  selected_index   SMALLINT,
  is_correct       BOOLEAN,
  hint_used        BOOLEAN NOT NULL DEFAULT FALSE,
  time_taken_seconds INT,
  answered_at      TIMESTAMPTZ,
  UNIQUE (attempt_id, position),
  UNIQUE (attempt_id, question_id)
);
CREATE INDEX IF NOT EXISTS quiz_response_topic_idx ON quiz_response (topic_id, answered_at DESC);

-- ---- Release 1.1: difficulty levels, medals, hints (idempotent migrations) ----
ALTER TABLE kid_profile ADD COLUMN IF NOT EXISTS hints_available INT NOT NULL DEFAULT 2 CHECK (hints_available >= 0);

ALTER TABLE quiz_attempt ADD COLUMN IF NOT EXISTS difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard'));
ALTER TABLE quiz_attempt ADD COLUMN IF NOT EXISTS medal TEXT CHECK (medal IN ('gold','silver','bronze','none'));
ALTER TABLE quiz_attempt ADD COLUMN IF NOT EXISTS hints_awarded INT NOT NULL DEFAULT 0;

-- Medals for quizzes finished before medals existed (no hints are granted retroactively).
UPDATE quiz_attempt SET medal = CASE
    WHEN correct_answers >= 9 THEN 'gold'
    WHEN correct_answers >= 7 THEN 'silver'
    WHEN correct_answers >= 5 THEN 'bronze'
    ELSE 'none' END
  WHERE completed_at IS NOT NULL AND medal IS NULL;

-- ---- Release 1.2: photos (idempotent) ----
-- image: {path, alt, title, author, license, licenseUrl, sourceUrl}
ALTER TABLE topic ADD COLUMN IF NOT EXISTS image JSONB;
ALTER TABLE question ADD COLUMN IF NOT EXISTS image JSONB;
-- When true, the topic banner is not shown for this question because it would give the answer away.
ALTER TABLE question ADD COLUMN IF NOT EXISTS hide_backdrop BOOLEAN NOT NULL DEFAULT FALSE;

-- ---- Release 1.3: subject categories (Learn / Think / Explore / Have Fun) ----
ALTER TABLE subject ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'learn' CHECK (category IN ('learn','think','explore','fun'));
ALTER TABLE subject ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

-- ---- Release 1.4: Good Habits category ----
ALTER TABLE subject DROP CONSTRAINT IF EXISTS subject_category_check;
ALTER TABLE subject ADD CONSTRAINT subject_category_check CHECK (category IN ('learn','think','explore','fun','habits'));
