# Lexora — Architecture and Development Roadmap

_Last revised: 2026-11-20_

**Project goal:** build a personal multilingual dictionary for saving, organizing, and learning words and phrases, with support for spaced repetition, themed sets, and automatic word entry.

**Current stage:** Phase 1 — choose an authentication approach, then design the first tables.

---

## 1. Architecture

Lexora is built around four layers. The first three are part of the MVP; the fourth is a future direction.

### A. Personal Dictionary (Personal Entries)

Entries belong to the user. They can change the translation, notes, and examples without affecting other users.

- One entry = a word or phrase + a translation.
- Part of speech, notes, examples, favorite, date added.
- An entry is tied to a language pair (even while there is only one pair).

### B. Learning Progress

Stored **separately from the entry's content**.

- Current review state: when the next review is due, the interval, etc.
- Review log (append-only): every answer, grade, direction, and time.
- Learning statuses (New, Learning, Mature…) are **computed** from the review state, not stored separately.
- Appears only in Phase 3. Until then, entries have no progress fields at all.

### C. Organization (Word Sets)

- A single "word set" entity with a `type` field:
  - **Unit** — a themed set, e.g. words from a lesson or a Workbook;
  - **custom list** — Difficult Words, Interview Preparation, etc.
- Many-to-many relationship: one word can belong to several sets.
- A set's progress is computed from the progress of its words.

### D. Dictionary Sources (future, Phase 6)

- A cache of data from an external Dictionary API: definitions, transcription, examples.
- A personal entry can **optionally** reference this data.
- We design the structure only after choosing an API: the schema depends on what exactly it returns.

---

## 2. Database Entities

| Entity                     | Purpose                                                                           | When it appears    |
| -------------------------- | --------------------------------------------------------------------------------- | ------------------ |
| users, sessions, …         | Users and sessions (structure is determined by the auth approach)                 | Phase 1            |
| entries _(working name)_   | Personal dictionary entries                                                       | Phase 2            |
| review state               | Current state for the algorithm (where exactly to store it is a Phase 3 decision) | Phase 3            |
| review_logs                | Review log                                                                        | Phase 3            |
| word_sets _(working name)_ | Units and custom lists (`type` field)                                             | Phase 4            |
| word_set_entries           | Links between entries and sets                                                    | Phase 4            |
| languages / learning_pairs | Language pairs                                                                    | Decided in Phase 2 |
| dictionary\_\*             | Dictionary data cache                                                             | Phase 6            |

Tables are created when a specific feature needs them, not in advance. The schema evolves through migrations.

---

## 3. Decisions Made

1. **Entries belong to the user.** We are not building a global `words → meanings → translations` system.
   _Why:_ manual entry must stay simple; global data needs an owner and moderation.

2. **One entry = word + translation.** The EN → UA, UA → EN, and Random directions are a practice setting, not separate cards.
   Independent per-direction progress is an open question for Phase 3.
   _Why:_ keep the MVP simple; Phase 2 has no progress fields, so the decision isn't needed yet.

3. **Units and custom lists are one entity with a `type` field.**
   _Why:_ same shape and behavior; no need to duplicate the join table and queries; the type is easy to change.

4. **Authentication from the very start (Phase 1), via Better Auth.**
   _Why:_ every server function is written with a session check from day one; the `users` table and the type of its `id` determine all foreign keys.
   Better Auth, because Lexora's main learning value lies in data modeling, the review algorithm, and data flow, while authentication is easy to get wrong without noticing.

5. **Learning statuses and set progress are computed, not stored.**
   _Why:_ stored copies drift out of sync with the data they are derived from.

6. **The schema grows with the features (vertical slices).** We don't design the whole DB up front.
   _Why:_ tables designed before the feature is written almost always end up needing rework.

---

## 4. Roadmap

### ✅ Phase 0 — Setup (done)

