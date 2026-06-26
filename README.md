# Family Cookbook

A self-hosted family cookbook with recipe browsing, meal building, week planning, shopping lists, photo uploads, and AI recipe parsing through either Anthropic or OpenAI.

Fresh installs start with an empty cookbook. Recipes are stored in the mounted SQLite database, not committed to the repository.

## Ports

- `4781` - production Docker app and API
- `4782` - local Vite dev client
- `4783` - local Vite preview

## Environment

Copy `.env.example` to `.env`, then choose an AI provider:

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-5
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
PORT=4781
CLIENT_PORT=4782
PREVIEW_PORT=4783
DATABASE_PATH=./data/cookbook.sqlite
UPLOAD_DIR=./uploads
CLIENT_ORIGIN=http://localhost:4782
```

Use `AI_PROVIDER=openai` to parse with OpenAI instead.

## Local Development

```bash
npm run install:all
npm run dev
```

Open `http://localhost:4782`.

## Docker

```bash
docker compose up --build
```

Open `http://localhost:4781`.

For Unraid, mount persistent storage to:

- `/app/data`
- `/app/uploads`

The SQLite database lives at `/app/data/cookbook.sqlite` inside the container.
