# Vcartone Backend Setup (Cloudflare Pages + D1 + Resend)

Everything in `functions/api/` and `migrations/0001_init.sql` runs on Cloudflare's free tier with **zero external servers**.

Follow these 4 steps to activate the live database and email delivery:

## 1. Create the D1 Database

```bash
npx wrangler d1 create vcartone-db
```

Copy the returned `database_id` into `wrangler.toml` replacing `REPLACE_WITH_D1_DATABASE_ID`.

## 2. Apply the Schema Migration

```bash
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0001_init.sql
```

(To test locally too: `npx wrangler d1 execute vcartone-db --local --file=./migrations/0001_init.sql`)

## 3. Bind `DB` in Cloudflare Pages

In the **Cloudflare Dashboard → Workers & Pages → `vcartone-site` → Settings → Functions → D1 database bindings**:
- Variable name: `DB`
- D1 database: `vcartone-db`

## 4. Add Free Resend Email API Key

1. Create a free account at `https://resend.com` and verify your domain `vcartone.com`.
2. Generate an API key in Resend.
3. In **Cloudflare Dashboard → Workers & Pages → `vcartone-site` → Settings → Environment variables**, add:
   - `RESEND_API_KEY` (encrypted secret)
   - `EMAIL_FROM` = `Vcartone <info@vcartone.com>`
   - `CONTACT_NOTIFY_TO` = `info@vcartone.com`
4. Redeploy (`npm run build && npx wrangler pages deploy dist --project-name=vcartone-site --branch=main`).

---

## Checking Manual Card Orders & Contact Messages

Because there is intentionally no public `/admin` page, you can inspect orders and contact messages directly in Cloudflare D1 Studio (Dashboard) or via Wrangler:

```bash
npx wrangler d1 execute vcartone-db --remote --command "SELECT id, plan, network, amount_usd, tx_hash, status, created_at FROM orders ORDER BY created_at DESC LIMIT 20;"
npx wrangler d1 execute vcartone-db --remote --command "SELECT id, name, email, topic, message, created_at FROM contact_messages ORDER BY created_at DESC LIMIT 20;"
```

To mark an order as fulfilled after verifying the crypto payment:

```bash
npx wrangler d1 execute vcartone-db --remote --command "UPDATE orders SET status = 'fulfilled', updated_at = datetime('now') WHERE id = 'ord_XXXX';"
```

## Operator Console (`/ops`) RBAC Setup

Promote your own verified user email to `admin` directly in remote D1 (zero hardcoded admin accounts or passwords):

```bash
npx wrangler d1 execute vcartone-db --remote --command="UPDATE users SET role = 'admin' WHERE email = 'YOUR_EMAIL';"
```
