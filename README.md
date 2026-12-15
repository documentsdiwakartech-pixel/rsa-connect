# RSA Connect — Rajasthan Solar Association CRM

A members-only web platform for the Rajasthan Solar Association. It runs on **Cloudflare Workers** (hosting + API) and **Cloudflare D1** (database). There is no build step and no servers to manage.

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
src/worker.js           Worker entry: static files + /api routing
functions/              API + sign-in check
src/auth.js             password hashing, access codes, sessions
schema.sql              database tables (no data)
schema-console.sql      the same, as one line for the D1 dashboard console
src/documents.js        document folders, uploads, viewing, Drive connect
src/drive.js            Google Drive storage (OAuth + Drive API)
src/schema-upgrade.js   upgrades an existing database automatically
```

---

## 1. Deploy to Cloudflare (one-time setup)

The app runs as a **Cloudflare Worker with static assets** (`src/worker.js` serves `public/` and routes `/api/*`). The database is the D1 database `rsa-db`, whose ID is already in `wrangler.toml`.

1. **Create the tables:** Cloudflare → **D1** → `rsa-db` → **Console**. Paste the one line from `schema-console.sql` and click **Execute**. Check with `/tables`: you should see 10 tables.
2. **Connect GitHub:** Cloudflare → **Workers & Pages** → **Create** → **Import a repository** → choose `rsa-connect`.
   - **Project name:** `rsa-connect` (must match `name` in `wrangler.toml`)
   - **Build command:** leave empty
   - **Deploy command:** `npx wrangler deploy`
3. Click **Deploy**. The site appears at `https://rsa-connect.<your-subdomain>.workers.dev`. Every push to `main` redeploys it.

### Connect Google Drive (where Documents are stored)

Uploaded documents are saved in Google Drive, in a folder named **RSA Connect Documents** that the app creates in the RSA Google account (for example documentsdiwakartech@gmail.com). The app gets the `drive.file` permission, so it can only see the files it creates, not the rest of that Drive.

**A. Google Cloud (sign in as the RSA Google account)**

1. Open https://console.cloud.google.com → project picker → **New project** → name `RSA Connect` → **Create**, and select it.
2. **APIs & Services → Library** → search **Google Drive API** → **Enable**.
3. **Google Auth Platform** (or **APIs & Services → OAuth consent screen**) → **Get started**:
   - App name `RSA Connect`, support email: the RSA account. Audience: **External**. Contact email: the RSA account. **Create**.
   - **Data access → Add or remove scopes** → tick `.../auth/drive.file` → **Update** → **Save**.
   - **Audience → Publish app → Confirm.** (While the app is in "Testing", Google expires the connection every 7 days. You can ignore the "needs verification" note: the `drive.file` scope doesn't need it, and only the admin ever signs in here.)
4. **Clients → Create client** → type **Web application** → name `RSA Connect`.
   - **Authorised redirect URIs → Add URI:** `https://rsa-connect.documentsdiwakartech.workers.dev/api/drive/callback` (the Documents page shows the exact address for your site).
   - **Create**, then copy the **Client ID** and **Client secret**.

**B. Cloudflare**

5. Workers & Pages → `rsa-connect` → **Settings → Variables and Secrets → Add**: type **Secret**, `GOOGLE_CLIENT_ID` = the client ID; again for `GOOGLE_CLIENT_SECRET` = the client secret. **Deploy**.

**C. RSA Connect**

6. Sign in as admin → **Documents** → **Connect Google Drive** → choose the RSA Google account → **Continue/Allow**. The page then shows "Google Drive connected" and an **Open in Google Drive** link.

Upload buttons stay off until Drive is connected. Renaming, moving or deleting a document in RSA Connect does the same in Drive (deleted items go to Drive's Bin for 30 days). Members never get Drive links: they open shared files through RSA Connect, which checks their access first. Don't rename or move files inside Drive by hand; use RSA Connect so the two stay in step.

Admins can then upload files or whole folders (button or drag and drop, up to 95 MB per file). They can view, rename, download and delete them, and choose **Admin only** or **All members** per file or folder. Sharing a folder shares everything inside it. PDFs, images, text, audio and video open in the built-in viewer; Word, Excel and other files download.

Database changes needed for new features are applied automatically on the first request after a deploy (`src/schema-upgrade.js`).

## 2. Create the admin account

In the Worker (Workers & Pages → `rsa-connect`), go to **Settings → Variables and Secrets** and add these. Add them as **Secret** type:

| Name | Value |
|---|---|
| `ADMIN_EMAIL` | the admin's email |
| `ADMIN_PASSWORD` | a strong password |
| `ADMIN_NAME` | optional, e.g. the secretariat's name |

Click **Deploy** when saving the secrets (or push any change). Sign in with that email and password: the first sign-in creates the admin account. More admins can be added later under **Logins & access**.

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

`.dev.vars` holds a local demo admin. Open http://localhost:8787 and sign in with the demo admin from `.dev.vars`. Local data is kept in `.wrangler/` and is never uploaded.

## Back up

```bash
npx wrangler d1 export rsa-db --remote --output=backup.sql
```

D1 can also restore to any point in the last 30 days: `npx wrangler d1 time-travel restore rsa-db --timestamp=...`.

## Notes

- **Google Drive:** if the Documents page says the connection expired (for example after the Google password changed), click **Connect Google Drive** again. Changing `GOOGLE_CLIENT_SECRET` also requires reconnecting.

- **Logo:** replace `public/assets/rsa-logo.svg` (sign-in page) and `public/assets/rsa-mark.svg` (sidebar icon) with the real RSA logo. Keep the same file names, or update the `<img>` paths in `index.html`.
- **Privacy:** member names, phone numbers and emails live only in the D1 database, never in this repository. `.gitignore` blocks `.xlsx` and access-code `.csv` files. Keep the GitHub repository **private** anyway.
- **Sign-in security:** passwords are hashed with PBKDF2 (100,000 rounds). Sessions use HttpOnly cookies. An account locks for 15 minutes after 8 failed attempts.
- **Free plan:** on Cloudflare's free plan, Workers have a small CPU limit. If sign-in ever fails with error 1102, add a variable `PBKDF2_ITERATIONS=50000`, or move to the Workers Paid plan.
- **Add a field:** run `ALTER TABLE` on D1, add the column to `schema.sql`, and add it to `MEMBER_FIELDS` or `MODULES` in `public/app.js`. The API picks up new columns on its own.
