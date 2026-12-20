# WEDVIRA

WEDVIRA is a mobile-first wedding discovery and planning platform for couples and wedding professionals.

## Stack
- Next.js 15 App Router + React 19 + TypeScript
- Supabase Auth and Postgres (RLS)
- Progressive Web App foundation for installable mobile web
- Vercel deployment

## Local setup
1. Install dependencies with `npm install`.
2. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the deployment environment.
3. Run `npm run dev`.

## Product areas
- Public discovery and vendor directory
- Couple account, wedding workspace and planning tools
- Vendor onboarding and vendor dashboard
- Admin and sales operations
- Subscriptions, booking and payment workflows

Never expose Supabase service-role keys or payment secrets in browser code. Apply and verify RLS policies before enabling private user data flows.
