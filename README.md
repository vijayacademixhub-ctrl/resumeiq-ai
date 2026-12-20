# ResumeIQ

ATS-friendly resume builder and resume-vs-job-description analyzer. Runs in the browser; nothing is stored on a server.

## Test

    node tests/analyzer.test.js

## Run
Open `index.html` directly, or for the optional AI features:

    cp .env.example .env     # then fill in LLM_API_KEY yourself
    node server.js           # http://localhost:3000

Provider options, how to get each key, and limits: see [docs/API_KEYS.md](docs/API_KEYS.md).

`.env` is git-ignored. The key is read only by `server.js` and never sent to the browser. Defaults use NVIDIA's OpenAI-compatible endpoint; change `LLM_BASE_URL` and `LLM_MODEL` to use another free provider.
