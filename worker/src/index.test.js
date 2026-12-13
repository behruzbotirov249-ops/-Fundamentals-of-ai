import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.js";

const origin = "https://behruzbotirov249-ops.github.io";
const env = {
  ALLOWED_ORIGIN: origin,
  OPENAI_API_KEY: "test-secret",
  OPENAI_MODEL: "test-model",
  RATE_LIMITER: { limit: async () => ({ success: true }) }
};

function request(path, body, requestOrigin = origin) {
  return new Request(`https://worker.test${path}`, {
    method: "POST",
    headers: { Origin: requestOrigin, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function responseFrom(result) {
  return new Response(JSON.stringify({
    output: [{ content: [{ type: "output_text", text: JSON.stringify(result) }] }]
  }), { headers: { "Content-Type": "application/json" } });
}

function explanation() {
  return {
    source_language: "English",
    simple_explanation: "Trees give shade and help cool streets.",
    translation: "",
    main_idea: { about: "City trees", author_message: "Trees can cool streets.", takeaway: "Trees need care." },
    difficult_words: [
      ["absorb", "to take something in"],
      ["shade", "an area protected from sunlight"],
      ["survive", "to stay alive"],
      ["nearby", "not far away"],
      ["regular", "happening often"]
    ].map(([word, simple_definition]) => ({
      word, simple_definition, translated_meaning: "simple meaning",
      example_sentence: `${word} in an everyday example.`,
      contextual_meaning: `Meaning of ${word} in this passage.`
    })),
    sentence_breakdown: [{
      original: "Trees provide shade.",
      explanation: "Trees block some sunlight.",
      expressions: []
    }],
    real_life_examples: ["An umbrella gives shade on a sunny day.", "A sponge absorbs water."],
    summary: "Trees shade streets but need care.",
    quiz: Array.from({ length: 4 }, (_, index) => ({
      question: `Question ${index + 1}?`,
      options: ["A", "B", "C", "D"],
      correct_index: 0,
      explanation: "The text says this directly."
    }))
  };
}

test("rejects requests from origins other than the configured Pages site", async () => {
  const response = await worker.fetch(request("/api/explain", {} , "https://untrusted.example"), env);
  assert.equal(response.status, 403);
});

test("enforces input limits and reports a missing server-side key on both routes", async () => {
  const tooLong = await worker.fetch(request("/api/explain", {
    text: "x".repeat(12001), mode: "explain", language: "English",
    level: "Simple", summary_length: "Short"
  }), env);
  assert.equal(tooLong.status, 400);
  assert.match((await tooLong.json()).error, /characters or fewer/);

  const noKeyEnv = { ...env, OPENAI_API_KEY: undefined };
  const requests = [
    request("/api/explain", {
      text: "A short passage.", mode: "explain", language: "English",
      level: "Simple", summary_length: "Short"
    }),
    request("/api/followup", {
      text: "A short passage.", explanation: "A simple explanation.",
      history: [], question: "Can you explain?", language: "English", level: "Simple"
    })
  ];
  for (const requestObject of requests) {
    const missingKey = await worker.fetch(requestObject, noKeyEnv);
    assert.equal(missingKey.status, 503);
    assert.match((await missingKey.json()).error, /OPENAI_API_KEY/);
  }
});

test("validates text and returns a structured explanation without exposing the API key", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let upstream;
  globalThis.fetch = async (url, options) => {
    upstream = { url, options };
    return responseFrom(explanation());
  };

  const response = await worker.fetch(request("/api/explain", {
    text: "Trees provide shade.", mode: "explain", language: "Uzbek",
    level: "Simple", summary_length: "Medium"
  }), env);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.quiz.length, 4);
  assert.equal(data.main_idea.takeaway, "Trees need care.");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(upstream.url, "https://api.openai.com/v1/responses");
  assert.equal(upstream.options.headers.Authorization, "Bearer test-secret");
  assert.equal(JSON.parse(upstream.options.body).text.format.type, "json_schema");
  assert.equal(JSON.stringify(data).includes("test-secret"), false);
});

test("refuses a response with malformed quiz options", async t => {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  t.after(() => { globalThis.fetch = originalFetch; });
  t.after(() => { console.error = originalError; });
  console.error = () => {};
  globalThis.fetch = async () => {
    const invalid = explanation();
    invalid.quiz[0].options.pop();
    return responseFrom(invalid);
  };

  const response = await worker.fetch(request("/api/explain", {
    text: "Trees provide shade.", mode: "explain", language: "English",
    level: "Simple", summary_length: "Short"
  }), env);

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /incomplete explanation/i);
});

test("answers tutor follow-ups using context and structured output", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.match(body.input, /Young trees need water/);
    assert.match(body.input, /Why do they need water/);
    assert.equal(body.model, "test-model");
    assert.equal(body.text.format.type, "json_schema");
    assert.equal(body.text.format.name, "tutor_answer");
    return responseFrom({ answer: "Water helps young trees stay alive." });
  };

  const response = await worker.fetch(request("/api/followup", {
    text: "Young trees need water to survive.",
    explanation: "Young trees need water to stay alive.",
    history: [{ role: "user", content: "Why do they need water?" }],
    question: "Why do they need water?",
    language: "English",
    level: "Simple"
  }), env);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: "Water helps young trees stay alive." });
});
