# DemoMed Risk Workspace

A Dockerized healthcare assessment application using Bun, TypeScript, Hono and React. It retrieves fictional patient records from the DemoMed API, calculates risk scores and prepares three alert lists for review. This project is an assessment demonstration and is unsuitable for clinical decisions.

## Screenshots

![DemoMed](docs/images/screenshot.jpg)

## How I verified this

I checked the constructed alert lists report by hand to ensure it matches the expected output (as shown on the assessment instructions). I also checked blood-pressure precedence by hand (with 135/92), and the fever and age boundaries (with 99.6 degrees and age 40).

The major edge case I threw at it, was hammering the API by repeatedly sending requests to observe how the app responded.

With more time I would also like to build a long-term report diagnostic, to ensure the API functions as expected over time. While exhaustive, the tests built today, may not cover all potential problems in the future. I would also improve the front end response to adapt to broken or hung API requests, but the front end wasn't within the scope of this project.

## AI usage

I used ChatGPT (also known as OpenAI Codex) to assist in the implementation of the application, tests, and documentation scaffold.

The AI failed to properly infer the correct fetch syntax, for the original Bun script concept. I had to direct it to the proper methods. It also also failed to organize the project code in the ways that I prefer (which includes DDD). I had to rewrite, restructure, and refactor portions of the code, because it broke it. It also failed to realize and understand some of the project requirements (as such, I had to explain and redirect it).

# Setup

Create `.env` from `.env.example` if it does not already exist, and set `DEMO_MED_API_KEY` to your assessment key.

```sh
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000). The dashboard retrieves records on load. **Fetch API** retrieves a new set. `PORT` controls the host port. The local `.env` is excluded from Git and the Docker build context.

```sh
docker compose logs -f app
docker compose down
```
