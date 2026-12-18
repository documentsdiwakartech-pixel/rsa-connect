# RSA Connect — Rajasthan Solar Association CRM

A web platform for the Rajasthan Solar Association. It runs on **Cloudflare Workers** (hosting + API), **Cloudflare D1** (database) and **Cloudflare R2** (files). There is no build step and no servers to manage.

Who can sign in:

| | Super Admin | Employee (RSA staff) |
|---|---|---|
| Sections | Everything | What their **roles** allow (see Role management) |
| Users & access, Role management, Import members, Edit section names | ✓ | — |
| Documents | All, including **Admin only** | Documents shared with **Employees** or **All members** |
| My profile (name, phone, photo, password) | ✓ | ✓ |

Member-company logins are **switched off for now**: members can't sign in, and the import no longer creates member logins.

Every rule is enforced by the API (`functions/api/[[path]].js`, `src/access.js`), not just hidden in the screens.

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

Admins can then upload files or whole folders (button or drag and drop, up to 95 MB per file). They can view, rename, download and delete them, and choose **Admin only**, **Employees** or **All members** per file or folder. Sharing a folder shares everything inside it. PDFs, images, text, audio and video open in the built-in viewer; Word, Excel and other files download.

Database changes needed for new features are applied automatically on the first request after a deploy (`src/schema-upgrade.js`).

## 2. Create the admin account

In the Worker (Workers & Pages → `rsa-connect`), go to **Settings → Variables and Secrets** and add these. Add them as **Secret** type:

| Name | Value |
|---|---|
| `ADMIN_EMAIL` | the admin's email |
| `ADMIN_PASSWORD` | a strong password |
| `ADMIN_NAME` | optional, e.g. the secretariat's name |

Click **Deploy** when saving the secrets (or push any change). Sign in with that email and password: the first sign-in creates the admin account. More people can be added later under **Users & access**.

## 3. Load the members

Sign in as admin → **Import members** → choose the RSA members `.xlsx` → **Import**.

- Members are matched by **registration number**, so re-importing an updated sheet updates them and adds no duplicates.
- `STATUS = INACTIVE` → Inactive. `RECEIVED` / `PENDING` / `IN PROCESS` become the fee status, and the member is Active.
- Received fees (fee amount + "Fees received" date) can be recorded in Revenue under the Membership stream.

## 4. Employees, roles and passwords

**Employee logins.** On the first deploy the 7 employees listed in `src/staff.js` get a login with the role **Employee** and the default password **RSA@123** (the list is added once). Their names are a guess from the email; each person can correct theirs in **My profile**. Until they change the password they see a reminder at the top of every page.

**Users & access** (Super Admin): add a user (default password RSA@123, or type another), edit name, email, phone, employee ID, roles and Super Admin, reset a password (key button: set a new one, or email a reset link), disable or delete a login.

**Role management** (Super Admin): roles on the left, a tick-box grid on the right: View, Create, Edit, Delete, Export (Download Excel / Print) and Approve (set an expense to Approved or Rejected) for each section. A person's access is the combination of all their roles. **Super Admin** is built in and always has everything. The **Employee** role starts with: Dashboard; Members (view, export); Documents (view); Revenue and Approval/Expenses (view, add, edit, export); BRE 26 (view, add, edit, export). Change it any time; it applies on each user's next page load.

**My profile** (everyone): name, phone, photo, roles and sections (read only), and **Change password**.

### Turn on "Forgot password?" emails (Gmail)

"Forgot password?" on the sign-in page emails a one-time link (valid 60 minutes). It sends from a Gmail account through Gmail's mail server, so it needs that account's **app password**:

1. Sign in to the Gmail account that should send the emails (for example documentsdiwakartech@gmail.com).
2. Turn on **2-Step Verification**: myaccount.google.com → Security.
3. Create an **app password**: myaccount.google.com/apppasswords → name it "RSA Connect" → copy the 16-letter password.
4. In Cloudflare → Workers & Pages → `rsa-connect` → **Settings → Variables and Secrets**, add as **Secret**:
   - `SMTP_USER` = the Gmail address
   - `SMTP_PASS` = the app password (no spaces)
   - optional `APP_URL` = the site address used in the link, e.g. `https://rsa-connect.documentsdiwakartech.workers.dev`
5. Deploy. Test with **Forgot password?** on the sign-in page.

Until this is set up, the sign-in page says reset emails aren't switched on, and the Super Admin resets passwords from **Users & access**. Other mail servers work too: set `SMTP_HOST` and `SMTP_PORT` (465 or 587).

---

## Approval/Expenses

Each expense has **Checked by**, **Verified by** and **Approved by**. Attach bills or supporting documents in the expense form (any file type, up to 95 MB each, stored in the R2 bucket under `expense-files/`). The list shows how many files each expense has; open the expense to view, download or delete them. Deleting an expense deletes its files.

## Approvals (multi-level)

**Approvals** in the menu handles purchase, payment, reimbursement, travel, leave, event and other requests that need sign-off, level by level.

- **New request**: title, type, amount, priority, department, needed-by date, details and attachments. The form shows the approval chain before you submit. Save as a draft or submit straight away. Each request gets an ID like `APR-0001`.
- **Approving**: the request waits at L1, then L2, and so on. The approver of the current level can **Approve** (moves to the next level, or finishes it), **Return** (sends it back to the requester to edit and resubmit) or **Reject**. Return and Reject need a comment. The Super Admin can act on any level.
- **Workflow settings** (Super Admin): the levels for each request type. A level is approved by one person, by anyone in a role, or by any Super Admin, and can apply only from an amount upwards (for example, Management only for ₹50,000 and above). New types start with one level: Management (Super Admin). Changes apply to new submissions; requests already in progress keep their levels.
- **Lists**: All requests, My approvals (with a count in the menu), My requests and Trash, with search, filters and Export (CSV).
- **Who sees what**: everyone sees their own requests and the ones they approve. People whose role has *Approvals → Edit* see all requests; *Delete* lets them move any request to Trash. The Employee role can view and raise requests.
- **Emails**: when Gmail is set up (above), approvers get an email when a request reaches their level, and the requester gets one when it is approved, returned or rejected.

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
