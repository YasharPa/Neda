# CLAUDE.md

Guidance for Claude Code in this repository. Section 1 is a map for finding things fast; the rest are the rules.

## Project in one paragraph

**Neda** — a Hebrew ⇄ Persian learning app (vocabulary, flashcards, sentence completion, dictation) plus Israeli driving-theory practice (quiz + road signs). Two parts:
- **Frontend** (repo root): React 19 + Vite 7 (SWC) SPA, Tailwind CSS 3, plain JS/JSX (no TypeScript). Deployed on **Vercel** → https://neda-neon.vercel.app/
- **Backend** (`backend/`): Node + **Express 5** API (ES modules), deployed on **Render** → https://neda-api-l3lv.onrender.com (root dir `backend`). Free tier — first request after idle is slow (cold start).
- **Supabase** (Postgres + Auth + Storage) holds all data. Some features go through the Express API, the rest still query Supabase directly from the browser (see "Who talks to what").

Backend has Vitest API tests (`npm test` in `backend/`); the frontend has none. CI (GitHub Actions) runs frontend lint + build only. UI language is Hebrew/Persian, RTL.

**Issues & specs**: GitHub Issues on `YasharPa/Neda` via `gh`. Specs are written in English with the `GLOSSARY.md` terms; a parent spec issue, then small slices that link to it under "## Parent". Labels: `enhancement` (features), `bug`, and `ready-for-agent` once a spec is complete.

## Commands

| Where | Command | What |
|---|---|---|
| root | `npm run dev` | Vite on :5173, proxies `/api` → `http://localhost:3000` |
| root | `npm run build` / `npm run preview` | build to `dist/` / serve it |
| root | `npm run lint` | ESLint flat config (`no-unused-vars` ignores names starting with a capital or `_`) |
| `backend/` | `npm run dev` | `node --watch --env-file=.env index.js` on :3000 |
| `backend/` | `npm start` | production start (Render; env comes from the host) |
| `backend/` | `npm test` | Vitest + Supertest API tests (auth, words, driving results, Packs, `normalizeHebrew`). Sign in as a dedicated test user from gitignored `backend/.env.test`; each run deletes that user's `user_words`. Runs against the live Supabase. |

`.claude/launch.json` has preview configs `vite-dev` (5173) and `backend` (3000). For full local work run both.

**Env vars** (never commit `.env`, `backend/.env`, `backend/.env.test`):
- root `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, optional `VITE_API_URL` (empty locally → relative `/api` through the Vite proxy; set to the Render URL on Vercel).
- `backend/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGIN` (comma-separated list, **required** — the server throws on start without it), optional `PORT` (default 3000).
- `backend/.env.test` (tests only): the same `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGIN` plus `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` of the dedicated test user.

---

## 1. Navigation map

### Frontend (`src/`)

```
main.jsx                 AuthProvider → BrowserRouter → App; imports index.css
App.jsx                  global state (lang, isDark, fontSize, vocab stats, auth modal), header/nav, <Routes>, footer
index.css                Tailwind layers + .glass-card / .glass-card-interactive (the only CSS file)
context/AuthContext.jsx  Supabase session → { user, isLoading, signIn, signUp, signOut }
locales/hebrew.json      UI strings (he)   ┐ same key tree
locales/persian.json     UI strings (fa)   ┘
lib/
  supabaseClient.js      supabase client + apiFetch + ALL data APIs (vocabularyAPI, drivingAPI,
                         sentenceCompletionAPI, signsAPI, flashcardsAPI, writingAPI, packsAPI)
  speech.js              speak()/stopSpeaking(): one utterance at a time, iOS fixes, Google-TTS fallback
  hebrewText.js          normalizeHebrew(), compareWords() — lenient Hebrew comparison (dictation; backend has a copy of normalizeHebrew)
  fillText.js            fillText(text, { key }) — fills {key} placeholders in locale strings
  shuffle.js             shuffleArray() — Fisher-Yates, non-mutating
  keyboard.js            shouldIgnoreShortcut(e) — guard for global keyboard shortcuts
  buttonClasses.js       primaryBtnClasses (shared primary button string)
hooks/
  useAuth.js             useContext(AuthContext)
  useVocabulary.js       words CRUD + stats, local optimistic updates, actions return true/false
  useFlashcards.js       session queue; "unknown" card re-inserted REQUEUE_GAP(3) cards later; first rating counts
  useSentcesCompletion.js  (sic) exports useSentceCompleation — loads + maps sentencecompletion rows
  useWritingPractice.js  items for dictation: source "phrases" (messaging_phrases) or "myWords" (user_words)
