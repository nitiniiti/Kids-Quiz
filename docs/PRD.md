# Kids Quiz MVP: Product Requirements

## 1. Goal

A personalised quiz product for ages 3 to 12. A child picks a subject and a level, takes a quiz, gets instant feedback, and receives a report explaining strengths and gaps. Medals and hints reward good results. Results are stored so later quizzes adapt.

Positioning: a personal learning companion, not an exam.

## 2. In scope

| Area | Requirement |
| --- | --- |
| Profile | Name (required), age (required), username (required, unique, case-insensitive), date of birth (optional), avatar, optional 4-digit PIN. |
| Age | If date of birth is given, age is computed from it on every read. Otherwise the stored age is used and `age_updated_at` records when it was set. Age must be 3 to 12. The question bank is written for ages 8 to 12 (see section 10). |
| Subjects | 23 subjects in five groups, shown as tabs on the Quizzes page. **Learn**: Computer, Mathematics, Science, Geography, History, English, Environment, India & Culture, Money & Finance. **Think**: Logical Reasoning, General Knowledge. **Explore**: Animals & Nature, Art & Creativity, Space & Astronomy, Inventions & Discoveries. **Have Fun**: Movies, Sports, Super Heroes, Music & Entertainment. **Good Habits**: Health & Hygiene, Good Manners & Values, Responsibility & Time, Digital Safety. |
| Photos | Every topic has a banner photo above its questions, and some questions have their own photo. Photos are real, freely licensed photographs with a credit line and a Photo credits page. A banner is hidden on a question where it would give away the answer. |
| Levels | The child picks **Low**, **Medium** or **High** for each quiz. Only questions of that level are asked. Age sets the suggested level: 3-9 start on Low, 10-12 on Medium. Any child can pick any level. |
| Quiz | 10 questions, one at a time, no time limit, instant feedback with an explanation. |
| Variety | Each attempt draws a fresh random set, favouring questions the child has not seen. Question order is shuffled and so are the answer choices (true/false keeps its order). |
| Question types | Single choice and true/false. |
| Medals | Gold: 9 or more correct. Silver: 7 or more. Bronze: 5 or more. No medal: below 5. |
| Hints | Each child has one hint balance across all subjects. It starts at 2. Showing a hint costs 1. Finishing a quiz adds hints: Gold +3, Silver +2, Bronze +1, none +0. |
| Results | Medal, score out of 100, counts, per-topic breakdown, strengths, improvements, next mission, review of wrong answers. |
| Progress | Quizzes finished, accuracy, medal counts, hints available, per-subject average and best medal, per-topic status, quiz history with level and medal. |
| Install | The site is an installable web app (PWA). It has a manifest, home-screen icons, an install banner on Android, and an "Add to Home Screen" hint on iPhone. Offline, a short "You're offline" page is shown. Quizzes still need the internet. |

## 3. Out of scope (later)

Guardian accounts and parent dashboard, admin portal for content, matching/ordering questions, XP and badges beyond medals, AI-generated questions, multiple languages, ages above 12, content written for ages 3 to 7, data export and deletion UI.

## 4. User journey

1. **Home**: sign in with username (+ PIN) or "Create my profile".
2. **Create profile**: avatar, name, username, age or birthday, optional PIN. Signs the child in.
3. **Subjects**: a row of five tabs (Learn, Think, Explore, Have Fun, Good Habits). The chosen tab shows its subjects as cards, each with a picture tile and a Low / Medium / High selector (the suggested level is preselected) and "Start quiz". A level the child has already finished shows a tick, plus the best medal won at that level (Gold, Silver or Bronze). A level finished with no medal shows only the tick. Levels not taken look unchanged. The header always shows the hint balance.
4. **Quiz**: progress bar, question, choices. "Use a hint (N left)" shows the hint and spends one. At 0 hints the button is replaced by a note on how to earn more. After choosing, the answer is locked, the correct choice is highlighted, and an explanation appears. **Previous**, **Next** and **Skip** buttons let the child move around, and a row of numbered dots jumps to any question (green correct, red wrong, white not answered). A skipped question can be answered later. Finishing with unanswered questions asks for confirmation; those questions score no points and are shown as "Skipped" in the results. Answered questions cannot be changed.
5. **Results**: medal, hints earned, score, topic bars, strengths, improvements, next mission, wrong-answer review, and buttons to play again, try the next level up, or (after no medal) the level below.
6. **Progress**: accumulated view across quizzes.

