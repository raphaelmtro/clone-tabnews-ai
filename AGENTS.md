# clone-tabnews-ai

This is a curso.dev project to implement a TabNews-style community site with help from AI agents.

The app uses the Next.js App Router. Application code lives in `app/`.

See `README.md` for local setup and `package.json` for dependencies and available commands. After changing the app, run `npm run build` and verify the affected behavior in the development server.

## Testing rules

- Every route (pages and `app/api/**` handlers) must have an end-to-end test in `tests/` that makes real HTTP requests to the running server and, when the route uses the database, truly reaches the real PostgreSQL database. Do not mock the server, `fetch` or the database.
- Run the tests with `npm test`. It builds the app, starts the server, runs Vitest and shuts the server down. The database must be running first (`npm run services:up`); the shared local credentials are in `.env.development`.
- A route is not done until its E2E test exists and passes.

## Git workflow (GitHub Flow)

- Follow GitHub Flow. `main` is always deployable; never commit directly to it.
- Always start from an up-to-date `main`: `git switch main && git pull --ff-only`, then create the work branch from it (`git switch -c <type>/<short-description>`).
- Make small, focused commits on the branch, push it, and open a Pull Request against `main`. Merge only after the tests pass (`npm test`).
- After the PR is merged, delete the branch both remotely and locally, and go back to the updated `main`:
  - Remote: `git push origin --delete <branch>` (or use the "delete branch" option on merge).
  - Local: `git switch main && git pull --ff-only && git branch -d <branch>`.
