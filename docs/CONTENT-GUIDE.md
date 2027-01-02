# Content guide: adding questions

Questions live in `content/`. Each subject has `<subject>.json`, and may have extra files such as `<subject>-more.json` that use the same subject slug and topic slugs. After editing, run `npm run db:setup`. It is safe to repeat. It validates every question, inserts new ones, updates changed ones, deactivates any whose `code` was removed, and prints the number of Low, Medium and High questions per subject.

## Format

```json
{
  "code": "sci-sol-01",
  "difficulty": "easy",
  "ageMin": 8,
  "ageMax": 12,
  "type": "single_choice",
  "emoji": "🚀",
  "text": "Which planet is known as the Red Planet?",
  "options": ["Venus", "Mars", "Jupiter", "Mercury"],
  "answer": 1,
  "explanation": "Mars looks red because its soil is rich in iron oxide.",
  "hint": "Think of rust, which is reddish-brown."
}
```

| Field | Rule |
| --- | --- |
| `code` | Unique and permanent across all files. Never reuse a code for a different question. |
| `difficulty` | `easy` = **Low**, `medium` = **Medium**, `hard` = **High** in the app. |
| `ageMin`, `ageMax` | Stored for the future. Not used to filter today. Use 8 and 12. |
| `type` | `single_choice` (3 or more unique options) or `true_false` (exactly `["True", "False"]`). |
| `answer` | Zero-based index into `options`. The app shuffles the options for each quiz, so the position you choose does not matter to the child. |
| `explanation` | Required. Say why the answer is right, in words an 8 year old can follow. |
| `hint` | Required. Nudge towards the answer without giving it away. A hint costs the child one hint token, so make it useful. |
| `emoji` | Optional picture shown beside the question. |

Because choices are shuffled, never write options such as "All of the above" or "Both A and B".

## What to aim for

- At least 10 questions per level per subject, or no quiz can be built. The setup script warns below that.
- More is better. A quiz uses 10, so 15 to 20 per level gives a second attempt that is mostly new. The first 12 subjects have 20 Low, 15 Medium and 15 High. The newer 7 have 14, 13 and 13.
- Per topic, aim for 4 Low, 3 Medium and 3 High so every topic appears at every level.

## Levels

| Level | What it means |
| --- | --- |
| Low | Basic facts a child has likely met already. |
| Medium | Needs a little more knowledge or a short calculation. |
| High | Needs deeper knowledge, multiple steps, or careful reading. |

## Subjects and topics

| Subject | Topics |
| --- | --- |
| Science | Solar System, Human Body, Plants and Animals, Physics, Everyday Science |
| Geography | Earth and Continents, India, Countries and Capitals, Mountains Rivers and Deserts, Maps and Weather |
| Computer | Computer Basics, Internet and Safety, Coding and Logic, Software and Files, AI and Technology |
| Mathematics | Arithmetic, Fractions and Decimals, Shapes and Geometry, Money and Time, Patterns and Number Sense |
| Movies | Disney and Pixar, Bollywood Favourites, Hollywood Family Films, Characters and Songs, Movie Magic |
| History | Ancient Civilizations, Indian History, Freedom Struggle, Famous Personalities, Inventions and Discoveries |
| English | Word Meanings, Synonyms and Antonyms, Grammar, Spelling, Idioms and Stories |
| Logical Reasoning | Number Patterns, Shapes and Visual Patterns, Riddles, Logic Puzzles, Odd One Out and Analogies |
| Animals & Nature | Mammals, Birds and Insects, Oceans and Sea Life, Habitats and Nature, Amazing Animal Facts |
| Art & Creativity | Colours and Drawing, Famous Artists and Paintings, Music and Instruments, Dance and Crafts, Design and Creativity |
| Space & Astronomy | Planets and Moons, Stars Sun and Galaxies, Space Exploration, Astronauts and Life in Space, Sky Watching |
| Environment | Climate and Weather, Pollution, Recycling and Waste, Water and Energy, Protecting Nature |
| Inventions & Discoveries | Famous Inventors, Modern Technology, Scientific Discoveries, Everyday Inventions, Transport and Communication |
| India & Culture | Festivals, Monuments and Heritage, Food and Clothing, Languages and Traditions, National Symbols and Heritage |
| General Knowledge | World Records, Famous Landmarks, Everyday Knowledge, Fun Facts, Firsts and Awards |
| Money & Finance | Earning and Saving, Spending and Budgeting, Banks and Payments, Needs and Wants, Smart Money |
| Music & Entertainment | Instruments of the World, Music Basics, Indian Music, Composers and Songs, Entertainment and Fun |
| Super Heroes | Marvel Heroes, DC Heroes, Powers and Gadgets, Indian Superheroes, Villains and Sidekicks |
| Sports | Cricket, Football, Olympics, Indian Sports Stars, Games and Rules |

A new topic needs a `slug` and a `name`. A new subject needs its own file with `subject.slug`, `name`, `emoji`, `blurb`, `category` (`learn`, `think`, `explore` or `fun`, which decides its tab) and `order` (its position within that tab). Also add a banner photo for each topic in `content/images.json` (see below), and optionally an entry in `src/components/SubjectArt.tsx` for the subject's picture tile.

## Editing existing questions

Changing the text, options, answer or explanation raises the question's `version`. Past attempts keep their own snapshot, so old results do not change.

## Quality checklist

- One clearly correct answer. Wrong options are plausible, not silly.
- Wording suits an 8 to 12 year old. No trick questions.
- Facts are checked against a reliable source. Re-check facts that go stale: sports records and winners, recent films, and awards.
- Movies: family-friendly titles only, a mix of Bollywood and Hollywood.
- Indian context where it helps (₹, Indian geography and sport), with world coverage too.

## Review status

The 1,040 questions were drafted by the development assistant and have not had an independent fact check. Review them before real use, especially Movies, Super Heroes, Sports, History and Art, where facts and names are easy to get wrong.

## Photos

Each topic has a banner photo and a few questions have their own. See `content/images.json` and the "Photos" section of [ARCHITECTURE.md](ARCHITECTURE.md#photos).

Rules for choosing photos:

- Use only freely licensed photos, and keep the credit. The fetch script enforces the licence and writes the credit for you.
- A photo must not give away the answer. If a topic banner would, set `"hideBackdrop": true` on that question.
- No violence, weapons, or anything unsuitable for children. Check every new photo by eye before keeping it.
- Prefer scenes and objects over close-ups of people. Photos of real people, such as a footballer, are used as editorial photos with credit. If the app becomes a paid product, get legal advice about using people's likenesses.
