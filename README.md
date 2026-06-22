# Mood Avatar — Milestone 1

A browser avatar that sits at the top of every page. Your partner sets a mood
from their device; your avatar reacts live. This is the working skeleton —
real animations and polish come next.

## One-time setup (~10 min)

1. **Make a free Supabase project** at supabase.com (New project — any name/region).
2. **Create the table.** In the dashboard: SQL Editor → New query → paste all of
   `supabase-setup.sql` → Run.
3. **Get your keys.** Settings → API. Copy the **Project URL** and the **anon
   public** key.
4. **Paste them into `config.js`** (replace `YOUR-PROJECT` and `YOUR-ANON-KEY`).

## Load the extension

### Zen / Firefox
1. Go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select the `manifest.json` in this folder
4. Note: temporary add-ons unload when you restart the browser, so re-load it
   each session while developing.
5. First time you change a mood, Zen may ask you to grant access to your
   Supabase domain — allow it, or the realtime connection is blocked.

### Chrome / Edge / Brave
1. Go to `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** → select this folder
4. Pin the extension; click its icon to open the popup

The same folder works in both — the code auto-detects the browser.

## Test the sync

1. Open the popup, enter a shared pairing code (e.g. `us-two`), click **Save**.
2. Open any normal website — you should see the avatar at the top.
3. Click a mood in the popup → the avatar changes.
4. **Real test:** load the same extension + same pairing code on a second
   browser/device. Change the mood on one → watch it update on the other.

Whoever shares the pairing code is "paired." Keep the code non-obvious so
nobody else can push moods to you.

## How it fits together

- `content.js` — injected on every page. Reads the current mood (so a fresh page
  is correct) and subscribes to live broadcasts.
- `popup.js` — saves the pairing code and sends a mood: it both **upserts** the
  row (persistence) and **broadcasts** it (instant update).
- `content.css` — the avatar + mood animations, namespaced and `!important` so
  host-page CSS can't break it.
- `lib/supabase.umd.js` — bundled locally because MV3 bans remotely loaded code.

## Next, in Claude Code

This is the scaffold to iterate on. Good first tasks:
- Swap the CSS-blob avatar for your real art (sprite frames or a looping clip).
- Add a drag-to-reposition handle and remember the position.
- Handle sites with strict CSP that block the injected element.
- Move the realtime connection so it survives navigation more gracefully.

## Known milestone-1 limitations

- The avatar re-subscribes per page load (fine, just not optimal).
- The anon RLS policy is permissive — security gets real in milestone 3.
- Firefox needs minor manifest tweaks; this targets Chrome first.
