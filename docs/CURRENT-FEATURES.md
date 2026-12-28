# Current features

This note lists what the Kingdom of Eelam portal does today. It describes the code as it is; nothing here is new.

## Stack and layout

- `public/` — static single-page site (`index.html`, `style.css`, `gov.js`, `services.js`, `law.js`, `election.js`, plus the tourism section in `tourism.js`, `tourism.css`, `format.js` and the logos in `public/tourism/`; `extra.js` and `extra.css` add the statistics page, the document wallet and the colour theme, loaded by `format.js` after `gov.js`). It talks to the Worker through `/api/*` JSON calls. It is also a web app: `manifest.webmanifest`, service worker `sw.js`, and icons in `public/icons/` plus `public/apple-touch-icon.png`.
- `worker.js` — Cloudflare Worker. It serves the static files, handles Discord OAuth sign-in, and routes API calls to:
  - `records.js` — business registration, land/building permits, police reports, driver, boat and air licences.
  - `border.js` — border desk: document check, entry/exit log (`/api/border`, `/api/border/entry`, `/api/border/exit`, `/api/border/log`).
  - `law.js` — Royal Decrees, Bills, Acts, petitions.
  - `election.js` — elections, ballots, counting, challenges.
  - `bot.js` — Discord bot roles (create roles, sync roles, appoint/remove officers).
  - `files.js` — PDF/DOCX upload and download on the `FILES` KV bucket.
  - `tourism.js` — Experience Eelam places, images and editing routes (`/api/tourism`, `/api/tourism/image`, `/api/tourism/save`, `/api/tourism/delete`).
  - `stats.js` — public statistics: counts only, at `/api/stats`.
  - `wallet.js` — document wallet: `/api/wallet/status`, `/api/wallet/apple` (`.pkpass` file) and `/api/wallet/google` (save link).
- `schema.sql` — D1 tables: `apps`, `logins`, `settings`, `news`, `audit`, `records`, `docs`, `marks`, `talk`, `voters`, `ballots`, `granted`, `newsfiles`, `travel`, `sites` (plus a legacy `sessions` table).
- `.github/workflows/deploy.yml` — GitHub Actions deploy to Cloudflare on push to `main` or manual run.
- `wrangler.toml` — Worker name `portal`, D1 binding `DB`, KV binding `FILES`, daily cron at 03:17 UTC (runs role sync).

## Sign-in and roles

- Discord OAuth2 sign-in (`/login`, `/callback`) with `identify guilds guilds.members.read` scopes. Session stored in D1 `logins` table, cookie `sid`.
- User's Discord roles are refreshed at most once per minute and mapped to site departments: `citizen`, `resident`, `king`, `immigration`, `border`, `revenue`, `planning`, `police`, `electoral`, `parliament`.
- `king` and `immigration` role holders are site admins. `king`, or a Discord server owner/administrator, can change settings and use the bot.
- Officer appointment and removal by Discord username.

## Pages and features

- **Visas and citizenship applications** (`/api/apps`): visitor, business, diplomatic, work, resident permits and citizenship. Users get a code (`EE-x-XXXXXX`), track status, reply to requests for more information, and ask for a review after a refusal (within 14 days). Officers search and approve, refuse, or ask for more. Approved citizen/resident applications sync Discord roles.
- **Account menu**: the signed-in user name sits in the header as a round avatar with the first letter, the user name and an Account label. Choose it to open a dropdown with My applications and My documents. The bottom menu has no Account tab.
- **My documents and QR verification**: approved applications produce printable ID card / permit cards with QR codes. Approved driver, boat and air licences produce printable licence cards with the same layout: flag, name, class, code and a QR code. Approved citizens can issue a passport (`-P` code, 182 days). `/api/check?code=` verifies an application code, passport code, or approved business/permit record; the page can also scan a QR code with the camera.
- **Government services** (`/api/records`). The Services menu has two separate pages: **Business, permits and police**, and **Licences**. Each page lists only its own services and its own submissions.
  - Business registration (Revenue desk).
  - Land claim or building permit (Planning desk). A plot within 300 m of Colombo Castle needs the King's consent.
  - Police report (Police desk).
  - Each has its own statuses, reply/appeal within 14 days, and department officer desks (`/api/records?desk=1`).
  - On the Licences page (same flow and codes): driver licence (`EE-DRV-XXXXXX`, Police desk), boat licence (`EE-BOT-XXXXXX`, Police desk), and air licence (`EE-AIR-XXXXXX`, Planning desk). Each has a class choice and up to five open requests per kind. Approved licence codes can be checked with `/api/check?code=`.
