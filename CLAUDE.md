# CLAUDE.md

Guidance for Claude Code in this repository. This file holds what is needed everywhere. Each side has its own map and rules, loaded when you work there:

- **`src/CLAUDE.md`** — frontend: file map, routes, data layer, frontend rules and gaps.
- **`backend/CLAUDE.md`** — backend: file map, endpoints, layers, auth, tests.

Read the matching one before planning work on that side, even if you have not opened a file there yet.

## Project in one paragraph

**Neda** — a Hebrew ⇄ Persian learning app (vocabulary, Packs, flashcards, sentence completion, dictation) plus Israeli driving-theory practice (quiz + road signs). UI language is Hebrew/Persian, RTL.
- **Frontend** (repo root, code in `src/`): React 19 + Vite 7 (SWC) SPA, Tailwind CSS 3, plain JS/JSX (no TypeScript). Deployed on **Vercel** → https://neda-neon.vercel.app/
- **Backend** (`backend/`): Node + **Express 5** API (ES modules), deployed on **Render** → https://neda-api-l3lv.onrender.com (root dir `backend`). Free tier — the first request after idle can take tens of seconds (cold start).
- **Supabase** (Postgres + Auth + Storage) holds all data. Some features go through the Express API, the rest query Supabase directly from the browser (see "Who talks to what").

## Where things are

| Path | What |
|---|---|
| `src/` | frontend → `src/CLAUDE.md` |
| `backend/` | API + its tests → `backend/CLAUDE.md` |
| `supabase/schema.sql` | snapshot of the live schema: tables, constraints, RLS, functions. **Look here for columns.** |
| `supabase/migrations/`, `supabase/*.sql` | SQL that was (or should be) run → "Database" below |
| `GLOSSARY.md` | product terms, Hebrew + the name used in code; use these terms in code, UI and issues |
| `CODING_STANDARDS.md` | patterns, design system, conventions; enforced by `/code-review` |
| `docs/adr/` | architecture decisions (why, and what was rejected) |
| `docs/packs-draft-15.md` | approved content draft of four Packs, already migrated; example of the draft format |
| `.github/workflows/ci.yml` | CI |
| `.claude/launch.json` | preview configs `vite-dev` (5173) and `backend` (3000) |

## Commands

| Where | Command | What |
|---|---|---|
| root | `npm run dev` | Vite on :5173, proxies `/api` → `http://localhost:3000` |
| root | `npm run build` / `npm run preview` | build to `dist/` / serve it |
| root | `npm run lint` | ESLint flat config, covers `src/` and `backend/` (`no-unused-vars` ignores names starting with a capital or `_`) |
| `backend/` | `npm run dev` | `node --watch --env-file=.env index.js` on :3000 |
| `backend/` | `npm start` | production start (Render; env comes from the host) |
| `backend/` | `npm test` | Vitest + Supertest. **Runs against the live Supabase** and deletes the test user's `user_words`; needs `backend/.env.test` |

For full local work run both dev servers. CI (GitHub Actions) runs lint + build on every push; it does not run the backend tests. The frontend has no tests.

**Env vars** (never commit `.env`, `backend/.env`, `backend/.env.test`):
- root `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, optional `VITE_API_URL` (empty locally → relative `/api` through the Vite proxy; set to the Render URL on Vercel).
- `backend/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGIN` (comma-separated list, **required** — the server throws on start without it), optional `PORT` (default 3000).
- `backend/.env.test` (tests only): the same `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGIN` plus `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` of the dedicated test user.

## Who talks to what

- **Through Express**: `vocabularyAPI` except `getStats`, `drivingAPI.saveQuizResult`, `packsAPI`, `clozeAPI`.
- **Directly to Supabase from the browser**: `vocabularyAPI.getStats`, the rest of `drivingAPI`, `sentenceCompletionAPI`, `signsAPI` (the backend's `/api/signs` exists but the frontend does not use it yet), `flashcardsAPI`, `writingAPI`, and auth (`AuthContext`).
- Moving a feature to the backend: add route → controller → service (+ validation), then switch the matching `*API` method in `src/api/` to `apiFetch` and keep its `{ data, error }` return shape.

## Database

| Table / function | Used by |
|---|---|
| `user_words` | words API, vocab stats, flashcards, dictation, Word cloze |
| `word_packs`, `word_pack_items`, `user_pack_additions`, rpc `mark_pack_added` | Packs, Word cloze |
| `driving_questions`, `user_quiz_results`, `user_category_stats`, rpc `update_category_stats` | driving quiz and its stats |
| `road_signs` | signs page, flashcards |
| `messaging_phrases` | dictation |
| `sentencecompletion`, `sentence_sessions`, rpc `get_sentence_stats` | sentence completion and its stats |
| `flashcard_sessions`, rpc `get_flashcard_stats` | flashcards stats |

- Content tables are public-read; personal tables use RLS "own rows only".
- **Changing the schema**: write a new file in `supabase/migrations/`, get it run on the live project, then update `supabase/schema.sql` to match. The snapshot describes the live database, not the pending migrations.
- The loose `supabase/*.sql` files are older or content scripts run by hand (order is written at the top of each).
- The versions recorded in Supabase's migration history differ from the file names here, so don't run `supabase db push`.
- **`sentencecompletion.allow_writing`** (suitable for writing) is the owner's decision alone: never set it to `true`, in SQL or in seed rows, without the owner approving that exact sentence. New sentences go in with `false`. The approved ones are listed in `supabase/sentence_completion_writing.sql`.

## "Where do I change…?"

| Task | Go to |
|---|---|
| UI text | both `src/locales/hebrew.json` and `persian.json` |
| New page / route | `src/pages/X.jsx` + `<Route>` in `App.jsx` (+ `TopicCard` in `PracticePage`, card in `HomePage`) |
| Header / nav / language toggle / footer | `src/App.jsx` |
| Dark mode, font size | `src/App.jsx` state + `SettingsMenu.jsx` |
| Any frontend data call | the topic's file in `src/api/` (shared fetch helpers: `src/api/client.js`) |
| New API endpoint | `backend/routes` → `controllers` → `services`, validation in `middleware/validation.js`, mount in `backend/app.js` |
| Who may call the API (CORS) | `CORS_ORIGIN` env on Render + `backend/app.js` |
| Colors / fonts / animations | `tailwind.config.js`; card classes in `src/index.css` |
| Speech behaviour | `src/lib/speech.js` (button: `components/Speaker.jsx`) |
| Hebrew answer checking | `src/lib/hebrewText.js`; `normalizeHebrew` is copied in `backend/lib/hebrewText.js` — change both |
| Which questions a sentence round contains | `src/lib/buildRound.js` |
| Which sentences can become Word cloze | `backend/lib/blankWord.js` + `services/clozeService.js` |

## Rules for all work

- Before writing UI or code that follows an existing pattern (styling, colors, modals, keyboard shortcuts, drag & drop, scroll, API response shapes), read `CODING_STANDARDS.md`.
- **Trust**: the server computes correctness (`isCorrect`) from the DB — never accept it from the client.
- The backend is the owner's hands-on learning project: when they ask about backend work, explain and guide (small steps, worked examples for new concepts) rather than writing everything for them, unless they ask for the code.
- When you add, move or remove a file, route or endpoint, update the map in the matching `CLAUDE.md` in the same change.
- **Issues & specs**: GitHub Issues on `YasharPa/Neda` via `gh`. Specs are written in English with the `GLOSSARY.md` terms; a parent spec issue, then small slices that link to it under "## Parent". Labels: `enhancement` (features), `bug`, and `ready-for-agent` once a spec is complete.
- `dist/` is build output — ignore it.
