# ExplainMeaning.AI

A multilingual reading tutor. Paste text to get an age-aware explanation, main idea, vocabulary help, sentence breakdowns, real-life examples, a summary, a comprehension quiz, and follow-up tutoring. Explanation and faithful translation are separate modes.

The static frontend is hosted on GitHub Pages. AI requests go through a Cloudflare Worker, which keeps the OpenAI API key out of the browser. The app itself does not store text or conversation history; the browser keeps a lesson only in memory while the page is open.

The published frontend currently has an empty `API_BASE_URL` because no Worker URL or OpenAI secret is configured in this repository. It intentionally shows an AI-setup notice instead of pretending that requests work.

## Run the frontend locally

Open `index.html` in a browser. To use AI locally, deploy the Worker and set `API_BASE_URL` as described below.

## Check the Worker

With Node.js 20 or newer, run the focused backend tests:

```sh
node --test worker/src/index.test.js
```

## Deploy the AI backend

You need a Cloudflare account and an OpenAI API key. From the repository root:

1. Install Wrangler or run it with `npx wrangler`.
2. Save your API key as a Worker secret. Never put it in `index.html`:

   ```sh
   npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
   ```

3. Deploy the Worker:

   ```sh
   npx wrangler deploy --config worker/wrangler.toml
   ```

4. Copy the `workers.dev` URL Wrangler prints. In `index.html`, set `API_BASE_URL` to that URL (for example, `https://explainmeaning-ai.your-account.workers.dev`).
5. Commit and push the updated `index.html`. GitHub Pages publishes from `main`.

The Worker only accepts browser requests from the configured `ALLOWED_ORIGIN` in `worker/wrangler.toml`. Update it if the Pages hostname changes. It validates request sizes, uses structured model output, and applies a Cloudflare rate limit. It does not write lesson content to a database.

Wrangler 4 currently warns that its `ratelimit` binding uses experimental `unsafe` configuration. A dry-run build succeeds, but verify the deployed Worker rate limit from the Cloudflare dashboard; if the binding is unavailable in your account, configure a managed Cloudflare rate-limiting rule for both `/api/explain` and `/api/followup`.

## Privacy and usage

The text and follow-up questions are sent to OpenAI through Cloudflare to provide the requested AI response. This project does not save them, but the AI provider processes the request under its own policies. Users should not submit sensitive personal information. The API key remains in the Worker secret store.
