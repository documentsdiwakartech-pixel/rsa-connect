# RSA Connect — Rajasthan Solar Association CRM

A members-only web platform for the Rajasthan Solar Association. It runs on **Cloudflare Workers** (hosting + API) and **Cloudflare D1** (database). There is no build step and no servers to manage.

| | Admin (RSA secretariat) | Member login |
|---|---|---|
| Dashboard | Member counts, finances, renewals due | Active members, own membership validity, shared documents |
| Members | All members, full details, edit, import | Directory of **active** members with authorised person and contact |
| Member page | Contact, membership & fees, payments, login access | Contact info; full details only for own company |
| Revenue, Approval/Expenses, Employees (RSA staff), Department Review, BRE 26 | ✓ | — |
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
src/documents.js        document folders, uploads to R2, viewing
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

### Set up file storage (for Documents)

Uploaded documents are stored in **Cloudflare R2** (free up to 10 GB). One-time setup:

1. Cloudflare → **Storage & databases → R2 Object Storage** → **Get started / Purchase R2 Plan** (the free plan; Cloudflare may ask for a card but doesn't charge within the free allowance).
2. **Create bucket** → name it exactly `rsa-documents` → **Create bucket**.
3. Workers & Pages → `rsa-connect` → **Deployments** → retry the latest build (or push any change).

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

## Approval/Expenses

Each expense has **Checked by**, **Verified by** and **Approved by**. Attach bills or supporting documents in the expense form (any file type, up to 95 MB each, stored in the R2 bucket under `expense-files/`). The list shows how many files each expense has; open the expense to view, download or delete them. Deleting an expense deletes its files.

## Documents: names and release dates

When uploading, each file name can be edited before **Start upload**, and a **Release date** (the date the document was issued) can be set. Both can be changed later with the pencil button. Sort the list by name, release date or recently added. Older documents whose date was only the upload day are shown with **Add date**.

## Department Review

Admin only, below Employees in the menu.

- **Departments**: the 8 RSA roles (Research Officer, Office Key Person, Digital Marketing, Graphic Designer, Account Executive, Office & Field Executive, CEO, CTO) with their 4 KRAs each are added on first run. Edit them here and set each Head from Employees.
- **Department Reports**: one card per department for a date. **File report** opens a form prefilled with the KRAs: a value and additional information per line, **Add line**, Health (On track / Needs attention), Open issues and the Head's remarks. **Save draft** or **Submit**.
- **Review Summary**: Reported x / 8, On track, Need attention and With open issues. **Day comparison** shows every department for a date, with an optional **Compare with** date. **Month** shows a coloured square per department per day; click one to open that report. **Print / PDF** and **Download Excel** (CSV that opens in Excel).

## Rename menu sections

Admins can click **Edit section names** at the bottom of the menu to rename any section (for example "Members" to "Member Companies"). Leave a box empty to go back to the default name. The new names are saved in the database (`app_settings`) and everyone sees them.

## BRE 26 (event)

Admin only. **BRE 26** in the menu has tabs:

- **Overview**: total, booked and vacant stalls, speakers, agenda counts per hall and day, and a colour-coded stall map.
- **Stalls**: **Add stalls** creates a range in one go (for example prefix `A`, 1 to 40, zone "Hall A"). Click a stall to mark it Booked, Vacant, Reserved or Blocked and record the company, contact and payment.
- **Panel speakers** and **Lamp lighting guests**: cards with name, designation and a photo space. Click the photo space to add a photo (JPG, PNG, WEBP or GIF, up to 5 MB; stored in the R2 bucket). Guests have an order on stage.
- **Panel discussion agenda**, **Activity Hall-1**, **Activity Hall-2**: Day 1, Day 2 and Day 3 columns. Click **Add** under a day to plan a session.
- **Coordination team** and **Participants & sponsors**: searchable lists.

Every tab except Overview has a **Print** button. The new tables are created automatically on the first request after deploy.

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

- **Logo:** replace `public/assets/rsa-logo.svg` (sign-in page) and `public/assets/rsa-mark.svg` (sidebar icon) with the real RSA logo. Keep the same file names, or update the `<img>` paths in `index.html`.
- **Privacy:** member names, phone numbers and emails live only in the D1 database, never in this repository. `.gitignore` blocks `.xlsx` and access-code `.csv` files. Keep the GitHub repository **private** anyway.
- **Sign-in security:** passwords are hashed with PBKDF2 (100,000 rounds). Sessions use HttpOnly cookies. An account locks for 15 minutes after 8 failed attempts.
- **Free plan:** on Cloudflare's free plan, Workers have a small CPU limit. If sign-in ever fails with error 1102, add a variable `PBKDF2_ITERATIONS=50000`, or move to the Workers Paid plan.
- **Add a field:** run `ALTER TABLE` on D1, add the column to `schema.sql`, and add it to `MEMBER_FIELDS` or `MODULES` in `public/app.js`. The API picks up new columns on its own.
