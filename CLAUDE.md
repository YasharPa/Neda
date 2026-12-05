# CLAUDE.md

Guidance for Claude Code in this repository. Section 1 is a map for finding things fast; the rest are the rules.

## Project in one paragraph

**Neda** — a Hebrew ⇄ Persian learning app (vocabulary, flashcards, sentence completion, dictation) plus Israeli driving-theory practice (quiz + road signs). Two parts:
- **Frontend** (repo root): React 19 + Vite 7 (SWC) SPA, Tailwind CSS 3, plain JS/JSX (no TypeScript). Deployed on **Vercel** → https://neda-neon.vercel.app/
- **Backend** (`backend/`): Node + **Express 5** API (ES modules), deployed on **Render** → https://neda-api-l3lv.onrender.com (root dir `backend`). Free tier — first request after idle is slow (cold start).
- **Supabase** (Postgres + Auth + Storage) holds all data. Some features go through the Express API, the rest still query Supabase directly from the browser (see "Who talks to what").

No test suite. UI language is Hebrew/Persian, RTL.

## Commands

| Where | Command | What |
|---|---|---|
| root | `npm run dev` | Vite on :5173, proxies `/api` → `http://localhost:3000` |
| root | `npm run build` / `npm run preview` | build to `dist/` / serve it |
| root | `npm run lint` | ESLint flat config (`no-unused-vars` ignores names starting with a capital or `_`) |
| `backend/` | `npm run dev` | `node --watch --env-file=.env index.js` on :3000 |
| `backend/` | `npm start` | production start (Render; env comes from the host) |
| `backend/` | `powershell -ExecutionPolicy Bypass -File .\test-words.ps1` | manual API tests for `/api/words` (also `test-driving.ps1`). Need a user JWT in gitignored `backend/.token` (from browser Local Storage `sb-<ref>-auth-token` → `access_token`, expires ~1h). `test-driving.ps1` really writes results. |

`.claude/launch.json` has preview configs `vite-dev` (5173) and `backend` (3000). For full local work run both.