```

**Routes → page → main pieces**

| Route | Page | Uses | Guest? |
|---|---|---|---|
| `/` | `HomePage` | drivingAPI/flashcardsAPI/sentenceCompletionAPI stats, topic cards | yes (login banner instead of stats) |
| `/practice` | `PracticePage` | `TopicCard` list | yes |
| `/stats` | `StatsPage` | `PracticeStatsSection`, `useVocabulary`, all stats APIs | `LoginPrompt` |
| `/practice/vocabulary` | `VocabularyPage` | `useVocabulary`, `WordCard`, `AddWordForm`, `EditWordForm`, `FilterBar`, `ProgressBar`, dnd-kit | `LoginPrompt` |
| `/practice/flashcards` | `FlashcardsPage` | `useFlashcards`, `useVocabulary`, `Flashcard`, `SetupOptions`, `signsAPI.getAll` | signs deck only |
| `/practice/sentence-completion` | `SentenceCompletionPage` → `SentenceCompletion` | `useSentceCompleation`, `SetupOptions`, `Speaker` | yes, results not saved |
| `/practice/spelling` | `WritingPage` → `WritingPractice` | `useWritingPractice`, `compareWords`, `speak` | phrases yes, "my words" needs login |
| `/practice/driving` | `DrivingPage` → `DrivingQuiz` | `drivingAPI`, `Speaker` | yes, results not saved |
| `/practice/driving/signs` | `SignsPage` | `signsAPI.getPage`, `SignCard`, `SignModal` | yes |
| `*` | `<Navigate to="/">` | | |

Shared components: `AuthModal` (sign in / sign up modal, opened via `onLogin`), `LoginPrompt` (guest placeholder card), `LoadingSpinner` (needs `translate`), `Speaker` (TTS button), `SettingsMenu` (dark mode + font size, footer), `SetupOptions` (`OptionButton`, `SettingRow` for practice setup screens), `TopicCard`, `PracticeStatsSection`.

### Backend (`backend/`)

```
app.js                   the Express app (default export): setup + mounting. Order: cors → logger → express.json → routes → 404 → error
index.js                 imports app and calls listen (PORT, default 3000)
vitest.config.js         loads backend/.env.test into the tests; test files run one at a time (shared test user)
tests/api.test.js        Supertest against app: auth, words, driving results
tests/packs.test.js      Supertest against app: Pack reads, adding a Pack, /packs/mine
tests/hebrewText.test.js normalizeHebrew
tests/helpers/testUser.js  signInTestUser() (token + user client), resetTestUser() (deletes that user's user_words)
lib/supabase.js          `supabase` (anon, public data) + createUserClient(token) (per-request, RLS as the user)
lib/HttpError.js         class HttpError(status, message)
lib/paginate.js          paginate(query, {page, limit}) → { data, page, limit, total, hasMore }
lib/hebrewText.js        normalizeHebrew() — copy of the frontend rule (Pack duplicate check)
lib/blankWord.js         blankWord(sentence, target) → sentence with "___" or null (Word cloze rules)
middleware/requireAuth.js  Bearer token → req.user + req.supabase, else HttpError 401
middleware/optionalAuth.js no Authorization header → guest; otherwise same as requireAuth (invalid token → 401)
middleware/validation.js   validateId, validateWord, validateDifficulty, validatePagination, validateQuestionResult
middleware/error.js      HttpError → its status; bad JSON → 400; anything else → log + 500
middleware/logger.js     "METHOD url status ms"
routes/       → controllers/        → services/
signs.js        signsController.js    signsService.js
packs.js        packsController.js    packsService.js
cloze.js        clozeController.js    clozeService.js
words.js        wordsController.js    wordsService.js
driving.js      drivingController.js  drivingService.js
```

**Endpoints** (all JSON, prefix `/api`)

| Method & path | Auth | Middleware | Response |
|---|---|---|---|
| `GET /health` | – | | `{ status, uptime }` |
| `GET /me` | ✓ | | `{ id, email }` |
| `GET /signs?page&limit` | – | validatePagination | paginate shape |
| `GET /signs/:code` | – | | `{ data }` / 404 |
| `GET /words?page&limit` | ✓ | validatePagination | paginate shape (order `created_at`) |
| `GET /words/:id` | ✓ | validateId | `{ data }` / 404 |
| `POST /words` | ✓ | validateWord | 201 `{ data }` |
| `PUT /words/:id` | ✓ | validateId, validateWord | `{ data }` / 404 |
| `PATCH /words/:id` | ✓ | validateId, validateDifficulty | `{ data }` / 404 |
| `DELETE /words/:id` | ✓ | validateId | 204 / 404 |
| `POST /driving/results` | ✓ | validateQuestionResult | 201 `{ data: { isCorrect, correctAnswer } }` |
| `GET /packs` | – | | `{ data }` active Packs with `itemCount` |
| `GET /packs/mine` | ✓ | | `{ data }` [{ pack_id, slug, added_at, newItemCount }] |
| `GET /packs/:slug` | – | | `{ data }` Pack + `items` by position / 404 |
| `POST /packs/:slug/add` | ✓ | | 201 `{ data: { added, skipped } }` / 404 |
| `GET /cloze-sentences` | optional | optionalAuth | `{ data: [{ source: "pack" | "myWords", sourceId, sentence, answer, translation, fullSentence }], skippedMyWords }` (Pack items; with a Bearer token also the user's My Words first, deduped; invalid token → 401) |

Errors are always `{ error: "message" }`.

### Who talks to what (frontend data paths)

- **Through Express (`apiFetch`)**: `vocabularyAPI.getAll/add/update/updateDifficulty/delete`, `drivingAPI.saveQuizResult`, `packsAPI.add`; public Pack reads (`packsAPI.getAll/getBySlug`) use `publicFetch` (no token).
- **Directly to Supabase from the browser**: `vocabularyAPI.getStats`, the rest of `drivingAPI` (questions, category stats, recent results, image upload/admin helpers), `sentenceCompletionAPI`, `signsAPI` (the backend's `/api/signs` exists but the frontend does not use it yet), `flashcardsAPI`, `writingAPI`, and auth (`AuthContext`).
- When moving a feature to the backend: add route → controller → service (+ validation), then switch the matching `*API` method in `supabaseClient.js` to `apiFetch` and keep its `{ data, error }` return shape.

### Database (Supabase) — tables, columns that matter, where defined

| Table / function | Used by | Notes | SQL in repo |
|---|---|---|---|
| `user_words` | words API, vocab stats, flashcards, dictation | `hebrew`, `persian`, `example_sentence`, `category`, `difficulty` (`easy`/`medium`/`hard`/`null`), `user_id`, `created_at`, `updated_at` | ✗ (dashboard) |
| `driving_questions` | DrivingQuiz, driving service | `question_he/_fa`, `option_a_he…`, `explanation_he/_fa`, `correct_answer` (0–3), `category`, `image_url`, `is_active` | ✗ |
| `road_signs` | SignsPage, flashcards | `sign_code` (stable order key), `image_url`, `hebrew_name`, `persian_name`, `category` | ✗ |
| `user_quiz_results`, `user_category_stats`, rpc `update_category_stats(cat, is_correct)` | driving results | per-user RLS | `supabase/migrations/20261029120000_create_quiz_stats.sql` |
| `messaging_phrases` | dictation | `text_he`, `text_fa`, `category`, `difficulty`, `is_active`; public read | `supabase/migrations/20261029140000_…` |
| `sentencecompletion`, `sentence_sessions` | sentence completion | `question`, `answer_a…d`, `correct_answer` ("a"–"d"), `explanation_he/_fa`, `translation_fa`, `topic`, `difficulty` | `supabase/sentence_completion*.sql` |
| `flashcard_sessions` | flashcards stats | `deck_type`, `known`, `partial`, `unknown` | `supabase/flashcard_sessions.sql` |
| `word_packs`, `word_pack_items` | Packs | public read of active Packs only; `unique (pack_id, hebrew)` | `supabase/migrations/20261205120000_…` |
| `user_pack_additions` | adding a Pack | `user_id`, `pack_id`, `added_at`; RLS own rows | `supabase/migrations/20261205150000_…` |
| rpc `get_flashcard_stats`, `get_sentence_stats` | stats | `security invoker` | `supabase/stats_functions.sql` |
| storage bucket `question-images` | `drivingAPI.uploadImage` | | |

The loose `supabase/*.sql` files are run manually in the Supabase SQL Editor (order is written at the top of each file); `supabase/migrations/` holds newer ones. Content tables are public-read; personal tables use RLS "own rows only".

### "Where do I change…?"

| Task | Go to |
|---|---|
| UI text | both `src/locales/hebrew.json` and `persian.json` |
| New page / route | `src/pages/X.jsx` + `<Route>` in `App.jsx` (+ `TopicCard` in `PracticePage`, card in `HomePage`) |
| Header / nav / language toggle / footer | `App.jsx` |
| Dark mode, font size | `App.jsx` state + `SettingsMenu.jsx` |
| Any frontend data call | `src/lib/supabaseClient.js` |
| New API endpoint | `backend/routes` → `controllers` → `services`, validation in `middleware/validation.js`, mount in `backend/app.js` |
| Who may call the API (CORS) | `CORS_ORIGIN` env on Render + `backend/app.js` |
| Colors / fonts / animations | `tailwind.config.js`; card classes in `src/index.css` |
| Speech behaviour | `src/lib/speech.js` (button: `components/Speaker.jsx`) |
| Hebrew answer checking | `src/lib/hebrewText.js` |

---

## 2. Hard rules (break these and the work is redone)

Before writing UI or code that follows an existing pattern (styling, colors, modals, keyboard shortcuts, drag & drop, scroll, API response shapes), read `CODING_STANDARDS.md`; `/code-review` enforces it.

**Backend**
- **Layers**: routes only wire paths + middleware; controllers read `req` (body, params, `req.user`, `req.supabase`, `req.pagination`) and send the response; services receive the supabase client and plain values (e.g. `userId`) as parameters — **never `req`/`res`** — and return data or throw.
- **Errors**: Express 5 forwards rejected promises, so no try/catch or asyncHandler in controllers. Expected failures → `throw new HttpError(status, message)` (all 404s are thrown from services after `.maybeSingle()` returns `null` / delete returns no rows). Supabase `error` objects are rethrown as-is → 500 with a generic message (details only in the server log).
- **Auth & data isolation**: per-user routes use `requireAuth` and `req.supabase` (anon key + the user's JWT), so **Postgres RLS** limits rows to the user — services don't add `user_id` filters, but must set `user_id` on insert. Public data (signs) uses the shared `supabase` client. There is no service-role key; don't add one.
- **Trust**: the server computes correctness (`isCorrect`) from the DB — never accept it from the client.
- The backend is the owner's hands-on learning project: when they ask about backend work, explain and guide (small steps, worked examples for new concepts) rather than writing everything for them, unless they ask for the code.

**Frontend**
- **Data layer contract**: API methods return `{ data, error }` and log with `console.error` instead of throwing — except `vocabularyAPI.getAll`, which throws (callers wrap it). `vocabularyAPI.add` returns `data` as a one-item array. `apiFetch` adds `Authorization: Bearer <session token>` and returns the body spread plus `error` (so paginated responses keep `hasMore`); it only suits authenticated endpoints and assumes a JSON body (except 204).
- **Guest mode**: there is no auth page. Logged-out users browse freely; `App` passes `onLogin` (opens `AuthModal`) to pages; personal features render `LoginPrompt`. Never save results/stats for guests (`if (user)` guards) and don't load stats for them.
- **i18n is prop-drilled**: every page/component gets `translate` (the parsed locale JSON) and, for DB content, `language` (`"he"`/`"fa"`). No i18n library/context. Read with `translate?.section?.key`, often with a Hebrew fallback `|| "…"`. Add each key to **both** locales at the same path.
- **Auth**: `useAuth()` → `user` (display name `user.user_metadata.full_name`). `AuthContext` keeps the same `user` object on token refresh so `[user]` effects don't refetch — keep that.
- **Speech**: always go through `lib/speech.js` (`speak`/`stopSpeaking`); `Speaker` is disabled for `fa-IR` — only Hebrew is spoken. `speak()` must be called directly inside the user's click (iOS).

## 3. Known gaps & gotchas

- `SignCard.jsx`, `SignModal.jsx`, `SignsPage.jsx` still use `gray-*`/`blue-*`, no `dark:` variants and hard-coded Hebrew. Also hard-coded: the "היכנס" button and `border-l-blue-500` info box in `DrivingPage`, the stats link text in `HomePage`. Fix to brand/slate + dark + `translate` keys when touching them.
- `persian.json` is missing keys that exist in `hebrew.json`: `infoSection.website/contactSupport` and many `statistics.*` (StatsPage falls back to Hebrew). Check parity when editing locales.
- `useSentcesCompletion.js` / `useSentceCompleation` are misspelled — import them as they are.
- `user_words`, `driving_questions`, `road_signs` have no schema in the repo; check the live Supabase project before relying on a column.
- Render cold start can make the first `/api` call take tens of seconds in production.
- `dist/` is build output — ignore it.
- `README.md` is outdated (mentions CSS Modules, no backend).

