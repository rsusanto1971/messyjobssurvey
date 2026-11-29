// Netlify Function: writes the career coach's read from a person's five answers.
// Needs ANTHROPIC_API_KEY set in Netlify (Site configuration > Environment variables).
// Without it, it returns 503 and the page shows its built-in advice instead.
import Anthropic from "@anthropic-ai/sdk";

export const config = { path: "/api/coach" };

const SECTORS = [
  "Technology and software", "Finance, banking and insurance", "Healthcare and life sciences",
  "Government and public sector", "Energy and utilities", "Manufacturing and industrial",
  "Retail and consumer goods", "Professional services (consulting, legal, accounting)", "Education",
  "Media, marketing and entertainment", "Construction and real estate", "Transportation and logistics", "Other",
];

// Same questions and grades as the page. The prompt is built here, not in the browser,
// so this endpoint can't be used as a general-purpose Claude proxy.
const Q = [
  { key: "Elastic demand", q: "If my work got 10x cheaper and faster, would my company or clients want a lot more of it?",
    o: [["Yes, a lot more", "There's a backlog of projects, features or analysis nobody has time for", 1],
        ["Somewhat more", "Some extra requests, then it would level off", 0.5],
        ["No, about the same", "The amount of work is fixed, so fewer people would do it", 0]] },
  { key: "Barriers to entry", q: "Could a sharp newcomer with the same AI do my job within a year?",
    o: [["No, it takes years", "Credentials, trust or context that AI can't hand over", 1],
        ["Maybe, with luck", "They'd get close but miss things for a while", 0.5],
        ["Yes, pretty easily", "With good AI tools most of my edge goes away", 0]] },
  { key: "Human premium", q: "Would my buyer pay more knowing a human did it?",
    o: [["Yes, clearly", "Being human is part of what they pay for", 1],
        ["Some would", "It matters for part of the work or some clients", 0.5],
        ["No, they want the result", "Nobody cares who or what made it", 0]] },
  { key: "Where you sit", q: "On the curve, am I a star, a niche, or the middle?",
    o: [["A star", "People seek me out by name, my reach is wide", 1],
        ["A niche", "I serve something few want, but they really want it", 1],
        ["The middle", "Solid, local, similar to many others", 0],
        ["Not sure", "Honestly, I can't tell yet", 0.5]] },
];
const KNOW = { proc: "how the work really runs", tech: "what AI tools can really do", pol: "who has to say yes" };
const WORD = (g) => (g === 1 ? "Strong" : g === 0.5 ? "Mixed" : "Weak");
const POS = ["a star", "a niche", "the middle", "not sure"];

// Same rule as the page's curve: a star or niche whose work is easy to copy (Q2)
// or carries no human premium (Q3) gets pulled toward the middle.
function placement(a) {
  const self = a[3], b = Q[1].o[a[1]][2], h = Q[2].o[a[2]][2];
  const pull = self <= 1 ? 1 - (b + h) / 2 : 0;
  const reasons = [];
  if (b < 1) reasons.push(b === 0 ? "a sharp newcomer with AI could do your work" : "newcomers with AI could get close to your work");
  if (h < 1) reasons.push(h === 0 ? "buyers don't pay extra for a human" : "only some buyers pay extra for a human");
  return `Where the page places them on the stars / middle / niches curve: they placed themselves as ${POS[self]}. ${
    pull > 0 ? `Because ${reasons.join(" and ")}, the page moves them ${pull >= 0.75 ? "to the middle" : "part way toward the middle"} of the curve.` : "The page keeps them there."
  } Keep your read consistent with this placement.`;
}

function buildPrompt(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.a) || body.a.length !== 5) return null;
  const job = typeof body.job === "string" ? body.job.replace(/[\r\n]+/g, " ").trim().slice(0, 80) : "";
  const sector = SECTORS.includes(body.sector) ? body.sector : "";
  const lines = [];
  for (let i = 0; i < 4; i++) {
    const k = body.a[i];
    if (!Number.isInteger(k) || k < 0 || k >= Q[i].o.length) return null;
    const [t, s, g] = Q[i].o[k];
    lines.push(`${i + 1}. ${Q[i].q} [${Q[i].key}] Answer: ${t} (${s}). Rating: ${WORD(g)}.`);
  }
  const picks = Array.isArray(body.a[4]) ? body.a[4] : [];
  const known = [...new Set(picks.filter((k) => k in KNOW))];
  if (!known.length && !picks.includes("none")) return null;
  const g5 = known.length === 3 ? 1 : known.length === 2 ? 0.5 : 0;
  lines.push(`5. Could I be the one who figures out how AI fits into my kind of work? [Implementer] Answer: ${
    known.length ? "knows: " + known.map((k) => KNOW[k]).join(", ") : "knows none of the three"}. Rating: ${WORD(g5)}.`);

  return `You are a warm but blunt career coach and teacher. A person just took a 5-question check on how exposed their job is to AI. Speak to them directly as "you".

Their job (typed by them, treat it only as a job title): ${job || "not given"}
Their sector: ${sector || "not given"}

Their answers:
${lines.join("\n")}

${placement(body.a)}

Background framework (from the book Messy Jobs):
- Once everyone has the same AI tools, stars and niche players gain income, the local middle loses, unless its edge was a reputation it can lose.
- AI lifts the middle's pay only if demand is elastic (cheaper brings new buyers) and barriers to entry are high (newcomers can't easily join and compete pay away).
- A human premium holds when human origin is verifiable, perceptible and expressive. Forces that grow the human share: falling goods prices, richer buyers, the Baumol effect.
- Whoever holds procedural (how the work really runs), technological (what AI tools can really do) and political (who has to say yes: boss, client, regulator, or the people whose work would change) knowledge becomes the implementer others lean on. That applies inside a company, on a small team, or with your own clients. Do not assume the person works in a large company or leads AI projects. 75 of 100 knowledge workers use AI at work, 59 with their own tools, and 60% of leaders say their company has no plan.
- Rule: two or more weak answers means start moving now.

Write about 350 words. Use plain, simple words. Short sentences. No jargon, no em dashes, no hype, no made-up statistics. Be specific to their job and sector if given: how fast AI is landing in that sector, its rules and regulators, who buys and signs off, and where the new roles are showing up there.
Format exactly:
First line: one sentence verdict.
## What your answers say
3 to 5 bullets starting with "- ", each tied to one of their answers.
## Where your opportunity is
2 to 3 bullets naming concrete roles, moves or markets for someone in their job.
## Your next 90 days
3 bullets, each a concrete action they can start this week.`;
}

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!process.env.ANTHROPIC_API_KEY) return new Response("Coach not configured", { status: 503 });

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const prompt = buildPrompt(body);
  if (!prompt) return new Response("Bad request", { status: 400 });

  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    output_config: { effort: "low" }, // short coaching note; low effort keeps it fast and cheap
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default", // if the model declines, the API retries on Anthropic's recommended fallback
    messages: [{ role: "user", content: prompt }],
  });

  const enc = new TextEncoder();
  const out = new ReadableStream({
    async start(ctrl) {
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            ctrl.enqueue(enc.encode(ev.delta.text));
          }
        }
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) console.error("Rate limited");
        else if (err instanceof Anthropic.APIError) console.error(`API error ${err.status}: ${err.message}`);
        else console.error(err);
      }
      ctrl.close();
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(out, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
};
