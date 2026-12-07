# novelai

A standalone NovelAI image generation web studio and lightweight Express proxy built with React, Vite, Tailwind CSS, and Node.js.

## Features

- **Frontend (`artifacts/novelai-gen`)**: Dark-themed React + Vite UI with prompt/negative prompt editors, model/sampler/noise schedule selectors, steps/CFG/seed controls, SMEA/SMEA Dyn toggles, image download, and local history (persisted in `localStorage`).
- **API Proxy (`artifacts/api-server`)**: Express 5 backend forwarding generation requests to `https://api.novelai.net/ai/generate-image`, extracting PNG images from ZIP responses via `adm-zip`, and returning base64 image + seed.
- **API Key Privacy**: User-supplied NovelAI API keys stay in browser `localStorage` and are sent per-request without server-side persistence.

## Endpoints

- `GET /api/healthz` — Health check
- `POST /api/novelai/generate` — NovelAI image generation proxy

## Local Development

```bash
pnpm install
pnpm run typecheck
pnpm run build
PORT=8080 pnpm --filter @workspace/api-server run dev
```

## Docker Build

```bash
docker build -t novelai-studio .
docker run -d --name novelai-studio -p 8080:8080 -e PORT=8080 novelai-studio
```
