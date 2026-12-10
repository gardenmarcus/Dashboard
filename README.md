# Marcus Today Dashboard

Personal planning dashboard (HTML/CSS/JavaScript).

## Local run

Open `Marcus Today Interface.html` in a browser, or serve this folder with a static server.

## Data

By default, storage uses browser-local data.

If `assets/js/supabase-config.js` is filled, the app switches to Supabase sync.

## Backup

Use the app footer controls to export/import JSON backups.

## Supabase setup

1. In Supabase SQL Editor, run [supabase/schema.sql](supabase/schema.sql).
2. In [assets/js/supabase-config.js](assets/js/supabase-config.js), set:
	- `url`
	- `anonKey`
3. In Supabase Auth settings, enable Email (magic link).
4. Open the app and use the sign-in controls in the toolbar.

## One-time migration to Supabase

1. Open your current local dashboard and click **Download backup**.
2. Enable Supabase config and sign in.
3. Click **Restore from backup** and choose that JSON.
4. Open the same app URL on phone and sign in with the same email.

After that, desktop and phone stay synced automatically.
