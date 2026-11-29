# Messy Jobs survey

Five questions on how cheap AI changes your job, based on the book *Messy Jobs*. A career coach (Claude) reads your answers, then the page charts where you sit on the income curve, how strong your human premium is, and how close you are to being the implementer.

## Files

- `index.html`: the whole page (HTML, CSS, JS in one file)
- `netlify/functions/coach.mjs`: serverless function at `/api/coach` that calls the Claude API
- `netlify.toml`: Netlify build settings

## Deploy on Netlify

1. In Netlify: Add new site > Import an existing project > GitHub > pick this repo. Leave the build command empty.
2. To turn on the live coach, add an environment variable `ANTHROPIC_API_KEY` (Site configuration > Environment variables), then redeploy.

Without the key, the page still works and shows built-in advice instead of the live coach.

## Cost

Each coach answer is one Claude API call (Claude Opus 5.5, low effort). Set a monthly spend limit in the Anthropic Console.