**Env vars** (never commit `.env`, `backend/.env`, `backend/.token`):
- root `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, optional `VITE_API_URL` (empty locally → relative `/api` through the Vite proxy; set to the Render URL on Vercel).
- `backend/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGIN` (comma-separated list, **required** — the server throws on start without it), optional `PORT` (default 3000).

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
index.js                 app setup + mounting. Order: cors → logger → express.json → routes → 404 → error
lib/supabase.js          `supabase` (anon, public data) + createUserClient(token) (per-request, RLS as the user)
lib/HttpError.js         class HttpError(status, message)
lib/paginate.js          paginate(query, {page, limit}) → { data, page, limit, total, hasMore }
lib/hebrewText.js        normalizeHebrew() — copy of the frontend rule (Pack duplicate check)
middleware/requireAuth.js  Bearer token → req.user + req.supabase, else HttpError 401
middleware/validation.js   validateId, validateWord, validateDifficulty, validatePagination, validateQuestionResult
middleware/error.js      HttpError → its status; bad JSON → 400; anything else → log + 500
middleware/logger.js     "METHOD url status ms"
routes/       → controllers/        → services/
signs.js        signsController.js    signsService.js
packs.js        packsController.js    packsService.js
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
| `GET /packs/:slug` | – | | `{ data }` Pack + `items` by position / 404 |
| `POST /packs/:slug/add` | ✓ | | 201 `{ data: { added, skipped } }` / 404 |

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
| New API endpoint | `backend/routes` → `controllers` → `services`, validation in `middleware/validation.js`, mount in `backend/index.js` |
| Who may call the API (CORS) | `CORS_ORIGIN` env on Render + `backend/index.js` |
| Colors / fonts / animations | `tailwind.config.js`; card classes in `src/index.css` |
| Speech behaviour | `src/lib/speech.js` (button: `components/Speaker.jsx`) |
| Hebrew answer checking | `src/lib/hebrewText.js` |

---

## 2. Backend rules

- **Layers**: routes only wire paths + middleware; controllers read `req` (body, params, `req.user`, `req.supabase`, `req.pagination`) and send the response; services receive the supabase client and plain values (e.g. `userId`) as parameters — **never `req`/`res`** — and return data or throw.
- **Errors**: Express 5 forwards rejected promises, so no try/catch or asyncHandler in controllers. Expected failures → `throw new HttpError(status, message)` (all 404s are thrown from services after `.maybeSingle()` returns `null` / delete returns no rows). Supabase `error` objects are rethrown as-is → 500 with a generic message (details only in the server log).
- **Auth & data isolation**: per-user routes use `requireAuth` and `req.supabase` (anon key + the user's JWT), so **Postgres RLS** limits rows to the user — services don't add `user_id` filters, but must set `user_id` on insert. Public data (signs) uses the shared `supabase` client. There is no service-role key; don't add one.
- **Validation** lives in `middleware/validation.js`: invalid `:id` (not a UUID) → **404**, not 400; `difficulty` may be `null`; pagination default `limit` is **4**, max 100, `page` ≥ 1; `selectedAnswer` is 0–3 (0-based); `responseTime` optional integer ms.
- **Trust**: the server computes correctness (`isCorrect`) from the DB — never accept it from the client.
- Paginated queries must use `select(..., { count: "exact" })` and a fixed `.order()` before `paginate()`.
- Response shapes: single item `{ data }`, list = paginate shape, create = 201, delete = 204 empty.
- The backend is the owner's hands-on learning project: when they ask about backend work, explain and guide (small steps, worked examples for new concepts) rather than writing everything for them, unless they ask for the code.

## 3. Frontend rules

- **Data layer contract**: API methods return `{ data, error }` and log with `console.error` instead of throwing — except `vocabularyAPI.getAll`, which throws (callers wrap it). `vocabularyAPI.add` returns `data` as a one-item array. `apiFetch` adds `Authorization: Bearer <session token>` and returns the body spread plus `error` (so paginated responses keep `hasMore`); it only suits authenticated endpoints and assumes a JSON body (except 204).
- **Guest mode**: there is no auth page. Logged-out users browse freely; `App` passes `onLogin` (opens `AuthModal`) to pages; personal features render `LoginPrompt`. Never save results/stats for guests (`if (user)` guards) and don't load stats for them.
- **i18n is prop-drilled**: every page/component gets `translate` (the parsed locale JSON) and, for DB content, `language` (`"he"`/`"fa"`). No i18n library/context. Read with `translate?.section?.key`, often with a Hebrew fallback `|| "…"`. Add each key to **both** locales at the same path.
- **Bilingual DB rows**: pick `language === "he" ? row.x_he : row.x_fa` (or `hebrew_name`/`persian_name`).
- **Auth**: `useAuth()` → `user` (display name `user.user_metadata.full_name`). `AuthContext` keeps the same `user` object on token refresh so `[user]` effects don't refetch — keep that.
- **Stats repeats**: a "retry mistakes" round in flashcards/sentences is not saved as a new session (`isRetryRef`); driving answers are saved in the background through a promise queue (`saveQueueRef`) so stat updates don't race; each quiz round gets a new `crypto.randomUUID()` session id.
- **Keyboard shortcuts** (flashcards: Space flip, 1/2/3 rate; sentences: 1–4 choose, Enter next) are `window` `keydown` listeners guarded by `shouldIgnoreShortcut`.
- **Speech**: always go through `lib/speech.js` (`speak`/`stopSpeaking`); `Speaker` is disabled for `fa-IR` — only Hebrew is spoken. `speak()` must be called directly inside the user's click (iOS).
- **Drag & drop** (`VocabularyPage`): `WordCard` = `useDraggable`; `DroppableZone` ids are difficulties, `"unclassified"` → `null`. Sensors: `MouseSensor` (distance 8) + `TouchSensor` (delay 250, tolerance 6) so swiping on touch still scrolls.
- **Infinite scroll** (`SignsPage`): callback-ref sentinel + `IntersectionObserver` (`rootMargin: "200px"`), `PAGE_SIZE = 24`, `pageRef`, `hasMore`/`loadingMore` guards, order by `sign_code`.
- **Scroll lock**: modals set `document.body.style.overflow = "hidden"` and restore it on unmount; `App` resets overflow and scrolls to top on every route change.
- Driving answer letters are Hebrew `א ב ג ד` mapped to indexes 0–3.

## 4. Design system & styling

Tailwind utility classes inline in JSX. **No new `.css` files** — `src/index.css` is the only stylesheet.

**Layout & direction**
- RTL everywhere: root `dir="rtl"`, modals/menus set it again. Accent border `border-r-4`, close buttons `top-3 left-3`, "forward" arrow `←` with `group-hover:-translate-x-1`.
- Content `max-w-5xl mx-auto`, page padding `p-4 md:p-6`, mobile-first grids (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`, `gap-4 md:gap-6`).
- Page root wrapper gets `animate-slide-up`.

