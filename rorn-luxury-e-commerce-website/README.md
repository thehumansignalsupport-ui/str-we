# Rorn — digital product store

A luxury-editorial store for downloadable products (eBooks, guides, and later templates, planners, workbooks…).
Next.js (App Router) · TypeScript · Tailwind CSS · PostgreSQL (Drizzle ORM) · Stripe Checkout · Resend email.

## Architecture decisions (and why they differ from the brief)

| Brief preferred | Used here | Reason |
|---|---|---|
| React + Vite + Cloudflare Workers | **Next.js** (React + TypeScript + Tailwind) | The build environment is Next.js + PostgreSQL. Next gives server rendering (SEO, product structured data) and secure server code in one project. |
| Cloudflare D1 | **PostgreSQL** (Drizzle ORM) | Required by the environment. Free Postgres exists on Neon / Supabase. |
| Cloudflare R2 | **Local private disk** behind one file (`src/lib/storage.ts`) | Works with no extra account. To use R2/S3 later, only that file changes. |
| Cloudflare deployment | See "Deploying" below | Honest note: the app writes uploaded files to disk and uses Node APIs, so it needs a **Node host with a persistent disk** (Railway, Render, Fly.io, a VPS) — *not* Cloudflare Workers/Pages as-is. A Workers port (D1 + R2) is possible but is a rewrite of storage + DB layers. |

## Status: what is done vs. what needs your accounts

**Built and tested locally (production build):**
- Storefront: home, shop (search, category/price filters, sort — shown only when the catalogue is big enough), product pages, About, FAQ, Contact, 4 policy pages, 404, sitemap, robots, product structured data.
- Preview viewer: sample pages, zoom (buttons, keys, double-tap, pinch), full screen, swipe, back-to-product.
- Bag (slide-out, saved between visits, duplicate-proof), discount codes, guest checkout.
- Server-verified payments, idempotent fulfilment, duplicate-webhook protection, invalid-signature rejection (tested with signed test events).
- Private downloads: files outside the public folder, expiring signed links, per-request purchase check, resumable (Range) downloads, expired-link recovery, "My purchases" email recovery.
- Verified-purchase reviews (one per purchase), hidden until they exist; moderation in admin.
- Admin: products (uploads for cover, gallery, preview pages, private file), categories, discount codes, orders (search, resend email, refund), reviews, messages, analytics, site content/policies/FAQ/social/contact details.
- Auth: scrypt-hashed password, server sessions, every admin page/action/upload checks the session on the server, login rate limiting.

**NOT tested / awaiting your credentials (do not assume these work until you try them):**
- Real **Stripe Checkout** redirect, hosted payment page, real webhook delivery, refunds through Stripe, Stripe Tax. The code follows Stripe's documented API but has never talked to Stripe. Webhook signature logic was tested with locally-signed events only.
- Real **email** sending via Resend (without keys, emails are only written to the server log and the site never claims they were sent).
- Deployment on a real host, HTTPS cookies, and Lighthouse scores (none have been measured, so none are claimed).
- Real-device testing on iPhone/Android; layouts are responsive but were only checked via code/build here.

**Development placeholder:** one clearly-labelled draft product ("Development Placeholder eBook") exists so you can see a product page. It can never be published or purchased. Open it in Admin → Products and replace everything, or just create your own product.

**Customer accounts:** not built. Customers check out as guests and recover purchases via "My purchases" (email link). The person icon in the header links there.

## Run locally
```bash
npm install
cp .env.example .env        # fill in DATABASE_URL and the three secrets (openssl rand -hex 32)
npx drizzle-kit push        # creates the tables  (SQL migration is also in /drizzle)
node scripts/seed.mjs       # optional: placeholder product + "eBooks" category
npm run build && npm start
```
Visit `/admin` → you'll be sent to `/admin/setup`. Enter your `ADMIN_SETUP_KEY`, your email and a password (12+ chars). This only works while no admin exists.

For fake payments while developing, set `ENABLE_PAYMENT_SIMULATOR=true` (only works while `STRIPE_SECRET_KEY` is empty). **Switch it off before launch.**

