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

I checked the constructed alert lists report by hand to ensure it matches the expected output (as shown on the assessment instructions). I also checked blood-pressure precedence by hand (with 135/92), and the fever and age boundaries (with 99.6 degrees and age 40).

The major edge case I threw at it, was hammering the API by repeatedly sending requests to observe how the app responded.

With more time I would also like to build a long-term report diagnostic, to ensure the API functions as expected over time. While exhaustive, the tests built today, may not cover all potential problems in the future. I would also improve the front end response to adapt to broken or hung API requests, but the front end wasn't within the scope of this project.

## AI usage

I used ChatGPT (also known as OpenAI Codex) to assist in the implementation of the application, tests, and basic documentation scaffolding. Everything else was by hand.

The AI failed to properly infer the correct fetch syntax, for the original Bun script concept. TypeScript caught it, and I had to direct it to the proper methods. It also also failed to organize the project code in accordance to my preferred conventions (which includes DDD). I had to rewrite, restructure, and refactor portions of the code because it broke it. It also failed to realize and understand some of the project requirements (as such, I had to explain and redirect it).