- [x] Created the Lexora project.
- [x] Set up the basic UI.
- [x] Implemented mock CRUD for words.
- [x] Implemented search and Favorites on mock data.
- [x] Created the base components WordDialog, WordRow, UnitCard.
- [x] Started PostgreSQL in Docker.
- [x] Connected Drizzle ORM; created `drizzle.config.ts` and `src/db/index.ts`.
- [x] Verified the PostgreSQL connection via a Server Function.

---

### Phase 1 — Foundation: DB + Authentication

**Decisions before starting:**

- [x] Choose the approach: **Better Auth** (Drizzle adapter + TanStack Start integration).
- [ ] Decide on the user `id` type — it will end up in every foreign key (Better Auth defaults to `text`).
- [ ] Decide on a naming convention for tables and columns (singular / plural, snake_case) — the auth tables will be the first ones.

**Tasks:**

- [ ] Add `dbCredentials` to `drizzle.config.ts` (needed for `drizzle-kit migrate` and `studio`).
- [ ] Set up the `drizzle-kit generate` + `migrate` workflow (not `push` — read the generated SQL).
- [ ] Create the auth tables in the first migration.
- [ ] Sign-up and sign-in: email + password or a single OAuth provider.
      No email verification, password reset, or roles.
- [ ] Protect the `(dashboard)`, `session`, and `study` routes: redirect unauthenticated users to the sign-in page.
- [ ] A helper for getting the current user in server functions.
- [ ] Remove the test `testDB` from the dashboard loader.
- [ ] Agree on where server code lives (currently `src/utils/` next to `src/lib/`).

**Rules in effect from this point on:**

- `userId` is taken **only from the session** on the server, never from server function input.
- Every query is filtered by `user_id`.

**Outcome:** a user can sign up and sign in; the server knows who is making the request.

---

### Phase 2 — Core Vocabulary

Each item is a full vertical slice: table → server function → UI.

**Decisions before starting:**

- [ ] Translation — a single text string or a list of variants?
      (Depends on how answers will be checked in Phase 3.)
- [ ] Duplicates: can there be two entries with the same word (`bank — банк` / `bank — берег`)?
      What counts as a true duplicate: the same word and translation? Case-insensitive?
- [ ] How does an entry know its language pair: a separate pairs table or language codes on the entry?
- [ ] Data flow: loaders only, or loaders + react-query?
      How to refresh data after mutations: `router.invalidate()` or `invalidateQueries`?

**Tasks:**

- [ ] Design the entries table: columns, types, nullable, foreign keys with `on delete`, unique constraints, indexes.
      **No progress fields** (`status`, `due_at`, `interval`, etc.).
- [ ] View the dictionary with real data.
- [ ] Create an entry.
- [ ] Edit and delete.
- [ ] Validate server function input (e.g. with zod).
- [ ] Search and filtering at the DB level.
- [ ] Favorites.
- [ ] Status badge in the dictionary: show "New" for now, or hide it.
- [ ] Remove the mock data from the dictionary.

**Outcome:** the dictionary works with a specific user's real data.

---

### Phase 3 — Review System

**Decisions before starting:**

- [ ] Is progress shared per entry or separate for each direction?
      If shared + Random: a grade means different things depending on the direction (recognizing a word is easier than recalling it). Decide this deliberately.
- [ ] Where to store the review state: columns on the entry or a separate table?
      Compare what a migration to per-direction progress would look like in both options.
- [ ] Answer checking: self-assessment (flip the card and grade it) or typing the answer with automatic checking?

**Tasks:**

- [ ] Review log: every answer with its grade, **direction**, and time — starting from the very first review.
- [ ] The SM-2 algorithm as a pure function `(state, grade, now) → new state`.
- [ ] The first tests in the project (Vitest) — for the algorithm.
- [ ] Direction selection: EN → UA, UA → EN, Random.
- [ ] Review queue: which words need to be reviewed today.
- [ ] Connect the current session and flashcard UI to real data.
- [ ] Learning statuses are computed from the review state.

**Outcome:** Lexora becomes not just a dictionary but a learning tool.

