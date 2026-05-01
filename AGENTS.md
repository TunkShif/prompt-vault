# Repository Guidelines

## Project Structure & Module Organization

This is a React Router 7 application targeting Cloudflare Workers. Application code lives in `app/`: route modules are in `app/routes`, shared shadcn UI components are in `app/components/ui`, hooks are in `app/hooks`, and app utilities/auth/database clients are in `app/lib` and `app/db`. Worker entry code is in `workers/app.ts`. Database migrations and Drizzle metadata live under `drizzle/`. Static assets are in `public/`, while global styles and theme tokens are in `app/app.css`.

## Build, Test, and Development Commands

Use `pnpm` for package scripts.

- `pnpm run dev`: start the React Router development server. Normally you don't need to run this.
- `pnpm run build`: create a production build.
- `pnpm run preview`: build and serve the app with Vite preview.
- `pnpm run typecheck`: generate Cloudflare and React Router types, then run `tsc -b`.
- `pnpm run format`: format the repository with Biome.
- `pnpm run db:generate`: generate Drizzle migrations.
- `pnpm run db:migrate:local`: apply D1 migrations locally.
- `pnpm run db:migrate:remote`: apply D1 migrations remotely.
- `pnpm run deploy`: build and deploy with Wrangler.

## Coding Style & Naming Conventions

Write TypeScript and React components using existing project patterns. Prefer shadcn UI primitives from `app/components/ui` before adding new visual abstractions. Use route filenames that match React Router paths, for example `app/routes/login.tsx` and `app/routes/api.auth.$.tsx`. Keep components and exported functions in `PascalCase`; local functions and variables should use `camelCase`. Formatting is handled by Biome, so run `pnpm run format` before committing.

## Testing Guidelines

No dedicated test framework is currently configured. For now, validate changes with `pnpm run typecheck`, `pnpm run build`, and targeted manual testing in `pnpm run dev`.

## Commit & Pull Request Guidelines

Recent history uses concise Conventional Commit-style subjects, such as `feat(auth): set up better-auth with GitHub OAuth provider`, `refactor(db): prompt schema change`, and `chore: format code`. Keep commit messages short, scoped, and imperative where possible. Pull requests should include a summary of user-facing changes, verification commands run, related issues, and screenshots for UI updates.

## Security & Configuration Tips

Do not commit secrets. Required runtime bindings include `DB`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET`; keep local values in environment-specific configuration. Rerun `pnpm run cf-typegen` after changing `wrangler.jsonc` bindings.

<!-- react-router-guidelines-start -->

- `data` property in `meta` function args is deprecated, use `loaderData` instead.

<!-- react-router-guidelines-end -->
