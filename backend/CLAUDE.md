# Backend

Express 5 API. Commands, env vars and the database overview are in the root `CLAUDE.md`; table columns are in `supabase/schema.sql`.

## File map

```
app.js                   the Express app (default export): setup + mounting. Order: cors → logger → express.json → routes → 404 → error
index.js                 imports app and calls listen (PORT, default 3000)
vitest.config.js         loads backend/.env.test into the tests; test files run one at a time (shared test user)
lib/
  supabase.js            `supabase` (anon, public data) + createUserClient(token) (per-request, RLS as the user)
  HttpError.js           class HttpError(status, message)
  paginate.js            paginate(query, {page, limit}) → { data, page, limit, total, hasMore }
  hebrewText.js          normalizeHebrew() — copy of the frontend rule (Pack duplicate check, Word cloze)
  blankWord.js           blankWord(sentence, target) → sentence with "___" or null (Word cloze rules)
middleware/
  requireAuth.js         Bearer token → req.user + req.supabase, else HttpError 401
  optionalAuth.js        no Authorization header → guest; otherwise same as requireAuth (invalid token → 401)
  validation.js          validateId, validateWord, validateDifficulty, validatePagination, validateQuestionResult
  error.js               HttpError → its status; bad JSON → 400; anything else → log + 500
  logger.js              "METHOD url status ms"
routes/       → controllers/          → services/
  signs.js      signsController.js      signsService.js
  packs.js      packsController.js      packsService.js
  cloze.js      clozeController.js      clozeService.js
  words.js      wordsController.js      wordsService.js
  driving.js    drivingController.js    drivingService.js
tests/
  api.test.js            auth, words, driving results (Supertest against app)
  packs.test.js          Pack reads, adding a Pack, /packs/mine
  cloze.test.js          /cloze-sentences as guest and as a signed-in user
  blankWord.test.js      blankWord (pure)
  hebrewText.test.js     normalizeHebrew (pure)
  helpers/testUser.js    signInTestUser() (token + user client), resetTestUser() (deletes that user's user_words)
```

## Endpoints (all JSON, prefix `/api`)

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
| `GET /cloze-sentences` | optional | optionalAuth | `{ data, skippedMyWords }`, see below |

Errors are always `{ error: "message" }`.

`/cloze-sentences` items are `{ source, sourceId, sentence, answer, translation, fullSentence }`, `source` being `"pack"` or `"myWords"`. A guest gets Pack items; a signed-in user gets their My Words first, then the Pack items not already covered by them. `skippedMyWords` counts My Words that could not be blanked. An invalid token → 401.

## Rules

- **Layers**: routes only wire paths + middleware; controllers read `req` (body, params, `req.user`, `req.supabase`, `req.pagination`) and send the response; services receive the supabase client and plain values (e.g. `userId`) as parameters — **never `req`/`res`** — and return data or throw.
- **Errors**: Express 5 forwards rejected promises, so no try/catch or asyncHandler in controllers. Expected failures → `throw new HttpError(status, message)` (all 404s are thrown from services after `.maybeSingle()` returns `null` / delete returns no rows). Supabase `error` objects are rethrown as-is → 500 with a generic message (details only in the server log).
- **Auth & data isolation**: per-user routes use `requireAuth` and `req.supabase` (anon key + the user's JWT), so **Postgres RLS** limits rows to the user — services don't add `user_id` filters, but must set `user_id` on insert. Public data uses the shared `supabase` client. There is no service-role key; don't add one.
