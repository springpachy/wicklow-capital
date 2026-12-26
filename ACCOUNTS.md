# Player accounts and career stats

Open **Career** in the game header. Guests can keep playing without a Google account. A signed-in player can use the same invite link on another device to recover their seat, stack and avatar. Joining again as the same account replaces the old connection. The private table name is remembered for future games. Sign in before dealing the first hand you want to count.

## Set up Supabase

For an existing project, run only [the blinds migration](supabase/migrations/202612250001_blinds.sql) in the SQL editor before the first custom-stakes game. For a new project, run it after step 1 below. Older results without a recorded blind use 20¢. Until the migration runs, career stats show Hold’em dollars per 100 hands. Gameplay and session exports work either way.

1. Create a dedicated project. Open its SQL editor and run [the migration](supabase/migrations/202612230001_career.sql) once. It creates three tables and two functions. The app uses a server-only secret key. Anonymous and authenticated browser clients have no direct access to the tables or functions.
2. In **Authentication → URL Configuration**, allow the exact redirect `http://127.0.0.1:3000/auth/callback` and your production equivalent, for example `https://wicklow-capital.onrender.com/auth/callback`. Set Site URL to the canonical game origin.
3. In **Authentication → Providers → Google**, copy the Supabase callback address. In [Google Auth Platform](https://console.cloud.google.com/auth/clients) create a web application client. Use the Supabase callback `https://<project-ref>.supabase.co/auth/v1/callback` as the Google authorized redirect URI. Allow the intended users if the Google application is in Testing. Enable Google in Supabase, enter the Google client ID and client secret there and save. See the [provider guide](https://supabase.com/docs/guides/auth/social-login/auth-google).
4. Copy [.env.example](.env.example) to `.env` if the file does not exist. Set `SUPABASE_URL` to the project URL, `SUPABASE_PUBLISHABLE_KEY` to the full publishable key and `SUPABASE_SECRET_KEY` to the server secret from [API Keys](https://supabase.com/docs/guides/api/api-keys). Keep the secret out of Git, browser code and logs. Use `APP_ORIGIN=http://127.0.0.1:3000` locally. Use the exact hostname, protocol and port without a trailing slash.
5. Run `npm ci` and `npm start` on Node 22.9 or newer. Open [the local app](http://127.0.0.1:3000) and choose **Career → Sign in with Google**. For guest-only play, leave all three Supabase values unset.
6. For Render, add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` under **Environment** on the web service. Use the exact names without a `NEXT_PUBLIC_` prefix. Leave `APP_ORIGIN` empty to use Render's built-in `RENDER_EXTERNAL_URL`, or set it to your public HTTPS origin for a custom domain. Keep `/auth/callback` in Supabase's redirect allowlist only. Choose **Save and deploy** between games. Use one server instance per environment and separate projects for development and production if real games are running.

### Troubleshooting guest mode on Render

Render supplies settings directly to the process. A missing local `.env` file is expected. With all three Supabase settings empty, the app starts in guest mode. Partial settings stop startup and the log names the missing variables. A failed deployment can leave the previous version serving guests. After a successful deploy, open `/api/account` on the game domain and check for `"enabled":true` before testing Google sign-in.

## What gets counted

- Each private room is a session. A signed-in player's results start with their next deal. A guest can play against a signed-in player, but the guest has no career entry. Practice and any hand dealt to a bot or NPC are excluded. Joining a table mid-hand and rebuying never count as wins or losses.
- Net uses the server's per-hand stack change in integer cents of play money. The chart shows cumulative net by session, including completed hands in open rooms. Point to a session or use the arrow keys on the chart. The ledger remains the source for settlement. Its totals can differ if the room includes untracked hands.
- Hold’em VPIP and PFR divide voluntary preflop entries and preflop raises by Hold’em hands. The 3-bet rate divides re-raises by opportunities to re-raise after exactly one preflop raise. BB/100 divides each Hold’em result by that hand’s big blind before averaging over 100 hands. Aggression is postflop bets and raises divided by calls across both games.
- Showdown wins include any share won, including a tie or side pot. PLO scoops require winning both boards outright at showdown. Heads-up results use the sign of net change when exactly two players were dealt in.
- Friends are signed-in accounts you have shared a qualifying hand with. They can see your poker name, all-time net and hand count. Only your own session history and detailed stats appear on your screen. Names are display labels and may repeat across tables.

## Storage and recovery

The Node server owns Google sign-in through Supabase Auth with PKCE. A browser receives an opaque HttpOnly session cookie. Sessions end on sign-out, a server restart or after 12 hours. Sign in again and use the same invite to resume an account seat. Keep guest seat tokens and invite links private.

The database holds one profile per account, a private snapshot per room and per-player results keyed by account, session and hand. Only snapshots contain the deal and seat credentials. Keep these and the local backups in `.sessions/` private. A signed-in player's Google email is never placed on the table or leaderboard.

**End session** starts a 30-day retention period for the final ledger. The server checks for expired snapshots on startup and at midnight UTC. Cleanup skips open rooms, active writes and local backups containing results that Supabase has yet to confirm. Only room snapshots expire. Player profiles and career history remain. Payments are handled outside the game.

If an older project has custom grants that prevent cleanup, run `grant delete on public.wicklow_rooms to service_role;` once in its SQL editor. The setup SQL already includes this permission.

The server saves the snapshot and new results together in a database transaction. Repeated submissions are deduplicated. Changes during a write are queued for the next snapshot. A failed write retries after ten seconds. If the host loses its local disk before a pending write succeeds, the last unsynced actions can be lost. Check the save warning and export the session ledger before a restart. Existing local games have no retroactive account history.

Run `npm test` for account and game tests, including migration and privilege checks in a disposable PostgreSQL database using PGlite. To check a live project, use separate browser profiles and two Google accounts. Play a heads-up hand, compare the two nets, reload both career screens, then try a practice hand and confirm the totals remain the same.
