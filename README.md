# clone-tabnews-ai

Implementation of https://www.tabnews.com.br on https://www.curso.dev using AI agents

## Local development

Requires Node.js 20.9 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

## Database

PostgreSQL 19 runs in Docker, with the shared local credentials in `.env.development`.

```sh
npm run services:up    # start the database
npm run services:stop  # stop it (keeps the data)
npm run services:down  # remove the container
npm test               # build, start the server, run the E2E tests, stop the server
```

`.env.development` is only loaded by `next dev`. Deployed environments must set the database variables themselves, pointing to a hosted PostgreSQL. The connection is chosen in this order:

1. On Vercel, the URL of the environment: `DATABASE_URL_PRD` in production and `DATABASE_URL_ACC` in preview (picked from `VERCEL_ENV`). Production never falls back to the preview URL.
2. `DATABASE_URL`.
3. `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_DB` and `POSTGRES_PASSWORD`.

TLS is enabled for any host that is not local (`localhost`, `127.0.0.1`, `::1`) in every environment; a `sslmode` in the URL, such as Neon's `?sslmode=require`, takes precedence, and `sslmode=disable` turns it off. If nothing is configured, `/api/v1/status` answers 503 with a generic error message; the real error (for example the missing variable names) is only written to the server logs.
