# WEDVIRA

WEDVIRA is a mobile-first wedding discovery and planning platform for couples and wedding professionals.

## Stack
- Next.js 15.5.31 (Maintenance LTS security patch) + React 19 + TypeScript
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
- Booking workflows and free launch access

## Launch safety
- Paid checkout is not offered on the launch pricing page.
- Metered AI requests remain disabled unless the owner explicitly enables them.
- Keep Supabase service-role keys and payment secrets out of browser code.
- Apply and verify RLS policies before enabling private user data flows.
- Run the WEDVIRA CI workflow and preview smoke tests before requesting production release approval.