**Colors** (`tailwind.config.js`)
- `brand-50…900` = primary blue (`brand-600` buttons/accents, `brand-500` focus/rings/spinners). Neutrals `slate-*`. No raw `blue-*`/`gray-*`.
- Dark mode is class-based (`App` toggles `.dark` on `<html>`). Every surface/text color needs a `dark:` pair, using `dark-bg`, `dark-surface`, `dark-border`, `dark-text`, `dark-muted` (e.g. `text-slate-600 dark:text-dark-muted`) and opacity tints like `dark:bg-brand-900/30`.
- Semantic: difficulty easy `emerald` / medium `orange` / hard `red` (`DIFFICULTY_CLASSES` in `WordCard.jsx`); correct/wrong `emerald`/`red`.
- Topic gradients: driving `from-orange-400 to-red-500`, vocabulary `from-emerald-400 to-green-500`, flashcards `from-purple-400 to-fuchsia-500`, sentences `from-brand-400 to-brand-600`, spelling `from-sky-400 to-brand-600`; header `bg-gradient-to-l from-brand-700 to-brand-500`.

**Typography**: Arial. The `text-xs…5xl` scale is overridden with `clamp()` relative to `1rem`, and the user sets the root font size (12–24px, default 16, saved in `localStorage.fontSize`). Size with Tailwind text classes / `rem`, never fixed `px`.

**Component classes** (`src/index.css`): `glass-card` (frosted surface for cards, panels, menus, floating buttons) and `glass-card-interactive` (adds hover shadow, pointer, `active:scale-[0.98]`; pair with `group`).

**Recurring patterns** (copy, don't invent)
- Rounding: `rounded-xl` buttons/inputs, `rounded-2xl` cards, `rounded-3xl` modals/header, `rounded-full` pills/badges/icon buttons.
- Primary button: `primaryBtnClasses` from `lib/buttonClasses.js`. Secondary: `bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700`. Danger: `bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400`.
- Inputs: `px-4 py-3 rounded-xl bg-slate-50 dark:bg-dark-surface border-2 border-slate-200 dark:border-slate-700 hover:border-brand-400 focus:border-brand-500 outline-none transition-all`.
- Close/icon buttons: `w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 …`.
- Card top accent: `absolute top-0 inset-x-0 h-1 bg-gradient-to-r …` inside a `relative overflow-hidden` card.
- Hover motion: `hover:-translate-y-0.5`/`-1` + `hover:shadow-md`, `active:scale-[0.97–0.98]`, `transition-all duration-200/300`.
- Spinner: `border-4 border-slate-200 dark:border-slate-800 border-t-brand-500 rounded-full animate-spin`; full page → `LoadingSpinner`.
- Progress bar: `h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden` + inner gradient div, width via inline `style`, `transition-all duration-1000 ease-out`.
- Modals: `fixed inset-0 z-50 bg-black/50` backdrop closes on click, panel `stopPropagation`, `Escape` closes, body scroll locked. Animations: `animate-slide-up`, `animate-slide-down`, `animate-overlayFadeIn`, `animate-formSlideIn`, `animate-spin-slow`.
- Popovers close on outside `mousedown` via a ref (see `SettingsMenu`).
- Icons: inline SVG, Feather/Lucide style (`viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2–2.5" strokeLinecap="round" strokeLinejoin="round"`), colored with `text-*`. No icon library.
- Conditional classes: template literals + lookup objects / small helper functions (e.g. `DIFFICULTY_CLASSES`, `pillClasses`), not `clsx`.

## 5. Conventions

- Code comments are in **Hebrew** (frontend and backend); keep that style.
- Function components only, default exports. Backend: ES modules, default export for routers/middleware/classes, named exports for controller/service functions.
- User-facing errors: `alert()`/`window.confirm()` in forms; inline red text + retry button in pages.
- Commits: Conventional Commits in English (`feat:`, `fix:`, `refactor:`, `chore:`). Work happens on feature branches merged into `main` by PR.

## 6. Known gaps & gotchas

- `SignCard.jsx`, `SignModal.jsx`, `SignsPage.jsx` still use `gray-*`/`blue-*`, no `dark:` variants and hard-coded Hebrew. Also hard-coded: the "היכנס" button and `border-l-blue-500` info box in `DrivingPage`, the stats link text in `HomePage`. Fix to brand/slate + dark + `translate` keys when touching them.
- `persian.json` is missing keys that exist in `hebrew.json`: `infoSection.website/contactSupport` and many `statistics.*` (StatsPage falls back to Hebrew). Check parity when editing locales.
- `useSentcesCompletion.js` / `useSentceCompleation` are misspelled — import them as they are.
- `user_words`, `driving_questions`, `road_signs` have no schema in the repo; check the live Supabase project before relying on a column.
- Render cold start can make the first `/api` call take tens of seconds in production.
- `server/` is gitignored legacy (old Prisma experiment, `server/test-db.js` is still tracked) and `dist/` is build output — ignore both.
- `README.md` is outdated (mentions CSS Modules, no backend).
