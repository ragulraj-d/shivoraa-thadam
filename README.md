# SHIVORAA THADAM

*Thadam* (தடம் — "trace, footprint") is real-time website analytics with a gamified, claymorphism dashboard. Add a site, paste one `<script>` tag into its `<head>`, and visits stream in live. You get country, browser, OS and device for each visit, plus levels, XP, streaks, daily quests and trophies.

Written in TypeScript and built with Vite. Hosted on Firebase Hosting, with Firestore and Google sign-in.

**Live:** https://thadam.shivoraa.in (also https://shivoraa-thadam.web.app)

## Project structure

```
SHIVORAA THADAM/
├── index.html                  # page markup (Vite entry)
├── public/                     # copied as-is: favicon.svg, robots.txt
├── src/
│   ├── main.ts                 # boot: pick backend, wire events, start auth
│   ├── types.ts                # Site, Visit, SyncCode, stats types
│   ├── styles.css              # claymorphism theme
│   ├── core/
│   │   ├── config.ts           # Firebase config, IS_LOCAL
│   │   ├── backend.ts          # Store / AuthService interfaces
│   │   ├── firebase-backend.ts # Firebase modular SDK (lazy-loaded in production)
│   │   ├── local-backend.ts    # localhost demo backend (localStorage, no sign-in)
│   │   ├── db.ts               # data layer: sites, visits, sync codes, migration
│   │   ├── state.ts            # session state
│   │   └── stats.ts            # dates + per-site analytics
│   ├── ui/
│   │   ├── actions.ts          # delegated data-action click handling
│   │   ├── dom.ts              # $, esc, fmtN, toast, clipboard
│   │   ├── charts.ts           # Chart.js wrappers
│   │   ├── game.ts             # levels, XP, streaks, quests, trophies
│   │   ├── modals.ts           # Add Site / Rename
│   │   └── sidebar.ts          # site list, player card, context menu, drawer
│   └── features/
│       ├── auth.ts             # sign-in screen + session start/stop
│       ├── overview.ts         # Base Camp
│       ├── site-view.ts        # per-site live dashboard
│       ├── sites.ts            # navigation + site CRUD
│       ├── snippet.ts          # tracking-snippet generator
│       └── sync.ts             # cross-account read-only sharing
├── firebase/
│   └── firestore.rules         # shared with the Feedback repo — keep identical
├── firebase.json               # hosting site "shivoraa-thadam", serves dist/
└── .firebaserc                 # default project: shivoraa
```

Markup never uses inline `onclick`. Elements carry `data-action="…"` attributes, and `main.ts` registers one handler per action.

## Develop

```bash
npm install
npm run dev         # http://localhost:5000
npm run typecheck   # tsc --noEmit
npm run build       # type-check + production build into dist/
npm run preview     # serve dist/ locally
```

On `localhost` there is **no sign-in**. The app uses a demo backend stored in the browser (`localStorage`). It has three sample sites, and a new fake visit arrives every few seconds. The ♻️ button on the player card resets the demo data.

## Deploy

```bash
firebase login
npm run deploy:hosting   # build + deploy to https://shivoraa-thadam.web.app
npm run deploy:rules     # Firestore rules (shared with Shivoraa Feedback, see below)
```

Thadam shares the `shivoraa` Firebase project, its Auth users and its `(default)` Firestore database with Shivoraa Feedback. A database has a single rules file, so `firebase/firestore.rules` here and `firestore/firestore.rules` in the Feedback repo must stay identical: whichever repo deploys last replaces the rules for both apps. Edit both copies together.

Sign-in runs on whichever hosted domain is open (`HOSTED_DOMAINS` in `src/core/config.ts`). Every such domain must be listed in **Firebase console → Authentication → Settings → Authorized domains**, and in the Google OAuth web client (the one Firebase's Google provider uses) as a JavaScript origin `https://<domain>` and a redirect URI `https://<domain>/__/auth/handler`.

## Security

- HTTPS on Firebase Hosting uses TLS 1.3 with the hybrid post-quantum key exchange X25519MLKEM768 in browsers that support it.
- `firebase.json` sets a strict Content-Security-Policy (only this site, Google sign-in, Firebase APIs, Google Fonts and flag images), `frame-ancestors 'none'`, `X-Robots-Tag: noindex…` and `Cross-Origin-Opener-Policy: same-origin-allow-popups` (required by the sign-in popup).
- `robots.txt` disallows all crawlers (search and AI). This is a request that well-behaved crawlers honour, not an enforcement.
- HSTS is set by Firebase Hosting itself.
- Data access is enforced server-side by `firebase/firestore.rules`:
  - `sites/{siteId}` records the owning account, claimed once by the first Google account that adds the site ID and never transferred.
  - Visits are readable only by the site's owner and by accounts the owner shared with through a sync code.
  - Only claimed sites accept visits from the tracking snippet, and every visit field is type- and size-checked.
  - Sync codes can be fetched only by their exact code, never listed. Codes and site IDs come from `crypto.getRandomValues`.
  - Only Google sign-in accounts can use Thadam data, even though the shared project allows other providers.
- Anything the browser downloads (HTML, JS, CSS) can always be viewed by the visitor.

## Notes

- The Firebase web config in `config.ts` is public by design. Access is enforced by `firebase/firestore.rules`.
- Visit documents can be created without auth, because tracking snippets write them. The rules check their shape and size.
