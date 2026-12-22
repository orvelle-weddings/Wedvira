# WEDVIRA Recovery and Exit Runbook

**Current project:** jijqvteqnjozjdfrzynr (Postgres 17.12, Supabase Free plan).

## Critical status

- The project is on Supabase Free. Do not assume scheduled daily database backups are included.
- The live project has 42 applied migrations. Original SQL files are missing from both the current development branch and main.
- Structure-only snapshots in docs/database are evidence for recovery, not a complete restorable backup.
- All 22 live Edge Functions have source backups in supabase/functions. Live versions, verify_jwt flags and source bundle hashes are recorded in docs/operations/EDGE_FUNCTION_DEPLOYMENT_MANIFEST_2026-12-21.json.
- No customer-data export or isolated restore test has been completed.
- No production restore, provider migration, paid branch, or new project has been created.

## Last verified live inventory (2026-12-21)

- PostgreSQL extensions: pg_cron 1.6.4, pg_net 0.20.4, pg_stat_statements 1.11, pgcrypto 1.3, plpgsql 1.0, supabase_vault 0.3.2, uuid-ossp 1.1.
- cron.job exists but currently contains zero scheduled jobs.
- vault.secrets exists but currently contains zero rows.
- Three custom Storage object policies exist: wedding_cloud_delete_own_folder, wedding_cloud_read_own_folder and wedding_cloud_upload_own_folder.
- Two application Auth-user triggers exist: on_auth_user_created and trg_provision_wedvira_founder. The latter calls provision_wedvira_founder_workspace, whose live definition contains hard-coded founder account/contact details and was intentionally excluded from the shared schema snapshot. **This function definition has not yet been exported into owner-controlled encrypted recovery materials.** It remains an outstanding recovery task. Export it securely, keep the raw definition outside Git, and redact or redesign the hard-coded values before placing any function definition in Git.
- Storage also has platform-managed internal triggers. Do not copy or recreate Supabase-managed Storage triggers from an auth/storage schema dump.
- Storage bucket: wedding-cloud; private; 50 MiB maximum object size; allowed types are JPEG, PNG, WebP, PDF, DOCX and XLSX.
- storage.objects currently contains zero objects.
- LeadSetu and NeoDove integration records are marked active, but both last_received_at values are null and lead_source_events contains zero rows. Do not treat either source as live-tested until a real signed test event is received and replay/idempotency is verified.

## Step 1 — create a secure logical database export

Run these commands on a trusted computer with Docker and the current Supabase CLI installed. Get the connection string from the Supabase Dashboard Connect dialog. Prefer the session pooler unless your network supports the direct connection. Do not paste it into chat, GitHub, screenshots, or shell history.

~~~sh
mkdir -p wedvira-backup
chmod 700 wedvira-backup
umask 077

# Read the connection string locally; do not put it in a script or commit it.
read -rsp "Supabase database connection string: " SUPABASE_DB_URL
echo
export SUPABASE_DB_URL

# Current CLI reference uses --db-url for an explicit database URL.
supabase db dump --db-url "$SUPABASE_DB_URL" -f wedvira-backup/roles.sql --role-only
supabase db dump --db-url "$SUPABASE_DB_URL" -f wedvira-backup/schema.sql
supabase db dump --db-url "$SUPABASE_DB_URL" -f wedvira-backup/data.sql --use-copy --data-only \
  -x storage.buckets_vectors -x storage.vector_indexes -x storage.buckets_analytics

unset SUPABASE_DB_URL
~~~

The data export includes Auth user data such as password hashes, MFA factor secrets and active refresh tokens. Treat it as highly sensitive: encrypt it immediately, keep it outside Git, restrict access, and never upload it to a public file-sharing service. Keep the encryption key separately from the archive. Do not delete the only backup copy before a restore has been verified.

The CLI dump excludes Supabase-managed schema definitions such as auth, storage, cron and vault. The data export includes Auth and Storage table data, but custom policies/triggers on managed schemas, cron schedules, Vault secrets and Storage object bytes need separate handling below.

## Step 2 — preserve custom Auth / Storage policies and triggers