An unfinished quiz for the same subject and level is resumed for 24 hours. Hints already spent on its questions stay visible.

## 5. Scoring and medals

```
accuracy = correct answers / attempted questions x 100
```

| Correct out of 10 | Medal | Hints earned |
| --- | --- | --- |
| 9 or 10 | Gold | 3 |
| 7 or 8 | Silver | 2 |
| 5 or 6 | Bronze | 1 |
| 0 to 4 | None | 0 |

Rewards are given once per quiz, when it is completed. Response time never affects the score.

Accuracy labels (for the current quiz, not the child): 85+ Excellent, 70-84 Good, 50-69 Developing, below 50 Needs more practice.

## 6. Content

23 subjects with 5 topics each and 1,040 questions. The 12 first subjects have 50 questions (20 Low, 15 Medium, 15 High). The 7 newer subjects (Space & Astronomy, Environment, Inventions & Discoveries, India & Culture, General Knowledge, Money & Finance, Music & Entertainment) have 40 each (14 Low, 13 Medium, 13 High). Each subject has 20 Low, 15 Medium and 15 High questions (at least 10 per level are needed to build a quiz). See [CONTENT-GUIDE.md](CONTENT-GUIDE.md).

Movies mixes Bollywood and Hollywood and sticks to family-friendly titles.

## 7. Improvement engine

Defined in [ARCHITECTURE.md](ARCHITECTURE.md#quiz-selection).

- Topic accuracy uses the child's most recent 12 answers in that topic (any level).
- A topic needs 4 answers before it is judged. Below that it shows "Not enough data".
- Weak topics get more questions in the next quiz.
- The "next mission" suggests moving up a level after Gold, and down a level after no medal.

## 8. Acceptance criteria

- [x] Profile validation covers age range, duplicate username and PIN format.
- [x] Twenty-three subjects in five tabs, each able to produce a 10-question quiz at each of the three levels.
- [x] Every subject sits in the tab it belongs to, and tabs are buttons, not a dropdown.
- [x] The chosen level controls which questions appear.
- [x] Each attempt differs from the last, preferring unseen questions, with shuffled order and answer choices.
- [x] Medal thresholds and hint rewards match section 5, and are granted only once per quiz.
- [x] A new profile has 2 hints. A hint costs 1, repeating a hint on the same question is free, and no hint can be used at 0.
- [x] Hint text and correct answers are not sent to the browser before they are earned or answered.
- [x] A child cannot read, answer or spend hints on another child's quiz.

Verification: `npm test` (engine) and `node scripts/smoke.mjs` (end to end, against the running app).

## 9. Backlog

**Next**
1. Guardian account, several profiles per account, consent record.
2. Parent dashboard: accuracy by subject and topic, trends, wrong-answer review.
3. Matching and ordering questions.
4. Admin portal for questions.
5. Grow the bank (more questions per topic and level).
6. Rate limiting on sign-in.
7. Optional: cap on hints, daily free hint.

**Later**
AI-assisted question drafting with human approval, more subjects and ages, multiple languages, data export and deletion.

## 10. Open decisions

- Content for ages 3 to 7. Profiles can be created from age 3, but every question is written for ages 8 to 12 and needs reading skills. Younger children need their own simpler questions (picture-based, fewer words, read-aloud) before this is useful to them.
- Product name: Kids Quiz (renamed from the working name WonderLearn).
- Whether hints should have a maximum balance.
- Image assets for questions (emoji only for now).
- Fact-check of the question bank by a reviewer before real use.
