# DemoMed Risk Workspace

A fictional healthcare assessment application built with Bun, TypeScript, Hono, and React. It retrieves paginated patient records, calculates the assessment’s risk scores, and presents three alert lists in an interactive workspace. This is a coding demonstration and is unsuitable for clinical decisions.

## Run with Docker

Install Docker with Compose, then create your local configuration.

```sh
cp .env.example .env
docker compose up --build -d
```

On PowerShell, use `Copy-Item .env.example .env` if the file does not already exist. Set `DEMO_MED_API_KEY` in `.env`, then open [http://localhost:3000](http://localhost:3000) after starting Compose. The workspace loads records from the assessment API on startup. Use **Refresh data** to retrieve them again. `PORT` controls the host port. The key stays in the backend environment. The local `.env` is excluded from Git and the Docker build context.

```sh
docker compose logs -f app
docker compose down
```

## Verify

```sh
docker compose --profile tools run --rm --build checks
```

This runs TypeScript checks, the Bun test suite, and the production React build in the build image. For local development with Bun 1.5, use `bun install --frozen-lockfile`, `bun run verify`, then run `bun run dev` and `bun run web` in separate terminals. Vite proxies `/api` to port 3000.

## Prepare the assessment payload

After the dashboard loads, choose **Prepare submission** to review the three alert lists. **Copy JSON** and **Download JSON** export the payload for your manual submission. Preparing or exporting makes no network request. The application has no external submission function.

The CLI can also generate the payload with the API key configured and the application running.

```sh
docker compose exec app bun src/cli.ts analyze
```

The command retrieves all pages and writes `assessment-results.json` inside the running container. Results are lost when the container is removed, so analyze again if needed. The CLI also works locally with `bun run assessment analyze`. Submit the reviewed JSON yourself using your preferred client. Each submission consumes an assessment attempt.

## Design

- `src/scoring.ts` contains pure scoring and alert generation functions. The higher blood-pressure stage wins. Invalid fields contribute zero and are listed as quality issues. Numeric strings are accepted after trimming. Missing or duplicate IDs stop analysis to avoid ambiguous alert lists.
- `src/client.ts` retrieves up to 20 records per page, pauses between pages, and retries network errors, invalid JSON, 429s and transient server errors with bounded backoff. It honors `Retry-After` within a 30-second wait budget and reports longer delays. It accepts the documented `data` envelope and several alternate list shapes, normalizes common field names, and checks pagination totals. The external client only makes GET requests.
- `src/alerts.ts` formats the three required arrays for the dashboard export and CLI.
- `src/server.ts` provides the Hono API and serves the production frontend. `web/` contains the React workspace. Patient records are loaded exclusively from the assessment API.
- `tests/` covers scoring boundaries, malformed inputs, alert thresholds, pagination, transient failures, and payload formatting.

## How I verified this

I checked the stage precedence by hand using `135/92`, which gives 3 points, and the fever and age boundaries using `99.6°F` and age 40, which each give 1 point. Together they total 5. The tests exercise incomplete readings such as `150/` and `/90`, nonnumeric values, and missing fields. Mock responses cover a 429 followed by a 503 and successful paginated requests. Synthetic fixtures are limited to automated tests.

The TypeScript check, tests, and production build passed locally. The Docker Compose checks service runs the same verification. I started the Compose app and used the browser to verify the high-risk filter and score details. With more time I would test against additional real response variations.

During live testing, rapid requests produced HTTP 429. I switched to the documented maximum page size and added a pause between pages. The CLI then retrieved all 47 records, and the dashboard’s live endpoint returned the same record count and alert totals. No assessment submission was made during this check.

## AI usage

OpenAI Codex helped scaffold the application, implement scoring and integration tests, and draft the documentation. The first test doubles were typed as Bun’s full `fetch` interface, which also includes `preconnect`. The TypeScript check caught the mismatch. I changed the client’s injected fetch function to the narrower signature it actually uses and reran the checks.
