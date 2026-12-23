# Parcoeur

Live site: https://parcoeur-9zncet.freebuff.site

A flashcard study app in the spirit of Quizlet: a library of decks, three study
modes (flashcards, multiple-choice learn and a timed match game), per-card
mastery with a light spaced-repetition schedule, streaks, and a progress page
with an activity heatmap and accuracy history. Cards can carry an image. It
runs on Freebuff Sites with Sign in with Freebuff, D1 for data and R2 for
images, and everything is scoped to the signed-in user. New accounts start
with starter decks built from the S1 course notes (analyse, nombres complexes,
polynômes, espace euclidien), Algèbre TD exercise decks, QCM decks, a corrected
Analyse 1 exercises deck and a corrected Analyse 1 exam, with video links.

The product name is `BRAND` in `src/shared/types.ts`; change it once.

## Run it

```sh
bun install
bun run dev        # http://localhost:5173 with local D1 and R2 (Miniflare)
bun run build      # dist/client (assets) + dist/parcoeur/index.js (Worker)
```

On localhost without a `FREEBUFF_CLIENT_ID`, the app signs you in as a local
development user so everything works before auth is provisioned. A new
account is seeded with the starter course decks and some history; Settings can
restore or clear them.

## Connect it to Freebuff

1. `sites_create`, then `sites_add_storage` for D1 named `DB` and R2 named `FILES`.
2. `sites_enable_auth` (pass `http://localhost:5173` as the local origin while
   developing). Copy the development variables into `.dev.vars` (see
   `.dev.vars.example`) to use real accounts locally.
3. `bun run build`, then `sites_deploy` with `deploy.json`.

## Where things are

- `src/worker/` is the Hono API. `db.ts` owns the schema (created on first
  request) and the streak maths, `seed.ts` the sample decks, `auth.ts` the
  Freebuff integration and the loopback-only development user,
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

It uses an OpenAI-compatible chat completions API (BytePlus ModelArk by
default). Set these server variables in `.dev.vars` for local development or
in the site environment on deploy:

- `ARK_API_KEY`: API key from the ModelArk console.
- `ARK_MODEL`: model or endpoint ID to use.
- `ARK_BASE_URL` (optional): defaults to `https://ark.volces.com/api/v3`.

Without the key the panel opens and shows a short setup message; nothing
else in the app depends on it. The key stays on the server in
`src/worker/assistant.ts`; the route is `POST /api/decks/:id/assistant`.

## Security notes

Every `/api/*` route requires a signed-in user and scopes queries by
`owner_sub`. Mutations must be same-origin. Images are addressed by card row,
never by R2 key. Personalised responses are `Cache-Control: private, no-store`.
