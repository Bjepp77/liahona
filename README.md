# Liahona

Private PWA for the approved Spiritual Impressions PRD v3 (Liahona).

## What this build covers
- Text capture with truthful save language (private cloud record vs. this device)
- Automatic filing that leaves uncertain fields blank
- Explore/search by exact terms, theme, people, reference, status, and legacy source
- Note detail, Raw/Finished two-status model, immutable original text, later reflections
- Permanent delete (remote delete confirmed before local removal)
- Installable shell, offline caching, iPhone home-screen support (apple-touch-icon + web app meta)
- Synthetic sample entries stay local-only and are never written to Firestore

## Code map
- `app.js` - the screens: capture, explore, note detail, import, sign-in.
- `firebase.js` - the only file that loads Firebase; holds the public web config.
- `classify.mjs` - automatic filing (themes, people, reference).
- `corpus.mjs` - corpus CSV import.
- `tokens.css` - colours, type sizes and spacing, including dark mode.
- `styles.css` - page frame, buttons, dialogs, phone tab bar, sign-in screen.
- `screens.css` - capture, note cards, explore and note detail.
- `service-worker.js` - offline cache.

## Hosting
Static front end on GitHub Pages (Bjepp77/liahona). Private per-user storage and Google sign-in via Firebase project liahona-27801 (Spark, $0). The approved user's Gmail address is the only allowed sign-in; Firestore rules are scoped private.

## Run
`npm run serve`, then open http://localhost:4173

## Test
`npm test` runs the unit tests.

`npm run test:e2e` runs the browser and accessibility tests (Playwright + axe, WCAG 2.1 AA) on a desktop and a phone screen. Firebase is replaced by an offline fake (`tests/e2e/fake-firebase.js`), so they never touch the live record. First run: `npx playwright install chromium`.

A GitHub Actions workflow that runs all three test sets on every pull request comes in a separate change.

`npm run test:rules` checks the Firestore security rules (`firestore.rules`) on the local Firebase emulator, which needs Java 11 or newer. It uses the offline project `demo-liahona` and never touches the live database.

## Security rules
`firestore.rules` lets only Brandon's verified Google account read or write, and only under `users/{his uid}/impressions`. Everything else is refused. The rules are not deployed automatically; deploy them with `npx firebase deploy --only firestore:rules --project liahona-27801` after review.

## Still pending (separate decisions)
- Real Drive mirror of the corpus (Apps Script against a copied test document first)
- Voice capture (cut per the $0 ruling; can return later)
- Corpus import after a reviewed copied-sample migration
