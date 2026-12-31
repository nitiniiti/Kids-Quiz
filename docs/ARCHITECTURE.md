# Architecture

A single Next.js app (modular monolith). Pages are server components that read from PostgreSQL. The quiz player and forms are client components that call route handlers under `/api`.

## Code layout

```
content/*.json          Question bank (<subject>.json, optional <subject>-more.json)
db/schema.sql           Idempotent schema and migrations
scripts/setup-db.ts     Applies schema, validates and upserts content, reports counts per level
scripts/create-db.mjs   Creates the wonderlearn database if missing
scripts/smoke.mjs       End-to-end check against a running server
src/lib/engine.ts       Pure logic: scoring, medals, hints, selection, shuffling, report (unit tested)
src/lib/quiz-service.ts Database operations for quizzes, answers, hints, reports, progress
src/lib/auth.ts         Signed-cookie session, PIN hashing, current kid
src/lib/validation.ts   Zod schemas for input
src/lib/api.ts          Error-to-JSON wrapper for route handlers
src/app/api/**          REST endpoints
src/app/**/page.tsx     Screens
src/components/**       Client components
```

## Data model

```
subject 1--* topic 1--* question
kid_profile 1--* quiz_attempt 1--* quiz_response *--1 question
```

| Table | Notes |
| --- | --- |
| `subject` | slug, name, emoji, blurb, **`category`** (`learn`, `think`, `explore`, `fun`) and **`sort_order`**. Only subjects with at least one active question are listed. |
| `topic` | belongs to a subject. `image` (JSONB) holds the banner photo and its credit. |
| `question` | `code` is a stable key from the content files. `version` increases when text, options, answer or explanation change. `difficulty` is `easy`, `medium` or `hard` (shown as Low, Medium, High). Inactive questions are kept for history. `age_min` and `age_max` are stored but do not filter. |
| `kid_profile` | name, unique `lower(username)`, `age_years`, `age_updated_at`, optional `date_of_birth`, avatar, optional `pin_hash`, **`hints_available`** (default 2, never negative), nullable `guardian_id` reserved for later |
| `quiz_attempt` | kid, subject, **`difficulty`**, `age_at_attempt`, totals, `score`, **`medal`**, **`hints_awarded`**, `started_at`, `completed_at` (null while in progress) |
| `quiz_response` | one row per question in an attempt. `snapshot` (JSONB) freezes the text, **shuffled** options, the correct index for that shuffle, explanation, hint and topic name. Also selected index, correctness, `hint_used`, seconds taken. |

There is no separate topic progress table. Topic accuracy is computed from `quiz_response` over a recent window.

## Quiz selection

Implemented in `engine.ts` (`pickQuestions`, `allocate`, `shuffleOptions`), fed by `quiz-service.ts`.

1. **Candidates**: active questions in the chosen subject at the chosen level. Age is not used as a filter.
2. **Topic stats**: for each topic, the child's last 12 answered questions in that subject.
3. **Weights**: `1 + (1 - accuracy) x 1.5`, from 1.0 (all correct) to 2.5 (all wrong). Fewer than 4 answers gives a neutral 1.2.
4. **Allocation**: every topic gets one question first. The rest go one at a time to the topic furthest below its weighted fair share, never more than the topic can supply.
5. **Within a topic**: never-seen questions first, then least recently seen. Ties are random.
6. **Order**: the final list is shuffled. For single-choice questions the answer choices are shuffled too, and the correct index is remapped before saving. True/false keeps its order.

Because the pool is 15 to 20 questions per level and each quiz uses 10, a child sees mostly new questions on a second attempt and repeats only after the pool is used up.

## Medals and hints

- `medalFor(correct)`: 9+ gold, 7+ silver, 5+ bronze, otherwise none.
- Reward: gold 3, silver 2, bronze 1, none 0 hints.
- `completeQuiz` runs in one transaction. The update to the attempt has `WHERE completed_at IS NULL`, and the hint balance is only increased when that update changed a row. Completing twice cannot award twice.
- `spendHint` locks the question's response row, rejects answered questions, returns the hint free of charge if it was already used, and otherwise runs `UPDATE kid_profile SET hints_available = hints_available - 1 WHERE hints_available > 0`. The check and the decrement are one statement, so two quick clicks cannot go below zero.
- Hint text is stored only in the snapshot and is sent to the browser only after a hint is spent. A reloaded quiz receives the hint text for questions where a hint was already used.