**Do not rely on `supabase db dump --schema auth,storage` as the only export.** Supabase's platform-to-self-hosted guide confirms that the standard platform dump filters managed schemas. The CLI's schema-pull behavior differs by diff engine/version; current documentation says customizations may be captured by `db pull`, but that command can alter migration history and is intentionally not part of this backup procedure.

Instead, capture the exact custom catalog definitions directly with `psql`. Re-enter the connection string locally (it was unset after Step 1). These exports are evidence for manual review, not scripts to replay wholesale:

~~~sh
read -rsp "Supabase database connection string: " SUPABASE_DB_URL
echo
export SUPABASE_DB_URL

psql -X --csv "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -c "
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('auth','storage')
order by schemaname, tablename, policyname
" > wedvira-backup/auth_storage_policies.csv

psql -X --csv "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -c "
select n.nspname as schema_name, c.relname as table_name,
       t.tgname as trigger_name, pg_get_triggerdef(t.oid, true) as trigger_definition,
       pn.nspname as function_schema, p.proname as function_name,
       pg_get_functiondef(p.oid) as function_definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
join pg_proc p on p.oid = t.tgfoid
join pg_namespace pn on pn.oid = p.pronamespace
where n.nspname in ('auth','storage') and not t.tgisinternal
order by n.nspname, c.relname, t.tgname
" > wedvira-backup/auth_storage_triggers_and_functions.csv

unset SUPABASE_DB_URL
~~~

The trigger export may contain hard-coded founder account/contact details inside `provision_wedvira_founder_workspace`. Keep these files encrypted and outside Git. Do not paste or publish their contents. Review each row and recreate only WEDVIRA-owned policies/triggers/functions on an isolated target. Never replay platform-managed Auth/Storage internals or blindly execute the exported definitions.

## Step 3 — export Storage objects separately

List all buckets and object paths, then download each object using the Storage API or an approved S3-compatible export method. Preserve:
- bucket names and public/private flags,
- file paths and object bytes,
- MIME type and cache-control metadata,
- bucket size limits and allowed MIME types.

A database dump does not include Storage object bytes. The last inventory showed one private bucket and zero objects; recheck immediately before export.

## Step 4 — preserve cron jobs and Vault secrets separately

The database dump excludes cron and vault schema definitions. If WEDVIRA uses scheduled jobs, export their schedules and commands from the live database and recreate them only after review on the isolated target. Keep job names, schedule strings, SQL commands and active/inactive state.

Vault secrets are not included in the database dump. Recreate required secrets from the owner's password manager or secret manager; never export them to plain text in this repository. Preserve secret names, owning service, rotation instructions and target environment separately from secret values.

## Step 5 — preserve application configuration

Maintain an encrypted, access-controlled offline copy of:
- required environment variable names and their current values,
- Auth email/OTP configuration and redirect URLs,
- Edge Function source and deployment settings,
- webhook provider configuration and rotation instructions,
- payment gateway credentials and webhook secrets,
- domain/DNS records and certificate renewal instructions.

Never store raw secrets in this repository or in plain-text backups. Use a password manager or encrypted archive controlled by the owner.

## Step 6 — migration-history recovery (read carefully)

The 42 migration versions in the live history table contain version/name metadata, not the original SQL bodies. The CLI migration fetch command fetches migration history metadata; it cannot recreate missing historical SQL.

The current CLI supabase pull command can pull config, migration history, current schema and Edge Function source. However, its database step updates the remote project's migration history table and may write/replace local migration files. Do not run supabase pull, db pull, migration repair, db push, or migration up against production as a recovery shortcut. First use a reviewed local checkout and dry-run; obtain owner approval before any command that changes hosted migration history.

A safe recovery path is:
1. Preserve the existing applied-history manifest and live schema snapshots.
2. Recover original migration SQL from trusted Git history, local developer machines or CI artifacts if any exist.
3. If original SQL cannot be recovered, create a new, reviewed baseline from a complete schema dump on a controlled local workspace; do not pretend it is the original 42 migrations.
4. Compare the baseline against the live schema and review all functions, triggers, RLS policies, grants, extensions, cron jobs and Vault dependencies.
5. Only then decide how to align a fresh non-production database's migration history. Never repair production history merely to make the repository look clean.