## Payment configuration (Stripe)
Costs: no monthly fee; Stripe charges a per-transaction fee (check current rates for your country at stripe.com/pricing). Availability depends on your country and business eligibility.
1. Create an account at stripe.com. Stay in **Test mode**.
2. Developers → API keys → copy the **Secret key** (`sk_test_…`) into `STRIPE_SECRET_KEY`.
3. Developers → Webhooks → Add endpoint: `https://YOUR-SITE/api/webhooks/stripe`, events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`. Copy the **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET`.
   (Local testing: `stripe listen --forward-to localhost:3000/api/webhooks/stripe` gives a temporary secret.)
4. Buy your own product with test card `4242 4242 4242 4242`, any future date/CVC. Check the order page shows a download and Admin → Orders shows "paid".
5. Going live: complete Stripe account activation, swap in `sk_live_…`, create a **live** webhook endpoint and its secret, set `ENABLE_PAYMENT_SIMULATOR=false`, redeploy.
6. Tax: if you need Stripe Tax, enable it in the Stripe Dashboard and set `STRIPE_AUTOMATIC_TAX=true`. Otherwise no tax is added. Ask an accountant what applies to you.
7. Receipts: the site shows a receipt on the order page and emails one (Resend). Stripe can also email its own receipts in live mode (Dashboard → Settings → Emails).

## Email (Resend)
Free tier exists (check current limits). Create an account, verify your domain, put the key in `RESEND_API_KEY` and a verified sender in `EMAIL_FROM`. Until your domain is verified Resend only sends to your own address.

## Putting the code on GitHub (beginner steps)
1. Create a free account at github.com → **New repository** (name `rorn`, Private).
2. Install Git. In the project folder run:
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/rorn.git
git push -u origin main
```
`.env` and `storage/` are git-ignored — your secrets and files are never uploaded.

## Deploying (Node host with persistent disk)
Example with **Railway** or **Render** (both have small paid/free-trial tiers — check current pricing):
1. New project → "Deploy from GitHub repo" → pick `rorn`.
2. Add a **PostgreSQL** database (or a free Neon database) and copy its connection string to `DATABASE_URL`.
3. Add every variable from `.env.example` in the host's Environment settings. Set `SITE_URL` to your real https address.
4. Add a **persistent volume** and mount it, e.g. at `/var/data`; set `STORAGE_DIR=/var/data/rorn`. Without this, uploaded files are lost on every deploy.
5. Build command `npm run build`; start command `npm start`. Run `npx drizzle-kit push` once (host shell or locally with the production `DATABASE_URL`).
6. Add your domain (HTTPS is automatic). Open `/admin/setup` and create your admin account.
7. Add the Stripe webhook (see above). Place a test order.

Cloudflare can still sit in front for DNS/CDN, but the app itself runs on the Node host.

### Costs to expect
Domain (~yearly). Hosting + database + disk: small monthly cost on most hosts after any free trial. Stripe: per-transaction fee. Resend: free tier, paid above its limits.

## Adding your next product (simple guide)
1. Admin → **Products → Add product**.
2. Fill in title, price, short description, and the lists (benefits, what you will learn, etc.).
3. Upload a **cover image** (portrait works best).
4. Upload **preview pages**: export 3–6 real pages from your eBook as JPG/PNG. Only these are shown publicly.
5. Upload the **digital file** (PDF/EPUB/ZIP…). It is stored privately.
6. Choose a category (type a new name to create one — e.g. "Planners").
7. Set Status to **Published** and Save. It appears on the homepage and in the shop immediately. Tick "Feature" for top placement.
To hide a product: set it to Draft or Archive. New categories appear as shop filters automatically once they hold published products.

## Security notes
- Paid files live in `storage/private`, never served statically; only `/api/download` with a signed, expiring token and a live "order is paid" check.
- Payments are confirmed only by a signed Stripe webhook or a server-side Stripe lookup — never by the browser's redirect.
- Rate limiting is in-memory (fine for one server). If you run several instances, move it to a shared store.
- Uploaded product *images* are public by design. Never upload paid files as images.
- Policies are starter text — review them and get legal advice for your country.

## Customer links
`/orders` My purchases · `/order/RN-XXXXXXXX?t=…` order page (token in the emailed link) · `/admin` dashboard.
