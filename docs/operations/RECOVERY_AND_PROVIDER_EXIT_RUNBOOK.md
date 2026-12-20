# WEDVIRA Recovery and Exit Runbook

**Current project:** `jijqvteqnjozjdfrzynr` (Postgres 17.12, Supabase Free plan).
**Purpose:** Make a complete recovery/export independent of a single provider. This runbook is intentionally manual until the first successful restore has been tested.

## Critical status

- The project is currently on the Supabase Free plan. Do not assume scheduled daily database backups are included.
- The live project has 42 applied migrations. Their SQL files are missing from both the current development branch and `main`.
- Structure-only snapshots are in `docs/database/`; they are evidence for recovery, not a complete restorable backup.
- Supabase database dumps do not include Storage objects. Those need a separate object export.
- No production restore, provider migration, paid branch, or new project has been created.

## Step 1 — create a secure logical database export

Run these commands on a trusted computer with Docker and the Supabase CLI installed. Use the database connection string from the Supabase Dashboard **Connect** dialog. Prefer a secure session-pooler or direct connection string. Do not paste it into chat, GitHub, screenshots, or shell history.

```sh
mkdir -p wedvira-backup
chmod 700 wedvira-backup
umask 077

# Set this locally in your shell from the Dashboard; never commit it.
read -rsp "Supabase database connection string: " SUPABASE_DB_URL
echo
export SUPABASE_DB_URL

supabase db dump --db-url "$SUPABASE_DB_URL" --role-only -f wedvira-backup/roles.sql
supabase db dump --db-url "$SUPABASE_DB_URL" -f wedvira-backup/schema.sql
supabase db dump --db-url "$SUPABASE_DB_URL" --use-copy --data-only -f wedvira-backup/data.sql

unset SUPABASE_DB_URL
```

Keep these files encrypted and outside the Git repository. Database exports contain personal data, auth records, and possibly sensitive business records.

## Step 2 — export Storage objects separately

List all buckets and object paths, then download each object using the Storage API or an approved S3-compatible export method. Preserve:
- bucket names and public/private flags,
- file paths and object bytes,
- MIME type and cache-control metadata,
- bucket size limits and allowed MIME types.

Do not assume that restoring the database restores the object bytes. The database only contains Storage metadata.

## Step 3 — preserve application configuration

Maintain an encrypted, access-controlled offline copy of:
- required environment variable names and their current values,
- Auth email/OTP configuration and redirect URLs,
- Edge Function source and deployment settings,
- webhook provider configuration and rotation instructions,
- payment gateway credentials and webhook secrets,
- domain/DNS records and certificate renewal instructions.

Never store raw secrets in this repository or in plain-text backups. Use a password manager or encrypted archive controlled by the owner.

## Step 4 — verify restore in an isolated target

Only after a separate, owner-approved test database/host exists:
1. Restore roles, schema, and data using the official Supabase self-hosting restore guidance.
2. Re-enable required extensions and configure Auth, SMTP, JWT secrets, and API keys.
3. Deploy Edge Functions from source.
4. Restore Storage buckets and objects separately.
5. Compare critical table counts, constraints, RLS policies, functions, triggers, and object inventories.
6. Test login, consent, lead intake, vendor access, admin authorization, notifications, and payment sandbox flows.
7. Record restore time and data-loss window.

Do not restore over the live production project as a test.

## Step 5 — retain independent copies

Maintain at least two encrypted copies in separate owner-controlled locations, with one offline copy. Test opening and checksum verification periodically. The Git repository is for source and non-sensitive schema/migration history, not customer-data backups.

## Official reference

Supabase's platform-to-self-hosted restore guide: https://supabase.com/docs/guides/self-hosting/restore-from-platform

It documents separate `roles.sql`, `schema.sql`, and `data.sql` exports with `supabase db dump`, and explains that Storage objects and Edge Functions need separate migration steps.
