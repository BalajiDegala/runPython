# Putting RUN online

RUN is a plain website: no build step, no npm. Vercel serves the files as they are,
and one small function (`api/config.js`) hands the page its Supabase settings.

Everything below is free: Vercel Hobby plus Supabase Free.

---

## 1. Import the repo into Vercel (once)

1. Go to **vercel.com → Add New → Project**.
2. Pick the **runPython** repo and press **Import**.
3. Leave **Framework Preset** as **Other** and leave every setting as it is.
4. Press **Deploy**. After about a minute you get a link such as `runpython.vercel.app`.

RUN already works at this point. Sign-in turns on after step 2.

From now on, every change pushed to GitHub goes live by itself.

## 2. Add Supabase from Vercel (once)

1. In your Vercel project, open **Storage → Create Database → Supabase**.
2. Choose the **Free** plan, pick a region close to your learners (for India, Mumbai),
   and connect it to the **runPython** project for **all environments**.
3. Vercel adds the Supabase settings to the project for you. Open **Deployments**,
   tap **⋯** on the newest one and choose **Redeploy**, so the site picks them up.

## 3. Create the progress table (once)

1. In **Storage**, select the Supabase database and press **Open in Supabase**.
2. Open **SQL Editor → New query**.
3. Paste everything in `supabase/schema.sql` and press **Run**.

This makes one table, `progress`, with one row per person. Row level security
means each person can only read and change their own row.

## 4. Tell Supabase your website address (once)

In Supabase, open **Authentication → URL Configuration**:

- **Site URL:** `https://runpython.vercel.app` (use your real Vercel address)
- **Redirect URLs:** add `https://runpython.vercel.app/**`

If you later add your own domain, add it here too.

## 5. Sign-in by email link (already on)

Email links work straight away. Supabase's built-in email can only send a few emails
an hour, which is fine for testing. Before a real launch, set up your own email sender
under **Authentication → Emails → SMTP Settings**. Resend, for example, has a free plan.

## 6. Sign-in with Google

1. In Supabase, open **Authentication → Sign In / Providers → Google** and copy the
   **Callback URL** shown there. It looks like `https://xxxx.supabase.co/auth/v1/callback`.
2. Go to **console.cloud.google.com**, create a project (for example `RUN`), then open
   **Google Auth Platform** (or **APIs & Services → OAuth consent screen**) and fill in the
   app name `RUN`, your email, and the **External** audience.
3. Open **Clients → Create client → Web application**.
   - **Authorised JavaScript origins:** `https://runpython.vercel.app`
   - **Authorised redirect URIs:** paste the Callback URL from step 1
4. Copy the **Client ID** and **Client secret**, paste them into the Google provider in
   Supabase, switch it **on** and press **Save**.

## 7. Check it

Open your site → **My progress** (the person icon at the top) → **Continue with Google**.
After signing in, the icon shows your initial and the page says "Synced just now".
Open the site on another device, sign in, and your progress follows you.

---

## How progress is saved

- Without an account, everything stays on the device (in the browser), as before.
- After signing in, progress, saved code and quiz answers sync to the `progress` table
  a few seconds after each change.
- Signing in on a new device **merges** both devices' progress: finished steps,
  solved exercises and quiz answers from either device are kept.
- Display settings, such as the wide editor, stay per device.

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole site |
| `py/` | Python that runs in the browser (Skulpt) |
| `cm/` | The code editor (CodeMirror) |
| `js/supabase.js` | Supabase's browser library |
| `api/config.js` | Gives the page the public Supabase address and key |
| `supabase/schema.sql` | The progress table and its security rules |

Only the public key is sent to the browser, which is how Supabase is meant to be used.
The service role key is never used by RUN. Don't add it to the page.
