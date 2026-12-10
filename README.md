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

## Hosting
Static front end on GitHub Pages (Bjepp77/liahona). Private per-user storage and Google sign-in via Firebase project liahona-27801 (Spark, $0). The approved user's Gmail address is the only allowed sign-in; Firestore rules are scoped private.

## Run
`npm run serve`, then open http://localhost:4173

## Test
`npm test` runs the unit tests.

`npm run test:rules` checks the Firestore security rules (`firestore.rules`) on the local Firebase emulator, which needs Java 11 or newer. It uses the offline project `demo-liahona` and never touches the live database.

## Security rules
`firestore.rules` lets only Brandon's verified Google account read or write, and only under `users/{his uid}/impressions`. Everything else is refused. The rules are not deployed automatically; deploy them with `npx firebase deploy --only firestore:rules --project liahona-27801` after review.

## Still pending (separate decisions)
- Real Drive mirror of the corpus (Apps Script against a copied test document first)
- Voice capture (cut per the $0 ruling; can return later)
- Corpus import after a reviewed copied-sample migration
