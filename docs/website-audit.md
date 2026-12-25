# Reokiy website audit and improvement plan

Scope covers the public portfolio, commission entry and order flows, shared admin guards, and selected admin read routes. The review used the repository and a local development instance with synthetic data. Production penetration testing, third-party systems, and a full WCAG conformance audit are outside this review.

## Security and privacy

| Finding | Fix | Expected effect |
| --- | --- | --- |
| The public commission page serialized payment settings even though only the authenticated order popup needs them. | Removed payment methods from the public page payload. The order endpoint still supplies them after checking ownership. | Payment instructions stay within the authorized order flow. |
| Shared cookie-authenticated guards relied on the session and cookie attributes for origin isolation. | Added origin and Fetch Metadata checks to admin, commission admin, and customer order mutation guards. | Browser writes from other origins fail at these guards before session or order work starts. Clients without browser origin headers still go through existing authentication. |
| Five admin reads started data or token work in parallel with authorization. | Moved authorization ahead of data access in accounts, calendar, codes, console home, and raffles. | Denied requests avoid the downstream work. Authorized requests now wait for the guard before starting reads. |
| The production dependency audit flagged high-severity advisories for es-toolkit and Zod. | Pinned the affected transitive dependencies to es-toolkit 1.53.1 and Zod 4.6.6. | The production lockfile re-audit reported zero known vulnerabilities at review time. [es-toolkit advisory](https://github.com/advisories/GHSA-mc5p-3gj7-h877) · [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| Structural CSP rules were report-only and private delivery responses used inline disposition. | Enforced object, base URL, and framing restrictions. Private files use a sandbox policy, and final deliverables download as attachments. Approved raster refs and previews remain inline. | Reduces the document surface exposed by downloads while retaining image previews. |

## Performance

| Change | Estimate | Basis |
| --- | --- | --- |
| Reused one order snapshot for the public commission page and its capacity calculation. | Two full order-list reads become one per page render, a 50% reduction in those reads. | Request-path count. The improvement in time depends on storage latency and order volume. |
| Stopped the signed-out profile refresh timer from issuing requests. | Up to about 120 idle profile requests avoided per continuously visible signed-out tab per hour. | Existing 30-second interval. Initial load, visibility refreshes and explicit events still work. |
| Authorize before starting admin reads. | Zero downstream data reads from the five audited handlers when authorization fails. | Guard ordering. Successful admin read latency may increase by the session lookup duration. |

## Accessibility

- Added visible-on-focus **Skip to main content** links to the portfolio and commissions pages, with matching focusable main landmarks.
- Converted the terms overlay to a native modal dialog, which isolates background controls. The close button receives initial focus, Escape works inside the terms frame, and closing returns focus to the opener.
- Used a same-origin and source-window check on messages from the terms iframe.

## Verification

- TypeScript, 41 commission and shop URL tests, two origin policy tests, and the admin route check passed.
- Local Edge confirmed the enforced structural CSP, omitted payment note in a synthetic public response, skip-link focus, and Escape from inside the terms iframe with focus restored.
- A clean temporary install of the patched production lockfile loaded both Recharts and Vercel Blob. This local module smoke test used Node 24, while the project deploys with Node 22.

## Next steps

| Priority | Work | Effort estimate | Improvement target or verification |
| --- | --- | --- | --- |
| 1 | Verify the deployed preview with owner, customer, signed-out, and keyboard-only sessions. Cover both hostnames, Discord sign-in, opening Terms from the order dialog, uploads, final downloads, and redemption. | 1–2 hours | Each documented flow passes with its expected identity and focus behavior. |
| 2 | Run repeatable mobile performance traces for the homepage and commission page. Inspect the 3D assets, media, fonts, and long tasks. Collect production field metrics after rollout. | 2–4 hours for baseline and triage | Aim for p75 LCP at or under 2.5 s, INP at or under 200 ms, and CLS at or under 0.1. Timing gains require a baseline. [Web Vitals](https://web.dev/articles/vitals) |
| 3 | Audit payment, upload, refund and redeem dialogs with keyboard, screen readers, high contrast, and 200% zoom. | 2–4 hours | Verify names, roles, focus order, error announcements and contrast against the relevant criteria. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| 4 | Inventory browser-facing mutations beyond the audited guards and evaluate full resource CSP enforcement on a preview with real WebGL, uploads, embeds and Turnstile. | 3–6 hours for inventory and first pass | Expand origin coverage where appropriate and enforce resource directives after compatibility checks. |

The performance estimates above count reads and requests. Production latency and Core Web Vitals still need measurement. The broader resource CSP remains report-only during compatibility evaluation.

References for the implemented controls. [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) · [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

## Follow-up fixes

- Expanded browser origin checks at the request boundary to admin and commission API routes, redemption, and Discord sign-out writes. Tests verified normal same-origin requests, rejected cross-origin writes, unchanged commission routing, and exclusions for bot, cron and OAuth callback routes.
- Added a keyboard-native reference picker, a label for pasted reference links, an upload progress label, and live announcements for upload, payment and order errors. The redeem input now points to its live status text. Local Edge opened the file picker with Enter and verified upload and redeem error messages in live regions using synthetic responses.
- Removed the duplicate portfolio offscreen observer and replaced recurring mascot DOM scans with observation of added or removed sections. This removes up to 20 full DOM scans per minute per mounted mascot layer. Edge also verified zero mascot preload hints when 3D was disabled. The two skipped assets total roughly 1.79 MiB on disk before browser caching or transport compression.
- Added **CSP_ENFORCE_PREVIEW=1** for the Vercel Preview environment. Redeploy a preview with this variable to enforce the existing resource policy and test WebGL, imagery, uploads, redeem, and Turnstile there. Verified that the flag cannot enable the full policy in Production. Production still enforces the structural policy.

The deployed-preview journey checks, production Web Vitals measurements, and full assistive-technology review require a deployed preview and provider access. The local checks above establish behavior on fixtures.
