# Mindsupport Psychotherapy Ltd

This repository contains the production website and its backend. Both Railway and Vercel deploy from the `main` branch; each service uses a different root directory:

- **Vercel frontend:** `/frontend`
- **Railway API:** `/backend`
- **Railway PostgreSQL:** private database service, connected to the API through Railway's private reference variable

The old standalone HTML prototype has been moved to `prototype-archive/index.html`. It is retained only as a historical design reference and is not the production website.

## Local development

Run the frontend from `frontend/` with `pnpm install` and `pnpm dev`. Run the API from `backend/` with `pnpm install` and `pnpm dev`. Use local environment files for development only; never commit secrets.

## Production launch scope

The site captures free-call requests, session requests, anonymous messages, and reflection subscriptions. Staff manage records through the authenticated manager area. Session requests are not confirmed until staff agree the details with the visitor. **The site does not take payments at launch.** Paystack code is reserved for a later phase. Lead export is a CSV that staff can open in Google Sheets.

## Current completion status

The owner has confirmed that live public forms submit successfully, reflections can be reviewed and published, manager sign-in works, and leads can be exported. See [`frontend/WORK_IN_PROGRESS.md`](frontend/WORK_IN_PROGRESS.md) for the reconciled completion tracker, deployment items, and remaining provider connections. That tracker is the current status source; older integration notes may describe an earlier setup stage.

## Deployment configuration

1. Railway API service: root `/backend`; build `pnpm build`; pre-deploy `pnpm db:migrate:deploy`; start `pnpm start`.
2. Keep PostgreSQL private and set the API's `DATABASE_URL` to a Railway private reference variable.
3. Vercel project: root `/frontend`; set the public API origin and Turnstile site key in Vercel; keep secrets in Railway only.
4. Configure the production domain to the Vercel frontend through Cloudflare, and configure the API custom domain through Cloudflare to Railway.
5. After code updates, verify `/health`, `/ready`, staff sign-in, Turnstile, email delivery, manager edits, and form submissions on the production domain.

See `backend/README.md`, `frontend/README.md`, and `frontend/BACKEND_INTEGRATION.md` for implementation details.