- **Border desk** (`border.js`, toggle `border`): for border officers (`border` or `immigration` role, or the King). The officer types a code from a passport (`-P`), visa, resident permit, ID card or driver/boat/air licence to see the record: type, name, status, expiry and class. The page can also scan the QR code. A valid document can be logged as an entry, which makes a short entry code (`EE-ENT-XXXXXX`). The traveller can have only one open entry. Typing the entry code, or the document code, at exit closes the record and adds the exit time and officer. The desk shows the recent visits for the document and the last 40 log rows. Every entry and exit is written to the audit log. The `travel` table is created on first use.
- **News**: admins publish announcements (with optional PDF/DOCX file or HTTPS link). Public `/api/public` returns the latest 20. News can be switched off in settings. News bodies use the shared Discord-style formatter.
- **Experience Eelam (tourism)**: a separate branded section with its own Tourism tab in the bottom menu (the tab shows the Experience Eelam logo), controlled by the `features.tourism` toggle. The bottom menu stays visible inside the section, so the Tourism tab returns there and the other tabs leave the section. There is no separate back button.
  - Its own header with the Experience Eelam wordmark (light and dark versions swap with the colour theme), its own teal/sand/gold palette and dark mode.
  - Hash routes: `#/tourism` (home and place cards), `#/tourism/<slug>` (one page per place with cover, summary, formatted description and gallery), with browser back support and a "Place not found" page for unknown slugs.
  - Places live in the D1 `sites` table (created automatically on first use, seeded with the four former static places). Each place has name, optional region/tag, one-line summary, description, cover image and up to 12 gallery images.
  - The King, or a Discord server administrator, can add, edit and delete places inside the section. Images are JPEG, PNG or WebP up to 5 MB, stored in the `FILES` KV bucket and served publicly from `/api/tourism/image/<id>`. Deleting a place removes its record and its images. Changes are written to the audit log.
- **Parliament and laws**:
  - Royal Decrees issued by the King.
  - Bills introduced by Members of Parliament or the King: public comment (citizen and MP), debate, amendments with attachments, voting with quorum, then royal approval/return/decline. Enacted Acts get numbered in the official register.
  - Laws and decrees register with search.
- **Petitions**: citizens start petitions (max two open each), citizens sign, they move to Parliament when the signature threshold is reached, MPs/King record a response.
- **Elections**: Electoral Commission or King call an election with nomination, campaign and voting periods. Seats depend on elector count (5/7/9/11). Citizens stand and vote; ballots are stored separately from the voter list (secret ballot). Counting, candidate challenges and answers, certification, ties and run-offs. Certified results add MPs and sync the Parliament Discord role.
- **Officer desks**: Immigration desk (applications), and Revenue/Planning/Police desks (records), with search and filters.
- **Audit log**: last 200 actions, for server administrators and the King.
- **Settings**: Discord server ID, department role IDs, feature toggles for every service, notification webhook with test message, parliament rules (quorum, comment days, vote hours), Discord bot controls (create roles, sync roles, appoint/remove officers).
- **Discord role sync**: daily cron and after decisions/certification. The bot gives and removes only the roles the site manages.
- **Add to Home Screen**: the site can be installed as an app on iPhone and Android. `format.js` (loaded on every page) adds the manifest link, the theme colour and the Apple web app meta tags to the page head, and registers `sw.js`. The service worker caches the page shell for offline use and skips `/api/` calls. The manifest uses the flag icon (192 and a maskable 512). The root `apple-touch-icon.png` (180) is the icon for iOS.
- **Government in numbers (statistics)**: a public page from the Home tile "Government in numbers". `extra.js` adds the tile to the Home page and the page itself. It shows 12 counts from the live records: citizens, residents, applications received, laws and decrees, petitions, elections called, registered businesses, permits approved, licences issued, border entries this month, places and news items. `/api/stats` returns only numbers, never names. No sign-in is needed.
- **Document wallet (My documents)**: `extra.js` replaces the My documents page with this version. The page saves a copy of the approved cards (ID, passport, licences) in the browser (`eelam-wallet` in localStorage). If the portal cannot be reached, it shows those saved cards with an "Offline" note. Every card has a **Save image** button that downloads a PNG with the card, QR code and flag. When Apple Wallet or Google Wallet is set up (see below), each card also shows **Add to Apple Wallet** and **Add to Google Wallet** buttons. Only the signed-in owner can get a pass for a document.
  - Apple Wallet: `/api/wallet/apple?code=` returns a signed `.pkpass` file (pass type store card, flag icon, QR barcode). The Worker builds the pass, the SHA-1 manifest and the detached PKCS#7 signature itself.
  - Google Wallet: `/api/wallet/google?code=` returns a signed "Save to Google Wallet" link (RS256 JWT) with a generic pass object.
