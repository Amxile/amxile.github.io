# signal: the sign-up receiver

Cloudflare Worker `bora-signal` at `https://signal.bureauofobservation.com/register`, with the D1 database `bora-signal`.
The front page's form posts an email address here; the Worker checks it, stores it in D1 and returns the receipt
(`BORA RES 51R RCV ####`). It is not a web page; GitHub Pages serves these files only as plain text.

No visitor data is in this folder or in git. The list lives only in D1. Never commit an export or a backup of it
(`.gitignore` refuses the usual names); backups go to the bureau's private Drive folder.

## Deploy (from the owner's Mac, where wrangler is logged in)

    cd signal
    npm install
    npx wrangler deploy

## Read the list

    npx wrangler d1 execute bora-signal --remote --command "SELECT COUNT(*) FROM receivers"
    npx wrangler d1 execute bora-signal --remote --command "SELECT n, email, created_at FROM receivers ORDER BY n" --json > receivers.json

Delete one address only after a backup, by naming the address, never by a time range.

## RINKŌ fault reports (POST /report, table `reports`)

The page is `/rinko/report/`. Create the table before the first deploy that has `/report` (the file only adds what is missing):

    npx wrangler d1 execute bora-signal --remote --file schema.sql
    npx wrangler deploy

Read them:

    npx wrangler d1 execute bora-signal --remote --command "SELECT n, created_at, what, email, diag FROM reports ORDER BY n DESC LIMIT 20"

## Files

- `src/index.js`: the Worker (honeypot, origin allowlist, hashed-IP rate limit 120 an hour, duplicate returns the same record).
- `schema.sql`: tables `receivers`, `hits` and `reports`.
- `wrangler.toml`: route, D1 binding, allowed origins. `TURNSTILE_SECRET` (optional) is set with `wrangler secret`, never here.