## Step 7 — verify restore in an isolated target

Only after a separate, owner-approved test database/host exists:
1. Restore roles, schema, and data using the official Supabase restore guidance, including default-privilege safeguards.
2. Re-enable required extensions and configure Auth, SMTP, JWT secrets, API keys and provider settings.
3. Review and apply custom Auth/Storage policies and triggers; recreate cron jobs and Vault secrets separately.
4. Deploy Edge Functions from the backed-up source and verify runtime settings.
5. Restore Storage buckets and objects separately.
6. Compare critical table counts, constraints, RLS policies, functions, triggers, grants and object inventories.
7. Test login, consent, lead intake, vendor access, admin authorization, notifications and payment sandbox flows.
8. Record restore time and data-loss window.

Do not restore over the live production project as a test. The Supabase platform-to-self-hosted guide recommends restoring to a test instance first, especially when service/Postgres versions differ.

## Step 8 — retain independent copies

Maintain at least two encrypted copies in separate owner-controlled locations, with one offline copy. Test opening and checksum verification periodically. The Git repository is for source and non-sensitive schema/migration history, not customer-data backups.

## Official references

- Platform-to-self-hosted restore guide: https://supabase.com/docs/guides/self-hosting/restore-from-platform
- Current CLI database dump reference: https://supabase.com/docs/reference/cli/supabase-db-dump
- Current CLI pull reference: https://supabase.com/docs/reference/cli/supabase-pull

**Recovery status (verified 2026-12-21):** Source backup and portable Docker CI verification are complete through GitHub Actions run #144 on commit `de76457` (consent tests, TypeScript, Next.js production build, Docker image build and runtime HTTP smoke test all passed). Run #143 was cancelled when a newer commit superseded it. Full database export, secure capture/review of the founder provisioning function, custom Auth/Storage policy/trigger export, cron/Vault preservation, and isolated restore are still outstanding. The Docker image has not yet been tested on an alternate owner-controlled host.

## CLI command verification (2026-12-21)

The database export commands in Step 1 were checked against the current official Supabase CLI reference and platform-to-self-hosted restore guide. The explicit connection-string flag is `--db-url` (not `--remote`); the commands above now use `--db-url "$SUPABASE_DB_URL"`. This is a documentation correction only. No database export was run and no production data or configuration was changed.

Official references:
- https://supabase.com/docs/reference/cli/supabase-db-dump
- https://supabase.com/docs/guides/self-hosting/restore-from-platform


## Managed-schema backup clarification (2026-12-21)

The earlier Step 2 command using `supabase db dump --schema auth,storage` was too broad and was not a dependable guarantee of capturing the customizations. It has been replaced with direct read-only catalog exports of custom policies and non-internal triggers/functions on `auth` and `storage`. These exports can include sensitive founder provisioning code; encrypt them immediately and keep them outside Git. This is documentation only: no production SQL was run and no database, Auth, Storage, or provider configuration was changed.

The current official Supabase restore guide confirms that the standard platform dump includes database schema/data, RLS policies, functions, triggers and Auth user data, while Storage object bytes and service configuration require separate handling. See the official restore guide and CLI documentation linked above.

## Development verification update (2026-12-22)

- GitHub Actions WEDVIRA CI run #150 completed successfully on commit `0a83e439ba1e2c62145d3002e5b28fa5e65f17e4`. Verified jobs include Edge Function consent tests, TypeScript, Next.js production build, portable Docker image build and Docker runtime HTTP smoke test.
- The development branch includes same-origin validation for login and auth-callback redirect targets, including rejection of protocol-relative and backslash-based targets. This is code-level and CI verification, not a real-user magic-link acceptance test.
- Vercel returned no preview deployment for this exact commit/branch at the time of this check. Production was not deployed or modified.
- The database backup and isolated restore gaps listed above remain open. No new database backup or restore is claimed by this update.
