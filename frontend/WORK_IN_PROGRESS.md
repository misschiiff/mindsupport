# Mindsupport completion tracker

Updated 5 December 2026. This status reconciles the owner’s live review with the current source. The PRD itself is not present in this checkout, so the requested outcomes below are based on the recorded project conversation and the current implementation.

## Confirmed on production by the owner

- Public free-call, session-request, and anonymous-message forms submit successfully.
- Anonymous messages reach the manager for review. The owner confirms the published reflections are real submissions shared with permission and should remain public unless changed in the manager.
- Staff sign-in, moderation, reflection publishing, and CSV lead export have been exercised.
- Payments are out of scope for the current launch; the site does not collect payment.
- During the 5 December manager review, the Analytics section displayed `Route not found` and blank database totals. This was reproduced in the authenticated production manager. The current repository includes `GET /api/admin/analytics`; the live Railway API needs to be brought onto the matching backend revision and verified.

## Implemented in the current source, awaiting release review

- The Manager Analytics section is feature-flagged off for the live interface while its page and API implementation remain in the repository. Set `NEXT_PUBLIC_ENABLE_MANAGER_ANALYTICS=true` in the frontend deployment and rebuild when it is ready to return.
- Lead edit, session request creation, session detail, booking edit, and follow-up email actions now use separate side sheets. The lead row is reduced to contact identity and compact accessible icon actions.
- Reversible archive and restore controls are available for leads and bookings. Anonymous messages and subscribers have delete controls; reflection publication can be changed between public and private. A migration adds archive timestamps.
- Database-backed analytics are implemented at `/api/admin/analytics`; traffic reporting from GA4 remains a separate provider integration.
- Booking forms collect a phone number for staff follow-up.
- `/therapy-questions` answers service-process questions without making clinical claims or inventing clinician credentials. It is linked internally and included in the sitemap.
- `/mind-support` now gives a plain-language, source-linked explanation of mind and mental wellbeing, links to safe first steps, and is included in the sitemap. Organization structured data names the brand as both “Mindsupport” and “Mind Support.”
- The Reflections page server-renders consented public reflections when the API URL is configured and reachable; browser fetching remains as a fallback. Public reflection text is not copied into the new service answers page.
- Favicon and Apple touch icon routes, page metadata, social sharing metadata, and the full Mindsupport logo on downloaded reflection cards are present in the current source.
- `/say` has a standalone light page style for hard refresh, while in-app navigation opens that same page in a route sheet. The production refresh and repeat-open behavior still needs one final live acceptance check.
- The mobile menu has one booking call to action. Route sheets keep the site navigation above the sheet layer.

## Remaining before final hand-off

| Item | State | What closes it |
|---|---|---|
| Release the current source | Local changes build successfully; not yet deployed from this working tree | Review the changes, then push/deploy the intended revision to Vercel and Railway. Railway must serve the backend revision containing `/api/admin/analytics`. |
| Fix and verify manager analytics on production | Live route currently returns `Route not found` | After Railway redeploy, sign in and confirm the 30-day totals and lead-source counts load. If still missing, check Railway’s root directory/build/start configuration and deployed commit. |
| Verify lead and booking sheets on production | UI changes not yet live | Edit a lead; create a session request; view/edit agreed date, time and status; open and close the email follow-up sheet. Confirm saved values persist after refresh and email permission remains enforced. |
| Verify `/say` refresh and repeat-open behavior | Source includes the standalone light background and route-sheet cleanup; production retest pending | Test direct navigation, hard refresh, open/close/reopen from the header, and reload after a slow response on desktop and mobile. |
| Verify phone collection after release | Field is in source; live confirmation pending | Submit a free-call and direct-session request with a reachable phone number; confirm it appears in the manager and CSV. |
| Connect website traffic analytics | No GA4 tag or reporting integration is configured in source | Create a GA4 web stream, add its Measurement ID to the frontend deployment, and separately configure a secure GA4 Data API connection for aggregate dashboard reports. Keep form contents, reflection text, and contact details out of analytics. |
| Confirm outbound email and subscriber lifecycle | Not confirmed: production Manager shows an existing request-confirmation email as failed. The current worker discards Resend's structured rejection and does not save the provider message ID. Public DNS resolves a Resend DKIM key, a `send` SPF path, and DMARC `p=none`; DNS alone does not prove the Resend domain/account or Railway credentials are correct. | Deploy the API diagnostic update and migration; inspect the provider error code in Manager; verify Resend's domain/sending status and Railway `RESEND_API_KEY`/`RESEND_FROM_EMAIL`; then send a controlled test to an owner-provided mailbox and review its Resend event timeline. Separately decide whether welcome and unsubscribe handling for Quiet Insights belongs in launch scope. |
| Search Console and query measurement | Not verified | Verify the domain in Google Search Console using a DNS TXT record, submit `/sitemap.xml`, and use actual query/impression data to refine the answers pages. Broad terms such as “mind” and “support” are not realistic guaranteed top placements; branded and relevant service queries are the measurable goals. |
| Final browser/device acceptance | Owner has confirmed forms work; broad post-release matrix remains | Check public forms, Reflections, downloads, route sheets, and manager actions on desktop/mobile and another browser. |

## Operating rules

- Booking submissions are requests, not confirmed appointments, until staff contact the person and agree a time.
- The free introductory call and direct session request are separate flows. Website payment is disabled.
- Anonymous messages stay separate from leads and subscriber records. Only consented, reviewed reflections are public.
- CSV is a download for opening/importing in Google Sheets; there is no live Sheets sync.
- Manager login recovery is a private administrator operation; there is no public password-reset endpoint.
- Online enquiries from outside Nigeria are welcome; the team confirms availability for a person’s location before arranging a session. Do not invent an in-person service area or clinician credentials.
