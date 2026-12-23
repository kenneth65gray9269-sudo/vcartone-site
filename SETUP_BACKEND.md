# Vcartone Backend Setup (Cloudflare Pages + D1 + Resend + Basis Theory)

Everything in `functions/api/` and `migrations/` runs on Cloudflare Pages + D1 with zero external backend servers.

## 1. Create the D1 Database

```bash
npx wrangler d1 create vcartone-db
```

Copy the returned `database_id` into `wrangler.toml`.

## 2. Apply Schema Migrations

Apply the SQL migrations in order (`0001` through `0007`). Note that `functions/api/_middleware.ts` also includes an idempotent runtime schema guard (`ensureSchema`) that automatically adds the `0007` billing, fee, and audit columns/tables on live databases with zero downtime:

```bash
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0001_init.sql
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0002_dashboard_and_kyc.sql
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0003_operator_and_topups.sql
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0004_manual_transactions.sql
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0005_card_display_and_reveal.sql
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0006_basis_theory_token.sql
npx wrangler d1 execute vcartone-db --remote --file=./migrations/0007_card_billing_and_audit.sql
```

## 3. Bind `DB` in Cloudflare Pages

In **Cloudflare Dashboard → Workers & Pages → `vcartone-site` → Settings → Functions → D1 database bindings**:
- Variable name: `DB`
- D1 database: `vcartone-db`

## 4. Configure Environment Variables & Secrets (Resend + Basis Theory)

In **Cloudflare Dashboard → Workers & Pages → `vcartone-site` → Settings → Environment variables**, configure:

- **Email (Resend)**:
  - `RESEND_API_KEY` (encrypted secret)
  - `EMAIL_FROM` = `Vcartone <info@vcartone.com>`
  - `CONTACT_NOTIFY_TO` = `info@vcartone.com`
  - `APP_ORIGIN` = `https://vcartone.com`
- **PCI Card Vault (Basis Theory)**:
  - `BASIS_THEORY_PUBLIC_KEY` (or `VITE_BASIS_THEORY_PUBLIC_KEY`) — Public Application key used by `/ops` card tokenization and `/account` reveal elements (synced automatically at runtime via API responses and at build time via Vite).
  - `BASIS_THEORY_PRIVATE_KEY` (encrypted secret) — Server-to-Server Private Application key used exclusively by `/api/cards/reveal-session` to authorize short-lived single-card reveal sessions.
  - `BASIS_THEORY_MANAGEMENT_KEY` (encrypted secret, optional) — Tenant Management key kept strictly server-side in Cloudflare secrets.

## 5. Operator Console (`/ops`) RBAC Setup

Promote your verified operator email to `admin` in remote D1:

```bash
npx wrangler d1 execute vcartone-db --remote --command="UPDATE users SET role = 'admin' WHERE email = 'YOUR_EMAIL';"
```
