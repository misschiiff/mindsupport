# Mindsupport completion tracker

Updated 30 November 2026. This snapshot reconciles the checked-in production code with the owner’s latest report that live form submissions, reflections, and manager sign-in are working. The attached PRD itself is not present in this checkout, so this tracker also reflects the accepted requirements recorded during project work.

## Live status reported by the owner

- The production site is receiving free-call, session, and anonymous-message submissions.
- Submitted anonymous messages are reaching the manager for review and publication. Previously received messages that the owner has permission to publish are intentionally retained.
- Staff sign-in, message review/publication, and CSV export have been exercised by the owner.
- Website payments are out of launch scope. Paystack remains dormant and is not a launch blocker.

## Production features in the codebase

- Public forms submit to the Railway API; records are stored in PostgreSQL.
- Server-side Turnstile verification, request validation, idempotency, rate limits, and honeypot checks protect public form routes.
- The authenticated manager supports manual lead creation, booking requests, request confirmation/cancellation, follow-up email queuing, anonymous-message moderation, reflections, subscriber records, and CSV export.
- Lead editing and booking detail editing have now been added to the production manager. Changing a lead’s email clears the existing contact-permission flag. Booking confirmation still requires staff to record that a time was agreed with the client.
- Manager analytics now report database totals and lead-source aggregates. These do not include message text or subscriber identities.
- Booking forms now require a reachable phone number and store it on the lead for staff follow-up.

## Remaining before final hand-off

| Item | State | What closes it |
|---|---|---|
| Deploy the current manager and phone-field changes | Local source changed; not yet deployed | Push/deploy the updated `main` branch to Vercel and Railway, then confirm production is on the same revision. No database migration is required for these changes. |
| Verify lead and booking edits on production | Not yet live-verified | Edit a lead, edit a session type/status/time, and confirm the update persists after reload. Confirm email changes clear contact permission. |
| Verify phone collection end-to-end | Code updated; deploy and live check pending | Submit a free-call request and direct-session request with a phone number; confirm it appears in manager and CSV export. |
| Web traffic analytics | Still needs provider connection | Connect GA4 for visitors, page views, referrers/campaigns, device trends, and available aggregate age bands. This dashboard currently reports business-record activity only. GA4 measurement/property credentials and any demographic reporting configuration are not in this repository. |
| Resend delivery and subscriber lifecycle | Provider delivery is not owner-confirmed | Verify a real booking confirmation and staff follow-up email arrive; implement/verify the promised subscriber welcome email and unsubscribe handling. The subscriber manager currently states that welcome/unsubscribe delivery is not connected. |
| CSV → Google Sheets workflow | Export is implemented; direct Sheets sync is not | Download the CSV and import/open it in Google Sheets. There is no automatic Google Sheets connection, by design. |
| Retention and archive/delete controls | Not implemented / policy not set | Decide retention periods and whether staff need reversible archiving or deletion before adding destructive record controls. Current manager supports updating and cancelling, not deleting leads. |
| Final cross-browser acceptance | Owner has tested live forms; broad matrix not recorded | Check desktop/mobile and a second browser for key public routes, form success states, Reflections, downloads, manager edits, and CSV. |
| Project documentation | Several older README sections are stale | Reconcile deployment notes with the live state after these changes are deployed and provider checks are complete. |

## Current operating rules

- Booking submissions are requests, not confirmed appointments, until staff contact the person and agree the details.
- The free introductory call and paid session request are separate flows. Direct session options are 50 minutes, 2 hours, and 5 hours; no online payment is collected at launch.
- Anonymous posts remain separate from contact leads and subscriber records. Staff review and publication consent control what appears in Reflections.
- CSV export is the current Google Sheets hand-off. It is a download, not a live spreadsheet integration.
- Manager login recovery is a private administrator operation; there is no public password-reset endpoint.

## Release close-out order

1. Deploy the current source changes.
2. Verify the required phone number, saved lead edits, saved booking edits, status transitions, and CSV export on the production domain.
3. Confirm Resend delivery and decide whether subscriber welcome/unsubscribe emails are part of this launch.
4. Connect GA4 if live traffic reporting is required at launch; keep all form contents and personal contact data out of analytics.
5. Complete the final browser/device acceptance pass and update the README with the verified live configuration.
