# Mindsupport API

Railway runs this Express API and PostgreSQL. Vercel serves the Next.js app from `frontend/`. Public forms write to PostgreSQL; staff use the authenticated `/manager` workspace. Website payments are intentionally disabled for the current lead-capture launch.

## Implemented

- Public free-call, direct-session, anonymous-message, subscriber, reflections, and like endpoints.
- Server-side Turnstile verification, schema validation, rate limiting, honeypot checks, idempotent form submissions, and strict origin controls.
- PostgreSQL/Prisma records for leads, bookings, messages, reflections, subscribers, staff sessions, and audit events.
- Staff authentication and role-protected manager APIs for creating and editing leads, creating/updating/cancelling booking requests, follow-up email queueing, message moderation, and CSV export.
- Manager aggregate metrics for lead, booking, message, reflection, subscriber, and lead-source counts.
- Resend outbox worker for request confirmations and staff follow-ups, with retries, safe provider error codes, and Resend message IDs for tracing accepted sends in the Resend dashboard.
- Staff follow-up emails can include one validated PDF up to 5 MB. The queued PDF bytes are removed after delivery or after the final failed attempt; only the filename remains in the email record.
- A `SENT` outbox status means Resend accepted the API request; it does not prove inbox placement. Check the email's event timeline in Resend for delivered, delayed, bounced, or suppressed outcomes.

## Known launch gaps

- The current analytics endpoint covers activity stored in this application. Visitor counts, page views, referral/device reporting, and aggregate age bands still require a GA4 property and reporting connection.
- The Reflections subscriber welcome email and unsubscribe lifecycle are not connected yet.
- CSV is downloaded and then opened/imported into Google Sheets. There is no live Sheets sync.
- Leads and bookings can be reversibly archived and restored. Permanent lead deletion is intentionally not exposed; agree retention requirements before adding it.
- There is no public staff password-reset flow. Staff recovery is a private administrator operation using `pnpm admin:recover` inside the API deployment environment.
- Paystack transaction creation and webhooks remain dormant. Do not represent any booking as paid or payment-confirmed.
- Booking requests do not automatically allocate clinician availability. Staff contact the person and agree the time before confirming.

## Local development

1. Copy `.env.example` to an untracked `.env` and use a local PostgreSQL database.
2. Run `pnpm install`, then `pnpm db:generate` and `pnpm db:validate`.
3. Apply local migrations with `pnpm db:migrate:dev` and start with `pnpm dev`.
4. `/health` checks process liveness; `/ready` also checks the database.

## Railway deployment

- Root directory: `/backend`
- Build: `pnpm build`
- Pre-deploy: `pnpm db:migrate:deploy`
- Start: `pnpm start`
- Keep Postgres private. Set API `DATABASE_URL` to its Railway private reference, `FRONTEND_ORIGIN` to the exact production origin, and `COOKIE_SECURE=true`.
- Keep `CLOUDFLARE_TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, and all other provider secrets in Railway only.
- After deploying, confirm `/health` and `/ready`, then confirm staff sign-in and a controlled form submission.

To create or recover a staff account, run the documented one-time CLI command from the API service environment with temporary `ADMIN_BOOTSTRAP_*` or `ADMIN_RECOVERY_*` variables. Remove those variables immediately after the operation. Never run a recovery command against an unverified database.

The owner-confirmed live status and final tasks are tracked in [`../frontend/WORK_IN_PROGRESS.md`](../frontend/WORK_IN_PROGRESS.md).
