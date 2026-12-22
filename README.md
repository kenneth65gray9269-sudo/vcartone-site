# Vcartone — VS Code Project (React + Vite + TypeScript)

Complete export of the **Vcartone** Framer project (`branch: main`) into a standalone React + Vite + TypeScript application.

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## Build & Type-Check

```bash
npx tsc --noEmit
npm run build
npm run preview
```

## Routes (13 Pages)

- `/` — Home
- `/waitlist` (alias: `/login`) — Email + Password Sign In & Create Account (`VcartoneAuth`)
- `/pricing` — Plans & Virtual Card Checkout (`VcartonePricing`) + FAQs
- `/about` — About, Values, Timeline & Team
- `/blog` — Blog Listing with Category Filter
- `/blog/:slug` — Individual CMS Article (6 articles exported)
- `/help` — Help Center with Search & FAQs
- `/security` — Security & Compliance
- `/contact` — Contact Details & Form (`VcartoneContactForm`)
- `/terms` — Terms of Service
- `/privacy` — Privacy Policy
- `/refund` — Refund Policy
- `*` — 404 Not Found

## Preserved Verbatim Framer Code Components

Located in `src/components/vcartone/` and wired via `src/shims/framer.ts`:

- `vcartoneStore.ts`
- `VcartoneAuth.tsx`
- `VcartonePricing.tsx`
- `VcartoneMobileNav.tsx`
- `VcartoneNavButton.tsx`
- `VcartoneContactForm.tsx`
- `VcartoneNewsletterForm.tsx`

## Persistence Note

Session persistence uses dual storage (`localStorage` + 7-day `SameSite=Lax; path=/` cookie `vcartone_session_v1`). All client-side data (users, cards, transactions, orders, messages, newsletter subscribers, settings) lives in browser storage so the app runs cleanly with zero external backend required.
