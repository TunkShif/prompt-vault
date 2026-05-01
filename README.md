# Prompt Vault

Prompt Vault is a private prompt library built with React Router 7 and deployed to Cloudflare Workers. Users sign in with GitHub, save reusable prompt text, upload a preview image, and manage their saved prompts from an authenticated dashboard.

## Features

- GitHub sign-in powered by Better Auth.
- Authenticated prompt CRUD backed by Cloudflare D1 and Drizzle ORM.
- Preview image uploads stored in Cloudflare R2.
- Client-side preview image compression before upload.
- Paginated dashboard with copy, edit, delete, and detail views.
- Tailwind CSS and shadcn-style UI primitives.

## Tech Stack

- React 19 and React Router 7
- TypeScript
- Cloudflare Workers, D1, and R2
- Better Auth
- Drizzle ORM and Drizzle Kit
- Tailwind CSS
- Biome

## Project Structure

```text
app/
  components/        Shared app and UI components
  db/                Drizzle client and schema
  hooks/             Shared React hooks
  lib/               Auth, prompt, and utility helpers
  routes/            React Router route modules
drizzle/             D1 migrations and Drizzle metadata
public/              Static assets
workers/app.ts       Cloudflare Worker entrypoint
wrangler.jsonc       Cloudflare Workers configuration
```

## Prerequisites

- Node.js compatible with the current Vite and Wrangler versions.
- pnpm.
- Cloudflare account resources for D1 and R2 when running against deployed infrastructure.
- GitHub OAuth app credentials for authentication.

## Environment

Runtime bindings and secrets:

- `DB`: Cloudflare D1 database binding.
- `PROMPT_VAULT_BUCKET`: Cloudflare R2 bucket binding.
- `BETTER_AUTH_URL`: public app URL used by Better Auth.
- `BETTER_AUTH_SECRET`: Better Auth secret.
- `GITHUB_CLIENT_ID`: GitHub OAuth client ID.
- `GITHUB_CLIENT_SECRET`: GitHub OAuth client secret.

The D1 database and R2 bucket bindings are configured in `wrangler.jsonc`. Keep secrets out of source control and set them through local Cloudflare/Wrangler configuration or the Cloudflare dashboard.

After changing Cloudflare bindings in `wrangler.jsonc`, regenerate Worker types:

```bash
pnpm run cf-typegen
```

## Installation

Install dependencies:

```bash
pnpm install
```

## Development

Start the React Router dev server:

```bash
pnpm run dev
```

The app is served locally by the development server, typically at `http://localhost:5173`.

## Database

Generate a Drizzle migration after schema changes:

```bash
pnpm run db:generate
```

Apply migrations to the local D1 database:

```bash
pnpm run db:migrate:local
```

Apply migrations to the remote D1 database:

```bash
pnpm run db:migrate:remote
```

## Verification

Run type checking:

```bash
pnpm run typecheck
```

Create a production build:

```bash
pnpm run build
```

Format app code with Biome:

```bash
pnpm run format
```

## Preview

Build and serve the app with Vite preview:

```bash
pnpm run preview
```

## Deployment

Build and deploy to Cloudflare Workers:

```bash
pnpm run deploy
```

To upload a Worker version for preview or staged rollout:

```bash
pnpm exec wrangler versions upload
```

Promote or progressively roll out an uploaded version:

```bash
pnpm exec wrangler versions deploy
```
