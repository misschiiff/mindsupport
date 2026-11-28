# Mindsupport production frontend

This is the Next.js website intended for the public domain. Deploy it from the repository's `main` branch with the Vercel **Root Directory** set to `/frontend`. Do not deploy the archived root prototype.

## Routes

- `/` — visitor home and support pathways
- `/start`, `/book`, `/sessions` — request a free introductory call or a session
- `/say` and `/say/[slug]`, `/message` — anonymous message entry
- `/reflections` — public reflections and email subscription
- `/manager` — staff sign-in and management workspace
- `/work-in-progress` — project status page

## Local development

```powershell
cd frontend
pnpm install
pnpm dev
```

The frontend sends public submissions to the backend API; it does not save production submissions to local browser storage. For local development, set `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in an untracked local environment file. Do not use production records for local development.

## Vercel settings

- Git branch: `main`
- Root Directory: `frontend`
- Framework: Next.js
- Build command: `pnpm build`
- Production variables: `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY`

The API URL and site key are public configuration. Keep the database URL, Turnstile secret, and Resend API key in the Railway API environment only. No payment is taken on the site at launch; Paystack remains deferred.
