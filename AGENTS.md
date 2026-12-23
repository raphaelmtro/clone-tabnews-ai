# clone-tabnews-ai

This is a curso.dev project to implement a TabNews-style community site with help from AI agents.

The app uses the Next.js App Router. Application code lives in `app/`.

See `README.md` for local setup and `package.json` for dependencies and available commands. After changing the app, run `npm run build` and verify the affected behavior in the development server.

## Testing rules

- Every route (pages and `app/api/**` handlers) must have an end-to-end test in `tests/` that makes real HTTP requests to the running server and, when the route uses the database, truly reaches the real PostgreSQL database. Do not mock the server, `fetch` or the database.
- Run the tests with `npm test`. It builds the app, starts the server, runs Vitest and shuts the server down. The database must be running first (`npm run services:up`); the shared local credentials are in `.env.development`.
- A route is not done until its E2E test exists and passes.
