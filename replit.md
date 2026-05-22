# MockTest

A full-stack group mock test practice platform for IAT/JEE/NEET exam preparation.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — build and start the server (port 8080)
- Default admin login: username `atharva`, password `atharva`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API + Static File Server: Express 5
- DB: SQLite via Node.js built-in `node:sqlite` (no external DB needed)
- Auth: express-session + bcryptjs
- PDF Parsing: pdf-parse
- AI: OpenRouter API (google/gemma-3-27b-it:free)
- Frontend: Vanilla HTML/CSS/JS (served as static files from Express)

## Where things live

- `artifacts/api-server/src/` — all backend TypeScript source
- `artifacts/api-server/src/db.ts` — SQLite schema + init (source of truth for data model)
- `artifacts/api-server/src/routes/` — Express route handlers (auth, admin, student, results, leaderboard)
- `artifacts/api-server/src/services/` — AI (OpenRouter) and PDF parsing services
- `artifacts/api-server/public/` — all frontend HTML/CSS/JS files
- `artifacts/api-server/data/app.db` — SQLite database file (created at runtime)

## Architecture decisions

- Uses Node.js 24 built-in `node:sqlite` (DatabaseSync) to avoid native compilation issues
- All pages are vanilla HTML served as static files from Express — no frontend build step needed
- Admin is hardcoded username "atharva"; password defaults to "atharva" and can be changed in settings
- AI enrichment (solutions + chapter classification) is lazy — called on results page load, cached in DB
- Sessions use express-session with in-memory store (suitable for small groups)

## Product

- **Admin**: Create tests, upload PDF question papers, configure 60 questions (subject, options, answer), publish for students
- **Students**: Self-register, take timed tests (3-hour IAT timer), submit with auto-save
- **Results**: Immediate score breakdown by subject, per-question review, AI-generated solutions for wrong/unattempted
- **Leaderboard**: Per-test ranking visible after submission
- **AI**: OpenRouter API key configured by admin; used for chapter classification and solution generation

## User preferences

- Vanilla HTML/CSS/JS frontend — no React or framework
- SQLite database, not PostgreSQL
- Simple/clean minimal UI
- IAT pattern: 60 questions (15 per subject), +4/-1/0 scoring, 3-hour timer
- Admin username hardcoded as "atharva"

## Gotchas

- `node:sqlite` shows "ExperimentalWarning" in Node 24 — this is harmless, it works fine
- PDF text extraction works but quality depends on the PDF's text layer
- AI features require an OpenRouter API key set via admin Settings page
- The SQLite DB is stored in `artifacts/api-server/data/app.db` — don't delete it in production

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
