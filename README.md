# ΕΟΠΠΕΠ Ψυκτικοί — v2.0

Unofficial Greek exam-preparation app. No accounts, server, dependencies or achievements.

## GitHub Pages update
1. Extract the ZIP. Upload **all files inside it** to the root of your existing repository (same folder as the old `index.html`). Do not upload the ZIP itself. Replace `index.html`; commit to `main`.
2. Keep Settings → Pages → Deploy from a branch → `main` → `/ (root)` as before.
3. Check Actions for a successful Pages deployment and open your existing website link. Refresh. Future updates to an installed/cached app may require closing all tabs and reopening once the new service worker has installed.
4. Check on a real phone: open an exam, zoom a diagram, pause and resume. Check Settings → Offline; after caching completes, turn on airplane mode and reopen. Installation depends on browser support (Safari on iOS: Share → Add to Home Screen).

## Notes
- The original 200 questions, 225 image fragments, answer keys and scoring model are preserved. Image pixels were verified after lossless conversion. The mock uses 30 theory and 10 practice questions, 120 minutes, equally weighted sections and a pass threshold of 10/20 before rounding, as in the previous release. The prior version's regulatory uncertainties and conservative multiple-answer grading remain documented under the exam rules.
- Study categories are editorial, not EOPPEP categories. Practice scores are indicative, unlike the official simulation. Study mode checks single answers immediately; multiple-answer and matching questions use a check button.
- The countdown keeps running when an official exam is saved. Expired exams are submitted when the app is opened again. Statistics count completed sessions and attempted answers. The last 100 sessions are kept; mastery requires three consecutive fully correct attempts. Progress stays on each browser/device; export/import replaces the local data after confirmation. No sync or analytics.
- PWA cache needs HTTPS and a successful full download. Browser policies can evict data. Files can also be opened locally, but install/offline caching requires HTTPS. Local file storage depends on browser support.
- Tests: Chromium embedded page with exact packaged code, simulated localStorage, desktop 1440px, mobile 360/390px and tablet 768px; exam generation, 20/20 scoring, flags, bookmarks, resume, study mode, bank, zoom, export/import and responsive layout passed. Direct local URL navigation was blocked by the test environment, so actual GitHub Pages service-worker caching, installation and physical phones have not been verified. No official endorsement is implied. Verify permission to redistribute source material publicly.
