# ExplainMeaning.AI

A multilingual reading tutor. Paste text to get an age-aware explanation, main idea, vocabulary help, sentence breakdowns, real-life examples, a summary, a comprehension quiz, and follow-up tutoring. Explanation and faithful translation are separate modes.

The static frontend is hosted on GitHub Pages. AI requests go through a Cloudflare Worker, which keeps the OpenAI API key out of the browser. The app itself does not store text or conversation history; the browser keeps a lesson only in memory while the page is open.

The published frontend points to `https://explainmeaning-ai.np5ywsvtbr.workers.dev`. If the Worker responds that `OPENAI_API_KEY` is not configured, its production Worker secret is missing. The key must be added to the Worker itself; it is not a frontend setting and must not be added to this repository.

## Run the frontend locally

Open `index.html` in a browser. To use AI locally, deploy the Worker and set `API_BASE_URL` as described below.

## Check the Worker

With Node.js 20 or newer, run the focused backend tests:

```sh
node --test worker/src/index.test.js
```

## Deploy the AI backend

You need a Cloudflare account, an OpenAI API key, and permission to edit the `explainmeaning-ai` Worker.

### Set the production secret in Cloudflare Dashboard

1. Open **Cloudflare Dashboard → Workers & Pages → explainmeaning-ai**.
2. Open **Settings → Variables and Secrets**.
3. Under **Production**, choose **Add** and select **Secret** (not Text).
4. Set the name to exactly `OPENAI_API_KEY`, paste the OpenAI API key into the secret value, and save. Do not paste the key into a chat, source file, GitHub setting, or normal variable.
5. Confirm `ALLOWED_ORIGIN` is a **Text** variable set to `https://behruzbotirov249-ops.github.io`, and `OPENAI_MODEL` is a **Text** variable set to `gpt-4.1-mini`.
6. Save and deploy/redeploy the Worker so the production version has the new secret. A secret added to Preview does not configure Production.

The Worker reads the secret as `env.OPENAI_API_KEY`. If it is still missing after deploy, check the exact spelling and that it was added under the Worker’s Production environment, then deploy once more. Cloudflare does not show a saved secret value; if unsure, replace it with a newly created OpenAI API key rather than trying to read it back.

### Deploy from Wrangler (alternative)

If you prefer the CLI, authenticate Wrangler to the correct Cloudflare account first. From the repository root:

1. Save your API key as a Worker secret. Never put it in `index.html` or `wrangler.toml`:

   ```sh
   npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
   ```

2. Deploy the Worker:

   ```sh
   npx wrangler deploy --config worker/wrangler.toml
   ```

The Worker only accepts browser requests from the configured `ALLOWED_ORIGIN` in `worker/wrangler.toml`. The frontend’s `API_BASE_URL` is already set to the Worker URL above. The backend validates request sizes, uses structured output from the OpenAI Responses API, and applies a Cloudflare rate limit. It does not write lesson content to a database.

Wrangler 4 currently warns that its `ratelimit` binding uses experimental `unsafe` configuration. A dry-run build succeeds, but verify the deployed Worker rate limit from the Cloudflare dashboard; if the binding is unavailable in your account, configure a managed Cloudflare rate-limiting rule for both `/api/explain` and `/api/followup`.

## Privacy and usage

The text and follow-up questions are sent to OpenAI through Cloudflare to provide the requested AI response. This project does not save them, but the AI provider processes the request under its own policies. Users should not submit sensitive personal information. The API key remains in the Worker secret store.
