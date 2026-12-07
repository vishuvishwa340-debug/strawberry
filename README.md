# Strawberry — Trading Data

Day-by-day trade tracking with local browser storage and optional Supabase cloud storage.

## Local development

1. Run:

   ```powershell
   npm install
   npm run dev
   ```

The app opens directly without a login page. Without an authenticated Supabase session, trades are saved only in this browser profile. Export CSV backups from Reports; local records do not sync between devices.

## Private hosting

For access limited to you and a friend, keep GitHub as the source repository and deploy through Cloudflare Pages with Cloudflare Access:

1. Connect the GitHub repository to a new Cloudflare Pages project. Use build command `npm run build` and output directory `dist`.
2. In the Pages project, open **Settings → General** and enable the access policy.
3. Configure the production `*.pages.dev` hostname behind Access, enable email one-time PIN authentication, and allow only your email and your friend's email.

Follow Cloudflare's [Pages Access instructions](https://developers.cloudflare.com/pages/configuration/preview-deployments/#access-control) and [steps to protect the production `pages.dev` domain](https://developers.cloudflare.com/pages/platform/known-issues/#enable-access-on-your-pagesdev-domain). Do not rely on a PIN embedded in the frontend; it can be bypassed.

Trade records remain in each visitor's browser and are not uploaded to GitHub or Cloudflare.

## Supabase setup

1. To use cloud storage, create a Supabase project and copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SUPABASE_OWNER_EMAIL`.
3. On a new project, run the SQL migrations in `supabase/migrations/` in filename order. If you already ran the original schema migration, run only `202612080002_remove_groww_integration.sql` from this update.
4. Existing authenticated Supabase sessions continue to use cloud storage. New trades without an authenticated session are saved locally.
5. Restart the Vite dev server after editing `.env.local`.

Cloud records are read/written under the authenticated user and protected by PostgreSQL Row Level Security. Never put a Supabase service-role key or account password in `VITE_*` variables.

## Build and lint

```powershell
npm run build
npm run lint
```

## Data notes

- Closed-trade realized P&L is calculated from entry, exit, side, quantity and charges. Open trades are excluded.
- Existing records in browser local storage are not uploaded automatically. Export them from Reports and import the CSV after cloud setup.
- Screenshot OCR is a review aid; extracted text does not become a verified trade until manually confirmed.
