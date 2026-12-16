# Messy Jobs survey

Five questions on how cheap AI changes your job, based on the book *Messy Jobs*. A career coach (Claude) reads your answers, then the page charts where you sit on the income curve, how strong your human premium is, and how close you are to being the implementer.

## Files

- `index.html`: the whole page (HTML, CSS, JS in one file)
- `netlify/functions/coach.mjs`: `/api/coach`, streams the career coach's read
- `netlify/functions/premium.mjs`: `/api/premium`, rates the job on the three human premium tests
- `netlify/lib/survey.mjs`: question data and input checks shared by both functions
- `netlify.toml`: Netlify build settings. The build step writes the site address into the link-preview tags.
- `og-image.png`: the 1200 x 627 preview image LinkedIn and others show when the link is posted

## Deploy on Netlify

1. In Netlify: Add new site > Import an existing project > GitHub > pick this repo. Leave the build command empty.
2. To turn on the live coach, add an environment variable `ANTHROPIC_API_KEY` (Site configuration > Environment variables), then redeploy.

Without the key, the page still works and shows built-in advice instead of the live coach.

## Cost

Each finished survey makes two Claude API calls (Claude Opus 5.5, low effort): the coach and the human premium rating. Set a monthly spend limit in the Anthropic Console.
