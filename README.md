# Strawberry — Trading Data

Day-by-day shared trade tracking with Supabase authentication and cloud storage.

## Local development

1. Run:

   ```powershell
   npm install
   npm run dev
   ```

Create `.env.local` from `.env.example` and add your Supabase project URL and publishable key before opening the workspace. Each fresh app load requires the shared 8–32 digit PIN.

## Shared PIN and data rules

- Everyone uses the same PIN; the app does not ask users for an email or offer self-sign-up.
- Anyone with the PIN can view, add, update, and delete every trade. Do not store records here that should be private.
- Supabase Auth uses one internal workspace identity behind the PIN. The PIN is never embedded in the app.
- Use a private 8–32 digit PIN and share it only with people allowed to manage the full dataset.

## Supabase setup

1. Create a Supabase project and copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the values in your Supabase project.
3. Run all SQL migrations in `supabase/migrations/` in filename order.
4. In Supabase Auth → Users, create one confirmed user with email `shared-workspace@strawberry.invalid` and set its password to the shared PIN. This reserved address is internal; the app never asks for it or sends mail to it.
5. In Supabase Auth → Sign In / Providers, disable **Allow new users to sign up**. Keep the Email provider enabled for the internal shared identity.
6. Add the deployed site URL to Supabase's allowed redirect URLs. Local development uses `http://localhost:5173/**`.
7. Restart Vite after editing `.env.local`.

Never put a Supabase service-role key in the frontend or GitHub.

## GitHub Pages deployment

1. Push the project to a GitHub repository and add repository Actions secrets named `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. In **Settings → Pages**, choose **GitHub Actions** as the source.
3. The included workflow builds and deploys on pushes to `main` or `master`. The URL is `https://<username>.github.io/<repository>/`.

The site is public, but only the shared PIN identity can access trades. Anyone who knows the PIN can view, add, update, and delete every trade.

## Build and lint

```powershell
npm run build
npm run lint
```

## Data notes

- Closed-trade realized P&L is calculated from entry, exit, side, quantity and charges. Open trades are excluded.
- Existing records in browser local storage are not uploaded automatically. On the PIN screen, choose **Download previous local trades**, then import the CSV from the Import Center after opening the workspace.
- Screenshot OCR is a review aid; extracted text does not become a verified trade until manually confirmed.
