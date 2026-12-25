# WEDVIRA Portable Node.js Deployment

This is an alternate deployment path for continuity testing. It does not replace or modify the current Vercel production deployment.

## Requirements

- Docker Engine or another OCI-compatible container runtime.
- Node.js 22 is used inside the container.
- The existing Supabase project URL and publishable key.
- Runtime environment variables required by the app, supplied securely at run time.

No new hosting provider, paid account, or infrastructure project is created by this runbook.

## Build

The Supabase URL and publishable key are public client configuration and are embedded at build time by Next.js. Use the same values already configured for the current deployment:

```sh
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" \
  -t wedvira:local .
```

Do not put service-role keys, payment secrets, webhook secrets, or AI provider keys in Docker build arguments.

## Run locally

Create a local, untracked `.env.production` file containing only the runtime server-side variables required by the application. Do not commit it or send it in screenshots.

```sh
docker run --rm \
  --env-file .env.production \
  -p 3000:3000 \
  wedvira:local
```

Open `http://localhost:3000` and run the smoke tests below.

## Smoke tests

- Public home page loads.
- Vendor directory loads.
- Login page and magic-link callback load.
- Customer wedding workspace requires authentication.
- Vendor onboarding requires authentication and server-side validation.
- Admin leads route requires owner/admin authorization.
- Public lead intake stores only consented data and defaults vendor-sharing consent to false.
- Booking and quote routes enforce authenticated user and role checks.
- Payment creation and webhook verification are tested only in gateway sandbox mode.
- AI Commander remains disabled unless an owner-approved metered-usage budget is explicitly configured.

## Limitations / not yet proven

- This Dockerfile has been committed but has not yet been built or smoke-tested in this environment.
- The repository currently has no npm lockfile; dependency resolution is therefore not fully reproducible. Do not treat this as a release-grade immutable build until a lockfile is committed and CI uses `npm ci`.
- The live Supabase project has 42 applied migrations, but their original SQL migration files are not currently present in the repository. A structure snapshot and non-sensitive routine/trigger snapshot have been captured for recovery work. They are not a substitute for the original ordered migrations or a tested clean-database restore.
- A successful local container start does not prove database portability, payment portability, or production disaster recovery.

## Safety

Never point an experimental container at production for destructive testing. Do not enable paid services or upgrade any provider as part of this procedure. Keep the existing production deployment untouched until a separate, approved cutover plan exists.