## API

All endpoints return JSON. Errors look like `{ "error": "message", "fieldErrors": { "field": "message" } }`. Authentication is a signed httpOnly cookie.

| Method and path | Body | Result |
| --- | --- | --- |
| `POST /api/profiles` | `name, username, age or dateOfBirth, avatar, pin?` | 201 `{id}`, signs in. 400 validation, 409 username taken. |
| `POST /api/session` | `username, pin?` | 200, signs in. 401 on unknown user or wrong PIN (same message). |
| `DELETE /api/session` | | Signs out. |
| `POST /api/quizzes` | `subject` (slug), `difficulty` (`easy`, `medium`, `hard`) | 201 `{id}`. Returns the unfinished quiz for that subject and level if one was started within 24 hours. |
| `POST /api/quizzes/{id}/hint` | `questionId` | `{hint, hintsLeft}`. 409 if no hints are left or the question is already answered. |
| `POST /api/quizzes/{id}/answer` | `questionId, selectedIndex, timeTakenSeconds?` | `{isCorrect, correctIndex, explanation}`. Answers are final. |
| `POST /api/quizzes/{id}/complete` | | `{medal, hintsAwarded}`. Unanswered (skipped) questions score no points and do not block finishing. Skipped questions are left out of the topic-accuracy history used to pick later quizzes. |

Pages: `/`, `/profile/new`, `/subjects`, `/quiz/{id}`, `/results/{id}`, `/progress`.

Every quiz lookup is scoped by `kid_id`, so another child's quiz returns 404.

## Decisions

- **Next.js instead of NestJS**: one deployable and one language. Services are plain modules.
- **`pg` without an ORM**: few, explicit queries.
- **Question bank in JSON files, loaded into the database**: content is reviewable in git. `setup-db` validates answer indexes, option counts, duplicates, and required explanations and hints. It warns if any subject has fewer than 10 questions at a level.
- **Server-side evaluation**: the quiz page ships question text and options only.
- **Level chosen by the child**: replaces the earlier automatic difficulty. The weak-topic weighting still adapts which topics appear.
- **One hint balance per child**, not per subject.

## Subject tabs

`src/lib/categories.ts` defines the four groups. Each subject file in `content/` sets `category` and `order`. `setup-db` stores them. The Quizzes page loads all subjects, groups them, and `SubjectBrowser` renders tab buttons (ARIA tabs with arrow-key support). All four panels are in the page and inactive ones are hidden. The chosen tab is kept in the address (`?tab=think`), so reloading, going Back, and "Pick another subject" on the results page return to the same tab.

## Subject pictures

`SubjectArt` draws a gradient tile with emoji for each subject, so every subject has art with no extra files. To use a real illustration instead (for example one made with an image generator), save it as `public/images/subjects/<subject-slug>.webp` (or .png or .jpg). The page checks for the file and shows it in place of the drawn tile. Square pictures of about 256 by 256 pixels work best.

## Photos

- `content/images.json` lists a photo for every topic and for chosen questions. An entry has either `search` (words to look up on Wikimedia Commons) or `file` (an exact Commons file). `match` narrows a search to one file name.
- `node scripts/fetch-images.mjs` downloads each photo into `public/images/` and writes the licence details to `content/images.lock.json`. It accepts only public domain, CC0, CC BY and CC BY-SA photos. `--dry` lists candidates without downloading, `--only=key` fetches one entry, and `--refresh` fetches everything again.
- `setup-db` copies the credits into `topic.image` and `question.image`. At quiz creation the banner and question photo are copied into the question snapshot.
- The app serves the saved files, so a phone never contacts Wikimedia.
- `hideBackdrop: true` on a question hides the topic banner for that question when the photo would reveal the answer (for example a tiger banner on "What is India's national animal?").
- The page `/credits` lists every photo with author, licence and a link to its source.

Search results are not checked for quality by the script. Look at each new photo before keeping it: the first match can be the wrong subject or unsuitable for children.
