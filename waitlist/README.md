# Stoq Finance early access

The standalone waitlist for Stoq Finance, built to live at `waitlist.stoq.finance`. It is its own site. The main landing, app and docs stay where they are, and this site links back to them.

## Run it

```bash
bun install
cp .env.example .env.local   # fill in WAITLIST_ADMIN_TOKEN and WAITLIST_IP_SALT
bun run build
bun run start                # http://localhost:3571
```

Node 22.13 or newer is required (it uses the built in `node:sqlite`, with no native modules to compile).

## How signups are stored

- SQLite file at `WAITLIST_DB_PATH` (default `./data/waitlist.db`), WAL mode, created on first request.
- Table `signups`: email as typed, a normalised email that is UNIQUE (lowercase, `+tags` removed, Gmail dots removed), optional X handle, optional Solana wallet (UNIQUE, checked to be a 32 byte base58 key), a 7 character referral code, a SHA-256 of the private status token, who referred them, whether that referral counted, the referral count, an HMAC of the IP, and the join time.
- The place in line is computed live: lower `2 * id - 21 * refs` is nearer the front, so each counted referral jumps you about 10 places.
- A referral only counts when the friend joins from a different network than the person who shared.
- The browser that joined gets an HttpOnly cookie with the status token, so only that browser can see the place. Typing someone else's email never reveals their place.
- Rate limits are kept in the same database: 6 joins per network per 10 minutes, 25 per day, 300 per minute across the whole site. A hidden field and a minimum fill time stop basic bots. Cross site posts are refused.
- Every error the user sees is one plain sentence. Details go to the server log only.

## Admin export

`GET /api/admin/export` with `Authorization: Bearer <WAITLIST_ADMIN_TOKEN>` returns a CSV in queue order. Without the token, or when the env var is unset or shorter than 16 characters, the route answers 404. Cells that start with `= + - @` are prefixed so a spreadsheet never runs them.

```bash
curl -H "Authorization: Bearer $WAITLIST_ADMIN_TOKEN" https://waitlist.stoq.finance/api/admin/export -o stoq-waitlist.csv
```

## Live price strip

The strip under the hero shows real Pyth prints for the xStocks Stoq lists. With `PYTH_API_KEY` set it reads Pyth Hermes. Without it, it reads the Pyth price accounts on Solana mainnet and hides itself when fewer than three prints are under a day old. It never shows a stale or made up price.

## Going live on a VPS (for example Ovle)

1. Copy the folder to the server, `bun install && bun run build`.
2. Set `.env.local` from `.env.example`. Generate secrets with `openssl rand -hex 32`. Use a fresh `WAITLIST_DB_PATH` (the local `data/qa.db` holds only test rows).
3. Run it under systemd or pm2: `node node_modules/next/dist/bin/next start --port 3571`.
4. Put nginx (or Caddy) in front, and make it set the client IP, because rate limits and referral checks rely on it:

```nginx
server {
  server_name waitlist.stoq.finance;
  location / {
    proxy_pass http://127.0.0.1:3571;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

5. DNS: an A record for `waitlist` pointing at the server, then `certbot --nginx -d waitlist.stoq.finance`.
6. Back up the SQLite file (for example a nightly `sqlite3 waitlist.db ".backup '/backups/waitlist-$(date +%F).db'"`).

Serverless hosts such as Vercel do not keep a local file between requests, so on those you would swap SQLite for Postgres.

## Tests

`bun run test` runs the end to end API checks against a running server (`BASE` and `ADMIN` env vars). `qa/` holds the screenshot, flow and contrast scripts.
