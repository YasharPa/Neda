# Frontend

React SPA. Commands, env vars, "who talks to what" and the database overview are in the root `CLAUDE.md`; table columns are in `supabase/schema.sql`.

## File map

```
main.jsx                 AuthProvider → BrowserRouter → App; imports index.css
App.jsx                  global state (lang, isDark, fontSize, vocab stats, auth modal), header/nav, <Routes>, footer
index.css                Tailwind layers + .glass-card / .glass-card-interactive (the only CSS file)
context/AuthContext.jsx  Supabase session → { user, isLoading, signIn, signUp, signOut }
locales/hebrew.json      UI strings (he)   ┐ same key tree
locales/persian.json     UI strings (fa)   ┘
api/                     all data access; import from the topic's file (no index.js)
  client.js              supabase client, request(), apiFetch() (with token), publicFetch() (without)
  vocabulary.js          vocabularyAPI — user_words CRUD (Express) + getStats (Supabase)
  packs.js               packsAPI — Packs list, one Pack, mine, add (Express)
  cloze.js               clozeAPI — Word cloze items (Express, optional auth)
  driving.js             drivingAPI — questions, stats, results; saveQuizResult goes through Express
  signs.js               signsAPI — road signs (Supabase)
  sentences.js           sentenceCompletionAPI — questions, sessions, stats (Supabase)
  flashcards.js          flashcardsAPI — sessions, stats (Supabase)
  writing.js             writingAPI — dictation phrases (Supabase)
lib/                     pure helpers and speech, no data access
  speech.js              speak()/stopSpeaking(): one utterance at a time, iOS fixes, Google-TTS fallback
  hebrewText.js          normalizeHebrew(), compareWords() — lenient Hebrew comparison (backend has a copy of normalizeHebrew)
  buildRound.js          buildRound() — sentence-completion round: 4 multiple-choice, then 1 Word cloze
  clozeText.js           BLANK ("___"), withoutBlank() (text for speech), checkClozeAnswer()
  fillText.js            fillText(text, { key }) — fills {key} placeholders in locale strings
  shuffle.js             shuffleArray() — Fisher-Yates, non-mutating
  keyboard.js            shouldIgnoreShortcut(e) — guard for global keyboard shortcuts
  buttonClasses.js       primaryBtnClasses (shared primary button string)
hooks/
  useAuth.js             useContext(AuthContext)
  useVocabulary.js       words CRUD + stats, local optimistic updates, actions return true/false
  useFlashcards.js       session queue; "unknown" card re-inserted REQUEUE_GAP(3) cards later; first rating counts
  useSentcesCompletion.js  (sic) exports useSentceCompleation — loads + maps sentencecompletion rows
  useClozeSentences.js   preloads Word cloze items on the setup screen; loadItems() gives [] after 10s so a slow API never blocks a round
  useWritingPractice.js  items for dictation: source "phrases" (messaging_phrases) or "myWords" (user_words)
```

## Routes → page → main pieces

| Route | Page | Uses | Guest? |
|---|---|---|---|
| `/` | `HomePage` | drivingAPI/flashcardsAPI/sentenceCompletionAPI stats, topic cards | yes (login banner instead of stats) |
| `/practice` | `PracticePage` | `TopicCard` list | yes |
| `/stats` | `StatsPage` | `PracticeStatsSection`, `useVocabulary`, all stats APIs | `LoginPrompt` |
| `/practice/vocabulary` | `VocabularyPage` | `useVocabulary`, `WordCard`, `AddWordForm`, `EditWordForm`, `FilterBar`, `ProgressBar`, `PackList`, `PacksModal`, dnd-kit | `LoginPrompt`; Packs can be browsed |
| `/practice/flashcards` | `FlashcardsPage` | `useFlashcards`, `useVocabulary`, `Flashcard`, `SetupOptions`, `signsAPI.getAll` | signs deck only |
| `/practice/sentence-completion` | `SentenceCompletionPage` → `SentenceCompletion` | `useSentceCompleation`, `useClozeSentences`, `buildRound`, `WordClozeQuestion`, `SetupOptions`, `Speaker` | yes, results not saved |
| `/practice/spelling` | `WritingPage` → `WritingPractice` | `useWritingPractice`, `compareWords`, `speak` | phrases yes, "my words" needs login |
| `/practice/driving` | `DrivingPage` → `DrivingQuiz` | `drivingAPI`, `Speaker` | yes, results not saved |
| `/practice/driving/signs` | `SignsPage` | `signsAPI.getPage`, `SignCard`, `SignModal` | yes |
| `*` | `<Navigate to="/">` | | |

