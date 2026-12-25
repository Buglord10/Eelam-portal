# Eelam Immigration Portal

Visa, residence and citizenship applications with Discord sign-in, on Cloudflare's free plan.

## Deploy
Under Settings > Secrets and variables > Actions add:

- Secrets: `CLOUDFLARE_API_TOKEN` (Edit Cloudflare Workers template plus D1 Edit), `CLOUDFLARE_ACCOUNT_ID`, `DISCORD_CLIENT_SECRET`
- Variables: `DISCORD_CLIENT_ID`, `GUILD_ID`, `ADMIN_ROLE_IDS` (commas between roles), `BASE_URL` (`https://portal.YOUR-SUBDOMAIN.workers.dev`)

In the Discord Developer Portal add `BASE_URL/callback` as a redirect. Then open Actions > Deploy portal > Run workflow.
