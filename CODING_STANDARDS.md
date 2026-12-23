# Coding standards

Rules for code in this repo, enforced in review (`/code-review`). Hard rules that change how work is done live in the root, `src/` and `backend/` `CLAUDE.md` files; this file is everything else.

## Backend

- **Validation** lives in `middleware/validation.js`: invalid `:id` (not a UUID) → **404**, not 400; `difficulty` may be `null`; pagination default `limit` is **4**, max 100, `page` ≥ 1; `selectedAnswer` is 0–3 (0-based); `responseTime` optional integer ms.
- Paginated queries must use `select(..., { count: "exact" })` and a fixed `.order()` before `paginate()`.
- Response shapes: single item `{ data }`, list = paginate shape, create = 201, delete = 204 empty.

## Frontend patterns

- **Bilingual DB rows**: pick `language === "he" ? row.x_he : row.x_fa` (or `hebrew_name`/`persian_name`).
- **Stats repeats**: a "retry mistakes" round in flashcards/sentences is not saved as a new session (`isRetryRef`); driving answers are saved in the background through a promise queue (`saveQueueRef`) so stat updates don't race; each quiz round gets a new `crypto.randomUUID()` session id.
- **Keyboard shortcuts** (flashcards: Space flip, 1/2/3 rate; sentences: 1–4 choose, Enter next) are `window` `keydown` listeners guarded by `shouldIgnoreShortcut`.
- **Drag & drop** (`VocabularyPage`): `WordCard` = `useDraggable`; `DroppableZone` ids are difficulties, `"unclassified"` → `null`. Sensors: `MouseSensor` (distance 8) + `TouchSensor` (delay 250, tolerance 6) so swiping on touch still scrolls.
- **Infinite scroll** (`SignsPage`): callback-ref sentinel + `IntersectionObserver` (`rootMargin: "200px"`), `PAGE_SIZE = 24`, `pageRef`, `hasMore`/`loadingMore` guards, order by `sign_code`.
- **Scroll lock**: modals set `document.body.style.overflow = "hidden"` and restore it on unmount; `App` resets overflow and scrolls to top on every route change.
- Driving answer letters are Hebrew `א ב ג ד` mapped to indexes 0–3.

## Design system & styling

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

## Conventions

- Code comments are in **Hebrew** (frontend and backend); keep that style.
- Function components only, default exports. Backend: ES modules, default export for routers/middleware/classes, named exports for controller/service functions.
- User-facing errors: `alert()`/`window.confirm()` in forms; inline red text + retry button in pages.
- Commits: Conventional Commits in English (`feat:`, `fix:`, `refactor:`, `chore:`). Work happens on feature branches merged into `main` by PR.

## Mechanical rules (ESLint candidates)

These are fixed patterns; each should become a lint rule rather than a review item:
- No raw `blue-*` / `gray-*` color classes (use `brand-*` / `slate-*`).
- No fixed `px` sizes for text.
- No `clsx`, no icon library imports.
- No new `.css` files besides `src/index.css`.
