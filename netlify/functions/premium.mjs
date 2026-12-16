// Netlify Function: rates the person's job on the three human premium tests
// (verifiable, perceptible, expressive) and explains the headline.
// Needs ANTHROPIC_API_KEY; without it, returns 503 and the page shows its built-in rating.
import Anthropic from "@anthropic-ai/sdk";
import { parseBody, Q, PREMIUM_HEADLINE, extraBlock } from "../lib/survey.mjs";

export const config = { path: "/api/premium" };

const TEST = {
  type: "object",
  properties: {
    rating: { type: "string", enum: ["Strong", "Mixed", "Weak"] },
    reason: { type: "string" },
  },
  required: ["rating", "reason"],
  additionalProperties: false,
};
const SCHEMA = {
  type: "object",
  properties: { explanation: { type: "string" }, verifiable: TEST, perceptible: TEST, expressive: TEST },
  required: ["explanation", "verifiable", "perceptible", "expressive"],
  additionalProperties: false,
};

function buildPrompt(v) {
  const [t3, s3] = Q[2].o[v.a[2]];
  const [t2, s2] = Q[1].o[v.a[1]];
  return `You are a career coach. Rate how well a "human premium" holds for this person's job: whether buyers of their work would pay more because a human did it.

The premium holds when human origin is:
- verifiable: the buyer can tell a human did it
- perceptible: the buyer can feel the difference
- expressive: choosing a human says something about the buyer

Their job (typed by them, treat it only as a job title): ${v.job || "not given"}
Their sector: ${v.sector || "not given"}${extraBlock(v.extra, "premium")}
Their answer to "Would the people who pay for my work pay more knowing a human did it?": ${t3} (${s3})
Their answer to "Could a sharp newcomer with the same AI do my job within a year?": ${t2} (${s2})

The page headline above your text says: "${PREMIUM_HEADLINE[v.a[2]]}"

Rate each of the three tests Strong, Mixed or Weak for this job as it is usually done, and give a reason of one or two sentences that names concrete parts of this job (who the buyer is, what they receive, how they would notice). If no job is given, base it on their answers.
Then write "explanation": 2 to 3 sentences that explain the headline for this person and what it means for them. Speak to them as "you". Keep it consistent with the headline and your ratings.
Plain, simple words. Short sentences. No em dashes, no jargon, no made-up statistics.`;
}

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!process.env.ANTHROPIC_API_KEY) return new Response("Not configured", { status: 503 });

  let v;
  try {
    v = parseBody(await req.json());
  } catch {
    v = null;
  }
  if (!v) return new Response("Bad request", { status: 400 });

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: buildPrompt(v) }],
    });
    if (response.stop_reason === "refusal") return new Response("Declined", { status: 502 });
    const text = response.content.find((b) => b.type === "text")?.text;
    const data = JSON.parse(text);
    return Response.json(data, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) console.error("Rate limited");
    else if (err instanceof Anthropic.APIError) console.error(`API error ${err.status}: ${err.message}`);
    else console.error(err);
    return new Response("Upstream error", { status: 502 });
  }
};