- **Colour theme**: the Settings section of the account dropdown (Light, Dark or Auto) switches the government pages between light and dark colours. Before sign-in, a round button in the header does the same. The choice is saved on the device (`eelam-theme` in localStorage). With Auto, the portal follows the phone or computer setting. `format.js` adds the toggle and exposes `window.eelamTheme`; `extra.js` adds the Settings section to the account dropdown; the dark and light colour sets live in `extra.css` under `:root[data-theme=dark]` and `:root[data-theme=light]`. The Experience Eelam section keeps its own theme.
- **Loading screens**: the portal shows a full-screen loading screen until the first page is ready. If loading is slow it says so. Empty sections show a "Loading…" line. The Experience Eelam intro screen stays until the page has loaded, and it comes back on page changes inside the section that take longer than a moment.

## Limits and rules in the code

- Max five open applications of a visa type per user; max five open records per service kind; max two open petitions; max 20 Bill comments per user.
- Uploads: PDF or DOCX, max 10 MB. Tourism images: JPEG, PNG or WebP, max 5 MB each, up to 12 gallery images per place.
- **Discord-style formatting** (`public/format.js`): used for place descriptions and news bodies. Supports `**bold**`, `*italic*`, `__underline__`, `~~strikethrough~~`, `` `code` ``, code blocks, `> quotes`, `- ` bullet lists, `#`/`##`/`###` headings, `[label](https://link)` links and line breaks. It builds DOM text nodes (no raw HTML) and only accepts http(s) links.
- POST requests must come from the site's own origin. JSON bodies capped (10000 chars for most routes, 40000 for tourism edits).
- All feature areas can be turned on or off in settings.

## Wallet setup (optional)

The wallet buttons show only when the matching keys are set. Set them as Worker secrets (GitHub Actions secrets with the same names also work for the deploy workflow, or add them in the Cloudflare dashboard under the `portal` Worker, Settings, Variables and Secrets).

- **Apple Wallet** (`APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT`, `APPLE_PASS_KEY`):
  1. In the Apple Developer account make a Pass Type ID (for example `pass.com.eelam.gov`) and download its certificate. Export the certificate and key as PEM text: `APPLE_PASS_CERT` is the certificate PEM (`BEGIN CERTIFICATE`) and `APPLE_PASS_KEY` is the private key PEM (PKCS#8 or PKCS#1).
  2. `APPLE_PASS_TYPE_ID` is the Pass Type ID and `APPLE_TEAM_ID` is the 10-character Team ID.
  3. The Worker already includes the Apple WWDR G4 intermediate certificate. To use another one, set `APPLE_WWDR_CERT` (PEM).
- **Google Wallet** (`GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_KEY`):
  1. In the Google Wallet Console (Google Pay and Wallet API) get the Issuer ID (a long number).
  2. Make a Google Cloud service account, enable the Google Wallet API, and download its JSON key. Put the Issuer ID in `GOOGLE_WALLET_ISSUER_ID` and the JSON key in `GOOGLE_WALLET_KEY` (the JSON text, or its base64).

The public site URL (`BASE_URL`) is used in pass QR codes and images. The test suite in this repo does not cover the wallet keys; check one pass on a real iPhone (Apple Wallet) and Android (Google Wallet) after setup.