---

### Phase 4 — Units & Collections

**Decisions before starting:**

- [ ] The name of the table and of the `type` values (to avoid `collection.type === "collection"`).
- [ ] Does word order within a set matter (`position`), or is the date added enough?
- [ ] Deleting a set removes only the links, not the words themselves — confirm this is the expected behavior.

**Tasks:**

- [ ] A sets table with a `type` field, and a join table.
- [ ] Create, edit, and delete sets.
- [ ] Add a word to one or more sets.
- [ ] Check that **both the word and the set** belong to the current user
      (a foreign key only checks that the row exists, not who owns it).
- [ ] View words by set; filter the dictionary by set.
- [ ] Review within a set.
- [ ] Set progress is computed; remove the `locked` status from the UI.
- [ ] Unit-only fields (lesson number, date) — add them only when they are actually needed.

**Outcome:** the user organizes their dictionary themselves.

---

### Phase 5 — Statistics

- [ ] Dashboard (StatsCards, ProgressChart) on real data from the review log.
- [ ] Progress by set.
- [ ] Activity by day / day streak.

**Outcome:** the user sees their real learning progress.

---

### Phase 6 — Dictionary Integration

- [ ] Research the available APIs:
  - dictionaryapi.dev — English only, definitions without translations;
  - Wiktionary dumps from kaikki.org — include translations;
  - paid translation APIs.
- [ ] Choose a data source.
- [ ] Design the dictionary data cache — once it is known what the API returns.
- [ ] Optional reference from a personal entry to dictionary data.
- [ ] Definitions, part of speech, transcription, pronunciation, examples.
- [ ] The user picks the right meaning when adding a word.
- [ ] API keys — server-side only.

**Outcome:** cards are enriched with dictionary information.

---

### Phase 7 — Bulk Import

- [ ] A text parser (`word — translation` and other formats) as a pure function + tests.
- [ ] Preview and editing before saving.
- [ ] Duplicate detection: a warning, not a block (if identical words are allowed in Phase 2).
- [ ] The option to add imported words to a set right away.

**Outcome:** quickly adding dozens of words at once.

---

### Phase 8 — AI & Advanced

- [ ] OCR for extracting words from photos.
- [ ] AI processing of ambiguous lists.
- [ ] Generating examples and context.
- [ ] Moving from SM-2 to FSRS (made possible by the review log).
- [ ] Advanced statistics and recommendations.
- [ ] Review reminders (require background jobs and notifications — separate infrastructure).
- [ ] A second language pair in the UI.
- [ ] Extended authentication: email verification, password reset.

**Outcome:** automation of routine processes and expanded Lexora capabilities.

---

## 5. Tech Stack

- **Frontend:** TanStack Start, React 19 (React Compiler)
- **UI:** Tailwind CSS v4, shadcn/ui
- **Backend:** TanStack Start Server Functions
- **Database:** PostgreSQL 18
- **ORM:** Drizzle ORM 1.0 (RC — read the v1 docs specifically; the relations API differs from 0.x)
- **Database driver:** postgres-js
- **Auth:** Better Auth
- **Validation:** zod (or an equivalent)
- **Tests:** Vitest
- **Environment:** WSL Ubuntu, Docker Desktop

---

## 6. Development Principles

1. MVP first, then expansion.
2. Don't complicate manual word entry.
3. Learning progress is kept separate from entry content.
4. Account for multiple language pairs in the schema, but don't build UI for it in advance.
5. A word can belong to several sets.
6. The schema grows with the features: tables are added via migrations when a feature needs them.
7. Statuses and progress are computed, not stored separately.
8. `userId` — only from the session; every query is filtered by user.
9. Algorithms (review, import parser) are pure functions with tests.
10. Don't use AI where plain TypeScript is enough.
11. Keep API keys on the server only.
12. Develop incrementally, verifying each stage.

**Main goal:** build a convenient personal tool for collecting and learning vocabulary, not an overloaded learning platform.
