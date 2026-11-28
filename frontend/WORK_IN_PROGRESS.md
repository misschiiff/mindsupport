# Mindsupport deployment and completion tracker

The production frontend and backend source are together on the repository's `main` branch. The former standalone prototype has been moved to `prototype-archive/index.html` and is not the production site.

## Current implementation

- Visitor pages and responsive navigation are in the Next.js app under `frontend/`.
- Free-call, session-request, anonymous-message, reflection-subscription, and staff-management flows call the Railway API in source.
- The API source includes Prisma migrations, staff authentication, Cloudflare Turnstile verification, request limits, idempotency, audit events, and a Resend email outbox.
- Staff can manage leads and requests and download a CSV for Google Sheets.
- Session requests are not confirmed until staff contact the person and agree the details. Website payments are out of scope for this launch; Paystack remains dormant.

## Live deployment still to confirm

| Area | Current state | Required next action |
|---|---|---|
| Railway source | `main` includes the pnpm workspace correction | Confirm service branch `main`, root directory `/backend`, and that the new build passes install and compilation. |
| Railway database | Postgres service exists; migrations still need to run | Keep it private; set API `DATABASE_URL` to the private Railway reference; run `pnpm db:migrate:deploy` as pre-deploy. |
| Railway API | Deployment not yet confirmed healthy | Configure production variables and API domain; confirm `/health` and `/ready`. |
| Vercel frontend | Project/domain settings not confirmed | Deploy branch `main` with root directory `/frontend`; set API URL and public Turnstile site key. |
| Cloudflare | Proxy/WAF state not confirmed | Route the website and API hostnames through Cloudflare; configure SSL, WAF, and Turnstile hostnames. |
| Resend | Code queues and sends emails; provider delivery not confirmed | Verify the sending domain and API key; send a controlled confirmation email and confirm delivery. |
| Staff access | Login and protected APIs are implemented | Apply migrations and privately create the first staff account, then sign in at `/manager`. |
| Production domain | Prototype must not be used | Point the domain to the Vercel frontend only after the API and frontend checks pass. |

## Before real visitor traffic

1. Confirm the Railway build uses the latest `main` commit and completes installation, Prisma generation, and compilation.
2. Confirm the migration succeeds and the API reports database readiness.
3. Configure Vercel's production API URL and Turnstile site key; use a separate staging backend for preview deployments.
4. Verify Cloudflare proxy/WAF and Resend domain status in their dashboards.
5. Create the first staff account, then check manager access and CSV export.
6. Run controlled end-to-end form and email checks with fictional details before directing visitors to the production domain.

Do not enter real client or sensitive health information into previews. The frontend source being present on `main` does not mean Railway, Vercel, DNS, Resend, or Cloudflare have completed their live configuration.
