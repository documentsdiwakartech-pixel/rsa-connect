# RSA Connect — Rajasthan Solar Association CRM

A members-only web platform for the Rajasthan Solar Association. It runs on **Cloudflare Pages** (hosting) and **Cloudflare D1** (database). There is no build step and no servers to manage.

| | Admin (RSA secretariat) | Member login |
|---|---|---|
| Dashboard | Members, active MW, pipeline MW, finances, renewals due | Association totals, own membership card |
| Members | All members, full details, edit, import | Directory of **active** members with authorised person and contact |
| Member page | Contact, membership & fees, payments, projects, login access | Contact info; full details only for own company |
| Pipeline | All upcoming projects | Own company's projects (counted in RSA's pipeline MW) |
| Revenue, Expenses, Employees (RSA staff), BRE 26 | ✓ | — |
| Documents | All; choose "Admin only" or "All members" per document | Shared documents only |
| Logins & access, Import members | ✓ | — |

These rules are enforced by the API (`functions/api/[[path]].js`), not just hidden in the screens.

```
public/                 the app (index.html, styles.css, app.js)
public/assets/          rsa-logo.svg, rsa-mark.svg  ← replace with the real RSA logo
public/xlsx-reader.js   reads the members .xlsx in the browser
public/member-import.js maps the sheet's columns to member fields
functions/              API + sign-in check (Cloudflare Pages Functions)
src/auth.js             password hashing, access codes, sessions
schema.sql              database tables (no data)
```

---

## 1. Deploy to Cloudflare (one-time setup)

You need Node.js 18 or newer and a Cloudflare account.

```bash
npm install
npx wrangler login
npx wrangler d1 create rsa-db
```

Copy the `database_id` it prints into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`. Then create the tables:

```bash
npm run db:remote
```

**Connect GitHub:** go to the Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**. Pick this repository and use these settings:

- **Framework preset:** None
- **Build command:** leave empty
- **Build output directory:** `public`

Then **Save and Deploy**. After this, every push to `main` redeploys the site.

If the site says the D1 binding is missing, go to **Settings → Bindings → Add → D1 database**. Set the variable name to `DB`, choose database `rsa-db`, then redeploy.

## 2. Create the admin account

In the Pages project, go to **Settings → Variables and Secrets** and add these. Add them as **Secret** type:

| Name | Value |
|---|---|
| `ADMIN_EMAIL` | the admin's email |
| `ADMIN_PASSWORD` | a strong password |
| `ADMIN_NAME` | optional, e.g. the secretariat's name |

Redeploy. Sign in with that email and password: the first sign-in creates the admin account. More admins can be added later under **Logins & access**.

## 3. Load the members

Sign in as admin → **Import members** → choose the RSA members `.xlsx` → **Import**.

- Members are matched by **registration number**, so re-importing an updated sheet updates them and adds no duplicates.
- `STATUS = INACTIVE` → Inactive. `RECEIVED` / `PENDING` / `IN PROCESS` become the fee status, and the member is Active.
- Received fees (fee amount + "Fees received" date) can be recorded in Revenue under the Membership stream.
- A login is created for each active member. **Download the access-codes CSV right away**: the codes are shown only once.

## 4. Give members access

Each member signs in with their **email** (the first one in the sheet) or **registration number**. The first time, they use their **one-time access code** as the password, then choose their own password.

Send codes from the CSV, or open a member → **Member login → Create login / Reset access code**. That screen has ready-made WhatsApp and email messages. If a member forgets their password, issue a new code the same way.

---

## Run locally

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

`.dev.vars` holds a local demo admin. Open http://localhost:8788 and sign in with the demo admin from `.dev.vars`. Local data is kept in `.wrangler/` and is never uploaded.

## Back up

```bash
npx wrangler d1 export rsa-db --remote --output=backup.sql
```

D1 can also restore to any point in the last 30 days: `npx wrangler d1 time-travel restore rsa-db --timestamp=...`.

## Notes

- **Logo:** replace `public/assets/rsa-logo.svg` (sign-in page) and `public/assets/rsa-mark.svg` (sidebar icon) with the real RSA logo. Keep the same file names, or update the `<img>` paths in `index.html`.
- **Privacy:** member names, phone numbers and emails live only in the D1 database, never in this repository. `.gitignore` blocks `.xlsx` and access-code `.csv` files. Keep the GitHub repository **private** anyway.
- **Sign-in security:** passwords are hashed with PBKDF2 (100,000 rounds). Sessions use HttpOnly cookies. An account locks for 15 minutes after 8 failed attempts.
- **Free plan:** on Cloudflare's free plan, Workers have a small CPU limit. If sign-in ever fails with error 1102, add a variable `PBKDF2_ITERATIONS=50000`, or move to the Workers Paid plan.
- **Add a field:** run `ALTER TABLE` on D1, add the column to `schema.sql`, and add it to `MEMBER_FIELDS` or `MODULES` in `public/app.js`. The API picks up new columns on its own.
