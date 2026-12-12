# Rajasthan Solar Association — Member & Pipeline Registry

A web app for members, contacts, the deal pipeline, revenue, expenses, documents, employees and BRE 26 entries, with a dashboard of totals.

- **Hosting:** Cloudflare Pages (free plan is enough)
- **Database:** Cloudflare D1 (SQLite), tables in `schema.sql`
- **API:** Pages Functions in `functions/`
- **Front end:** plain HTML/CSS/JS in `public/`, with no build step

It starts empty. There is no demo data.

```
public/            index.html, styles.css, app.js (the screens)
functions/api/     [[path]].js — the REST API over D1
functions/         _middleware.js — password lock for the whole site
schema.sql         database tables
wrangler.toml      Cloudflare config (D1 binding)
```

---

## Deploy to Cloudflare (one-time setup)

You need Node.js 18 or newer and a free Cloudflare account.

### 1. Install and log in

```bash
npm install
npx wrangler login
```

### 2. Create the database

```bash
npx wrangler d1 create rsa-db
```

Copy the `database_id` it prints into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`. Commit that change. The ID is not a secret.

### 3. Create the tables

```bash
npm run db:remote
```

### 4. Connect the GitHub repo to Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick this GitHub repository.
3. Build settings: **Framework preset** None, **Build command** blank, **Build output directory** `public`.
4. **Save and Deploy**.

Cloudflare reads `wrangler.toml` and connects the `DB` database. If the app shows "D1 binding 'DB' is not configured", add it by hand under **Settings → Bindings → Add → D1 database**, with variable name `DB` and database `rsa-db`. Then redeploy.

After this, every push to the `main` branch redeploys the site.

### 5. Set a password (important)

The site holds financial data, so lock it. In Pages, go to **Settings → Variables and Secrets → Add**. Choose type **Secret**, name `APP_PASSWORD`, and enter a strong password. Redeploy.

The browser will then ask for a username and password. Any username works; only the password is checked.

For per-person logins instead, use **Cloudflare Zero Trust → Access**. It is free for up to 50 users and lets in only the email addresses you list.

---

## Run locally

```bash
npm install
npm run db:local
npm run dev
```

Then open http://localhost:8788. Local data is kept in `.wrangler/` and is never uploaded.

## Back up the database

```bash
npx wrangler d1 export rsa-db --remote --output=backup.sql
```

D1 can also restore to any point in the last 30 days: `npx wrangler d1 time-travel`.

## Add a field

1. Add the column to the live database, for example:
   `npx wrangler d1 execute rsa-db --remote --command="ALTER TABLE members ADD COLUMN website TEXT"`
2. Add the same column to `schema.sql`, so new setups have it.
3. Add a field entry under that section in `MODULES` at the top of `public/app.js`.

The API picks up new columns on its own.
