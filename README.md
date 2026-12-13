# ExplainMeaning.AI

A multilingual reading tutor. Paste text to get an age-aware explanation, main idea, vocabulary help, sentence breakdowns, real-life examples, a summary, a comprehension quiz, and follow-up tutoring. Explanation and faithful translation are separate modes.

The static frontend is hosted on GitHub Pages. AI requests go through a Cloudflare Worker, which keeps the OpenAI API key out of the browser. The app itself does not store text or conversation history; the browser keeps a lesson only in memory while the page is open.

The published frontend points to `https://explainmeaning-ai.np5ywsvtbr.workers.dev`. The Worker requires both the OpenAI API secret and a Turnstile secret. A Turnstile site key is public configuration in `index.html`; its secret key and the OpenAI key belong only in Cloudflare Worker secrets.

## Run the frontend locally

Opening `index.html` locally displays the design, but AI calls are restricted to the production Pages origin. Do not add localhost to the production allowlist. For local API development, run the Worker locally with development-only secrets and an explicitly configured local origin, and use Turnstile's official test keys. Do not use test keys in production.

## Check the Worker

With Node.js 20 or newer, run the focused backend tests:

```sh
node --test worker/src/index.test.js
```

## Deploy the AI backend

You need a Cloudflare account, an OpenAI API key, and permission to edit the `explainmeaning-ai` Worker.

### Configure Turnstile

1. In **Cloudflare Dashboard → Turnstile**, create a widget for the domain `behruzbotirov249-ops.github.io`.
2. Set the widget mode to **Managed** and copy its **site key**.
3. In `index.html`, replace the empty `TURNSTILE_SITE_KEY` value with this public site key. This key is designed to be public; it is not a secret.
4. Publish the frontend change to GitHub Pages.

The Worker verifies every Turnstile token using Cloudflare Siteverify and checks both the exact hostname and the `learning` action. A missing, invalid, expired or reused token is rejected before OpenAI is called.

### Set production Worker secrets and variables in Cloudflare Dashboard

1. Open **Cloudflare Dashboard → Workers & Pages → explainmeaning-ai**.
2. Open **Settings → Variables and Secrets**.
3. Under **Production**, add or confirm `OPENAI_API_KEY` as a **Secret** using your OpenAI API key.
4. Add `TURNSTILE_SECRET_KEY` as a **Secret** using the secret paired with the Turnstile site key.
5. Add or confirm the following as **Text** variables (not secrets): `ALLOWED_ORIGIN` = `https://behruzbotirov249-ops.github.io`, `TURNSTILE_HOSTNAME` = `behruzbotirov249-ops.github.io`, and `OPENAI_MODEL` = `gpt-4.1-mini`.
6. Save and deploy/redeploy the **Production** Worker. Preview secrets/variables do not configure Production.

The Worker reads the OpenAI secret as `env.OPENAI_API_KEY` and Turnstile's secret as `env.TURNSTILE_SECRET_KEY`. If either is missing after deployment, verify exact spelling and the Production environment. Cloudflare does not show saved secret values; replace a secret if you are unsure of its value. Never put either secret in GitHub, frontend JavaScript, or `wrangler.toml`.

### Deploy from Wrangler (alternative)

If you prefer Wrangler, authenticate it to the correct Cloudflare account first. Save both secrets through Wrangler and deploy:

```sh
npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
npx wrangler secret put TURNSTILE_SECRET_KEY --config worker/wrangler.toml
npx wrangler deploy --config worker/wrangler.toml
```

The Worker only accepts browser requests from the exact configured `ALLOWED_ORIGIN`. It validates request sizes, checks Turnstile, uses structured output from the OpenAI Responses API with `store: false`, and applies a Cloudflare rate limit. It does not write lesson content to a database.

Wrangler 4 currently warns that its `ratelimit` binding uses experimental `unsafe` configuration. A dry-run build succeeds, but verify the deployed Worker rate limit from the Cloudflare dashboard; if the binding is unavailable in your account, configure a managed Cloudflare rate-limiting rule for both `/api/explain` and `/api/followup`.

The Origin allowlist is not authentication by itself because arbitrary clients can forge an `Origin` header. The Worker therefore also requires a short-lived Turnstile token and validates it server-side before spending an OpenAI request.

## Privacy and usage

The text and follow-up questions are sent to OpenAI through Cloudflare to provide the requested AI response. This project does not save them, but the AI provider processes the request under its own policies. Users should not submit sensitive personal information. The API key remains in the Worker secret store.
