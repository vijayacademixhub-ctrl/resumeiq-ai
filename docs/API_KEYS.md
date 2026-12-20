# Running ResumeIQ's AI features locally: provider options

ResumeIQ's core analysis and builder need no key. The optional "AI polish bullets" button uses an **OpenAI-compatible chat API**, configured only through your local `.env`. Never commit `.env` (it is git-ignored) and never paste a key into chat or code.

Provider free tiers, limits and model names change often. The limit notes below are qualitative; confirm current numbers on each provider's page before relying on them.

## How to plug any provider in

1. `cp .env.example .env`
2. Set the three values for your provider (table below).
3. `node server.js` and open http://localhost:3000. The "AI polish bullets" button appears when AI is enabled; the terminal prints `(AI enabled)`.

Only `server.js` reads `.env`; the key is never sent to the browser. To switch providers, edit `.env` and restart.

## Options

| Provider | Get a key | `LLM_BASE_URL` | Example `LLM_MODEL` | Free-tier character |
|---|---|---|---|---|
| NVIDIA (build.nvidia.com) | Sign in at build.nvidia.com, open a model page, "Get API Key" | `https://integrate.api.nvidia.com/v1` | `meta/llama-3.1-70b-instruct` | Free development credits / rate-limited requests; for prototyping, not production |
| Groq | console.groq.com, API Keys | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | Free tier with per-minute and per-day request/token caps; very fast |
| Google Gemini | aistudio.google.com, "Get API key" | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.0-flash` | Free tier with per-minute/day caps; free-tier data may be used to improve products, so avoid real personal resumes |
| OpenRouter | openrouter.ai, Keys | `https://openrouter.ai/api/v1` | a model ending in `:free` | Free models have low daily request caps; availability varies |
| Mistral (La Plateforme) | console.mistral.ai, API Keys | `https://api.mistral.ai/v1` | `mistral-small-latest` | Free experimental tier with strict rate limits |
| Cerebras | cloud.cerebras.ai, API Keys | `https://api.cerebras.ai/v1` | `llama3.1-8b` | Free tier with token/day caps |
| **Claude API (Anthropic)** | console.anthropic.com, API Keys (needs billing set up; paid, per use) | set `LLM_PROVIDER=anthropic`; `LLM_BASE_URL=https://api.anthropic.com/v1` | `claude-haiku-5-5` (a small, cheap model; confirm the current id in their docs) | No free tier to rely on; pay per token. Use for real student data |
| Ollama (fully local) | Install from ollama.com, `ollama pull llama3.2` | `http://localhost:11434/v1` | `llama3.2` | No key, no cloud, no quota; limited by your hardware |

Example `.env` for Groq (use your own key):

    LLM_API_KEY=<your key>
    LLM_BASE_URL=https://api.groq.com/openai/v1
    LLM_MODEL=llama-3.3-70b-versatile

For Ollama leave `LLM_API_KEY` empty; `server.js` skips the key check for `localhost` URLs.

## Choosing

- **Privacy for real student resumes:** prefer Ollama (nothing leaves the machine). With any cloud provider, resume text is sent to that provider; read its data-use terms, especially on free tiers.
- **Fastest to start:** NVIDIA, Groq or Gemini.
- **Pilot at Jain University:** a shared key on a free tier will hit rate limits quickly with many students. Either keep AI optional (the app works without it) or move to a paid key / self-hosted model.

## Troubleshooting

- `AI is not configured`: `.env` missing or `LLM_API_KEY` empty (non-local URL). Restart after editing.
- `401/403` from the provider: key wrong, expired or not enabled for that model.
- `404` or model-not-found: change `LLM_MODEL` to one your account can use.
- `429`: rate limit reached; wait or switch provider.
- Rotate any key that was ever pasted into chat, a commit or a screenshot.

## Claude API: spending limit first
Before putting a Claude key in a live site, open the Anthropic Console and set a **monthly spend limit** (and low-balance / usage alerts) under its billing and limits settings; the exact menu names change, so follow their current docs. Start with a small limit, watch usage during the pilot, and raise it deliberately. Also keep `FREE_SCANS` low and the per-minute limit in `server.js` so one student cannot run up the bill. Example `.env`:

    LLM_PROVIDER=anthropic
    LLM_API_KEY=<your key>
    LLM_BASE_URL=https://api.anthropic.com/v1
    LLM_MODEL=claude-haiku-5-5

`server.js` talks to Claude's Messages API directly for this setting; all other providers use the OpenAI-style chat format.