**Components by feature** (all in `components/`)
- Vocabulary: `WordCard`, `AddWordForm`, `EditWordForm`, `FilterBar`, `ProgressBar`.
- Packs: `PacksModal` (list → preview) → `PackList`, `PackPreview` (items + add button).
- Sentence completion: `SentenceCompletion`, `WordClozeQuestion` (typed answer with hints; also exports `Sentence`).
- Driving: `DrivingQuiz`, `SignCard`, `SignModal`. Flashcards: `Flashcard`. Dictation: `WritingPractice`. Stats: `PracticeStatsSection`.
- Shared: `AuthModal` (sign in / sign up, opened via `onLogin`), `LoginPrompt` (guest placeholder card), `LoadingSpinner` (full page, needs `translate`), `SmallSpinner` (inside a card or modal), `LoadError` (message + retry), `Speaker` (TTS button), `SettingsMenu` (dark mode + font size, footer), `SetupOptions` (`OptionButton`, `SettingRow` for practice setup screens), `TopicCard`.

## Rules

- **Data layer contract**: API methods return `{ data, error }` and log with `console.error` instead of throwing — except `vocabularyAPI.getAll`, which throws (callers wrap it). `vocabularyAPI.add` returns `data` as a one-item array. `apiFetch` adds `Authorization: Bearer <session token>`, for authenticated endpoints; `publicFetch` sends no token. Both return the body spread plus `error` (so paginated responses keep `hasMore`) and assume a JSON body (except 204).
- **Guest mode**: there is no auth page. Logged-out users browse freely; `App` passes `onLogin` (opens `AuthModal`) to pages; personal features render `LoginPrompt`. Never save results/stats for guests (`if (user)` guards) and don't load stats for them.
- **i18n is prop-drilled**: every page/component gets `translate` (the parsed locale JSON) and, for DB content, `language` (`"he"`/`"fa"`). No i18n library/context. Read with `translate?.section?.key`, often with a Hebrew fallback `|| "…"`. Add each key to **both** locales at the same path.
- **Auth**: `useAuth()` → `user` (display name `user.user_metadata.full_name`). `AuthContext` keeps the same `user` object on token refresh so `[user]` effects don't refetch — keep that.
- **Speech**: always go through `lib/speech.js` (`speak`/`stopSpeaking`); `Speaker` is disabled for `fa-IR` — only Hebrew is spoken. `speak()` must be called directly inside the user's click (iOS).

## Known gaps & gotchas

- `SignCard.jsx`, `SignModal.jsx`, `SignsPage.jsx` still use `gray-*`/`blue-*`, no `dark:` variants and hard-coded Hebrew. Also hard-coded: the "היכנס" button and `border-l-blue-500` info box in `DrivingPage`, the stats link text in `HomePage`. Fix to brand/slate + dark + `translate` keys when touching them.
- `persian.json` is missing `infoSection.website` and `infoSection.contactSupport`. It also has 13 `statistics.*` keys that `hebrew.json` lacks and no code reads.
- `useSentcesCompletion.js` / `useSentceCompleation` are misspelled — import them as they are.
- Nine `drivingAPI` methods have no caller: `addQuestion`, `updateQuestion`, `deleteQuestion`, `bulkImportQuestions`, `uploadImage`, `deleteImage`, `getQuestionsByCategory`, `getSmartNextQuestion`, `getCategories`. The image ones use a `question-images` storage bucket that does not exist in the live project, and `driving_questions` has no write policy, so the admin ones cannot work as they are.
