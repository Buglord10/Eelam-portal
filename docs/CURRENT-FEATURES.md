# Current features

This note lists what the Kingdom of Eelam portal does today. It describes the code as it is; nothing here is new.

## Stack and layout

- `public/` — static single-page site (`index.html`, `style.css`, `gov.js`, `services.js`, `law.js`, `election.js`). It talks to the Worker through `/api/*` JSON calls.
- `worker.js` — Cloudflare Worker. It serves the static files, handles Discord OAuth sign-in, and routes API calls to:
  - `records.js` — business registration, land/building permits, police reports.
  - `law.js` — Royal Decrees, Bills, Acts, petitions.
  - `election.js` — elections, ballots, counting, challenges.
  - `bot.js` — Discord bot roles (create roles, sync roles, appoint/remove officers).
  - `files.js` — PDF/DOCX upload and download on the `FILES` KV bucket.
- `schema.sql` — D1 tables: `apps`, `logins`, `settings`, `news`, `audit`, `records`, `docs`, `marks`, `talk`, `voters`, `ballots`, `granted`, `newsfiles` (plus a legacy `sessions` table).
- `.github/workflows/deploy.yml` — GitHub Actions deploy to Cloudflare on push to `main` or manual run.
- `wrangler.toml` — Worker name `portal`, D1 binding `DB`, KV binding `FILES`, daily cron at 03:17 UTC (runs role sync).

## Sign-in and roles

- Discord OAuth2 sign-in (`/login`, `/callback`) with `identify guilds guilds.members.read` scopes. Session stored in D1 `logins` table, cookie `sid`.
- User's Discord roles are refreshed at most once per minute and mapped to site departments: `citizen`, `resident`, `king`, `immigration`, `revenue`, `planning`, `police`, `electoral`, `parliament`.
- `king` and `immigration` role holders are site admins. `king`, or a Discord server owner/administrator, can change settings and use the bot.
- Officer appointment and removal by Discord username.

## Pages and features

- **Visas and citizenship applications** (`/api/apps`): visitor, business, diplomatic, work, resident permits and citizenship. Users get a code (`EE-x-XXXXXX`), track status, reply to requests for more information, and ask for a review after a refusal (within 14 days). Officers search and approve, refuse, or ask for more. Approved citizen/resident applications sync Discord roles.
- **My documents and QR verification**: approved applications produce printable ID card / permit cards with QR codes. Approved citizens can issue a passport (`-P` code, 182 days). `/api/check?code=` verifies an application code, passport code, or approved business/permit record; the page can also scan a QR code with the camera.
- **Government services** (`/api/records`):
  - Business registration (Revenue desk).
  - Land claim or building permit (Planning desk). A plot within 300 m of Colombo Castle needs the King's consent.
  - Police report (Police desk).
  - Each has its own statuses, reply/appeal within 14 days, and department officer desks (`/api/records?desk=1`).
- **News**: admins publish announcements (with optional PDF/DOCX file or HTTPS link). Public `/api/public` returns the latest 20. News can be switched off in settings.
- **Tourism**: static "Visit Eelam" list (castle, waterfront, museum, stadium).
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

## Limits and rules in the code

- Max five open applications of a visa type per user; max five open records per service kind; max two open petitions; max 20 Bill comments per user.
- Uploads: PDF or DOCX, max 10 MB.
- POST requests must come from the site's own origin. JSON bodies capped (10000 or 12000 chars depending on route).
- All feature areas can be turned on or off in settings.
