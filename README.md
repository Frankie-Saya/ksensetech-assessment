# DemoMed Risk Workspace

A Dockerized healthcare assessment application using Bun, TypeScript, Hono and React. It retrieves fictional patient records from the DemoMed API, calculates risk scores and prepares three alert lists for review. This project is an assessment demonstration and is unsuitable for clinical decisions.

## Screenshots

![DemoMed](docs/images/screenshot.jpg)

## Run with Docker

Create `.env` from `.env.example` if it does not already exist, and set `DEMO_MED_API_KEY` to your assessment key.

```sh
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000). The dashboard retrieves records on load. **Fetch API** retrieves a new set. `PORT` controls the host port. The local `.env` is excluded from Git and the Docker build context.

```sh
docker compose logs -f app
docker compose down
```

## Prepare and send a report

1. Select **Prepare Report** to inspect the high-risk, fever and data-quality ID lists.
2. Use **Copy JSON** or **Download JSON** if you want to keep a copy.
3. Review the automatic validation results. Select **Confirm** when all checks pass, then **Confirm and Send** to approve the payload. The dashboard displays the assessment response.

Fetching, previewing and exporting never send a report. Local checks verify score and alert-list consistency and require at least one record. They cannot guarantee the assessment API's grading outcome. The backend repeats validation and sends only after explicit approval for a current review. A review expires after 15 minutes and can be attempted once. If the result is uncertain, check the assessment attempt status before preparing another report. Each report sent consumes one of the three available attempts.

The CLI can generate a local JSON file without submitting it.

```sh
docker compose exec app bun src/cli.ts analyze
```

The file is written to `assessment-results.json` inside the running container and is lost when the container is removed.

## Project structure

```text
src/
  app/           Review and approval workflow, gateway interface
  domain/        Risk rules, alert lists and JSON formatting
  client.ts      DemoMed HTTP integration and response handling
  http.ts        Hono routes
  server.ts      Server entry point
  cli.ts         Analysis CLI
web/src/         React workspace, review dialog and API client
tests/           Automated tests
```

The domain contains the scoring rules and has no dependency on HTTP or the UI. The application coordinates reviews and approvals through a gateway interface. The DemoMed adapter handles pagination, response normalization and bounded retries for retrieval. Sending a report uses one request without automatic retries. The backend retains each reviewed payload, so the sent lists match the preview.

## How I verified this

```sh
docker compose --profile tools run --rm --build checks
```

Importantly: `tests/assessment.test.ts` covers scoring boundaries, conflicting blood-pressure stages, invalid values and data-quality alerts. It also exercises pagination and 429, 500 and 503 retries with a mocked API.

I also checked the constructed alert lists report by hand to ensure it matches the expected output (as shown on the assessment instructions). Additionally, I checked blood-pressure precedence by hand with 135/92, which scores 3, and the fever and age boundaries with 99.6 degrees and age 40, which each score 1. Tests cover malformed readings, missing values, pagination, rate limiting, transient failures and alternate response shapes. Report delivery tests use a mocked gateway to verify explicit approval, expiry, duplicate prevention and single-request behavior.

The major edge case I threw at it, was hammering the API by repeatedly sending requests to observe how the app responded.

With more time I would test additional response variations and multi-instance review storage. I would also like to build a long-term report diagnostic, to ensure the API functions as expected over time. The tests built today, may not cover all potential problems in the future. I would also improve the front end response to broken or hung API requests, but the front end wasn't within the scope of this project.

## AI usage

I used ChatGPT (OpenAI Codex) to assist in the implementation of the application, tests, and documentation scaffolding. Everything else was by hand.

The first test doubles were typed as Bun's full 'fetch' interface, which also includes 'preconnect'. TypeScript caught the mismatch. It also also failed to organize the project code in accordance to my preferred conventions (which includes DDD), I had to rewrite, restructure, and refactor portions of it. It also failed to realize and understand some of the project requirements (as such, I had to explain and redirect it).
