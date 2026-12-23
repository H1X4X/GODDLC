# GODDLC

Live site: https://goddlc.freebuff.site

A flashcard study app in the spirit of Quizlet: a library of decks, three study
modes (flashcards, multiple-choice learn and a timed match game), per-card
mastery with a light spaced-repetition schedule, streaks, and a progress page
with an activity heatmap and accuracy history. Cards can carry an image. There
is no sign-in: the site is one shared workspace, with D1 for data and R2 for
images. A fresh workspace starts with starter decks built from the S1 course
notes (analyse, nombres complexes,
polynômes, espace euclidien), Algèbre TD exercise decks, QCM decks, a corrected
Analyse 1 exercises deck and a corrected Analyse 1 exam, with video links.

The product name is `BRAND` in `src/shared/types.ts`; change it once.

## Run it

```sh
bun install
bun run dev        # http://localhost:5173 with local D1 and R2 (Miniflare)
bun run build      # dist/client (assets) + dist/goddlc/index.js (Worker)
```

A fresh workspace is seeded with the starter course decks and some history;
Settings can restore or clear them. Each deck starts with a grid of video
preview cards (YouTube thumbnails) above its regular cards.

Features: dark mode, study assistant, video previews with notes/watch progress,
global search, daily goal, due forecast, four-button spaced repetition
(Again/Hard/Good/Easy), Pomodoro focus timer, exam mode, AI card generation
and mistake explanations, JSON/CSV import–export, print cheat sheets, undo
after delete, French/Arabic interface switch, keyboard shortcuts and offline
PWA support.

The original course, TD and exam PDFs are bundled under `public/sources/`
with page thumbnails; each deck shows “Course & TD pages” references with
screenshots linking to the exact PDF page (`#page=N`), and `/sources` lists
all PDFs.

## Deploy it

1. Attach D1 storage bound as `DB` and R2 storage bound as `FILES`.
2. To enable the AI assistant, set `ARK_API_KEY` and `ARK_MODEL` (see
   `.dev.vars.example`); everything else works without it.
3. `bun run build`, then deploy the build with `deploy.json`.

## Where things are

- `src/worker/` is the Hono API. `db.ts` owns the schema (created on first
  request) and the streak maths, `seed.ts` the sample decks, `auth.ts` the
  shared workspace user and same-origin checks,
  `routes/decks.ts` decks, cards, images and session recording (where mastery
  and due dates are updated), `routes/account.ts` the profile and stats.
- `src/app/` is the React app. `pages/Flashcards.tsx`, `Learn.tsx` and
  `Match.tsx` are the study modes; each ends in `components/Summary.tsx`,
  which records the session once. `components/ui.tsx` holds the primitives.
- `src/styles.css` holds the design tokens. Everything rounded is a squircle
  via `corner-shape`; true circles use the `round` class.

## Write the answer

Decks have a **Write the answer** mode (`/decks/:id/write`). The card term
is shown; the student types the answer, sees it next to the card definition
with a suggested verdict (match, close, or no match from
`src/shared/matchAnswer.ts`), and marks it right or wrong. "Show answer"
reveals the definition without typing. Sessions are saved with mode `write`.

## Daily review

The Library page starts with a **Daily review** section: it shows how many
cards are due today across all decks (and which decks they come from), with
one button to study them together. `/review` is a flashcard session over
`GET /api/review`, grouped by deck. Results are saved per deck with mode
`review` when a deck's due cards are done, and when leaving early.

## QCM and Fix my mistakes

Decks with QCM cards get a **QCM** study mode: real A–D questions (see
`src/shared/qcm.ts` for the card format). When a round ends, wrong answers are
saved in the `mistakes` table, with the wrong option the student picked. Those
questions then appear under **Fix my mistakes** on the deck page: answer each
missed question again, read the explanation, and open the course card that
explains it (the link scrolls to that card and highlights it). A right answer
removes the mistake; a wrong answer keeps it.

The starter QCM cards map to the exact course card in
`src/shared/qcmSources.ts`; other QCM cards fall back to keyword matching in
`src/worker/mistakes.ts`. Routes: `GET/POST /api/decks/:id/mistakes`.

## AI study assistant

Each deck page has an **Ask AI** button. The assistant answers questions
about the deck in the language of the question, with the deck cards as
context (the most relevant cards are chosen for each question). Math is asked
in the same plain notation as the cards, so formulas render with `MathText`.

It works out of the box through a chain of keyless OpenAI-compatible public
endpoints (Kilo Gateway, OVHcloud AI Endpoints, Free.ai and Pollinations), tried
in order until one answers. The browser calls those public endpoints directly
so each visitor has their own per-IP quota; the Worker route stays as a
fallback. To use BytePlus ModelArk, or a custom OpenAI-compatible provider,
instead, set these server variables in `.dev.vars` for local development or in
the deployed environment:

- `ARK_API_KEY` + `ARK_MODEL`: use ModelArk only (with optional `ARK_BASE_URL`,
  default `https://ark.volces.com/api/v3`).
- `AI_BASE_URL` / `AI_MODEL` / `AI_API_KEY` (optional): use one custom
  OpenAI-compatible chat completions endpoint instead of the keyless chain.

Provider keys, if any, stay on the server in `src/worker/assistant.ts`; the
route is `POST /api/decks/:id/assistant` and is rate-limited per IP.

## Security notes

Every `/api/*` route uses the shared workspace user (`owner_sub = 'public'`).
Study progress, sessions, mistakes, preferences and video notes/progress live
in D1, so all devices visiting the site see the same data. Local storage is
only a fast/offline cache for preferences and video notes. Mutations must be
same-origin (Origin, or Sec-Fetch-Site when Origin is missing). Images are
addressed by card row, never by R2 key. API responses are
`Cache-Control: private, no-store`.
