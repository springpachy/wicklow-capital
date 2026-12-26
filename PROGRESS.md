# Wicklow Capital progress

Updated December 25, 2026

[Wicklow Capital is live on Render](https://wicklow-capital.onrender.com/) for practice and private sessions with two to eight friends. It also runs locally. See the [README](README.md) for setup, house rules and banker instructions.

## Accounts and career stats

- Added optional Google login through Supabase, cross-device seat recovery, saved avatar preferences and private room snapshots. Follow the [setup guide](ACCOUNTS.md) to enable accounts.
- The career screen tracks play-money results, sessions, preflop and postflop stats, PLO scoops, heads-up records and an opponent leaderboard. Practice, bot hands and hands before sign-in are excluded.
- Tested the migration, access restrictions, retries and friend visibility with local PostgreSQL. Exercised sign-in, an invite, a heads-up hand, mobile layouts and sign-out with two browsers and simulated provider responses.

## Session reports

- Private room snapshots expire 30 days after the host closes a session. Cleanup runs at startup and midnight UTC for local files and Supabase. Open rooms, profiles and career history stay intact.
- The ledger has a running table-wide CSV and session highlights for all players. The report covers streaks, comebacks, fold matchups, board-by-board rivals and favorite emotes. Closed snapshots omit these extra counters.
- Verified mid-hand and final downloads with two browser sessions, including identical final files for the host and a guest.

## Poker avatars and odds

- Hosts can choose blind presets or custom amounts and switch between ZYN rotation and manual game selection. Changes apply to the next hand. The session report accounts for mixed stakes. Career BB/100 needs the [blinds migration](supabase/migrations/202612250001_blinds.sql).

[PR #9](https://github.com/springpachy/wicklow-capital/pull/9) added avatars, table controls and the Rust engine.

- Players at the same private table can see each other sit, get up and walk. The avatar editor has tabs for face, hair, clothes, extras and drinks. Hats and glasses can be worn together. Older looks keep their appearance. Eleven animated reactions are available while seated.
- Each player can click their cup holder or use **P → Drink** to choose a drink for their seat. The green ZYN marker keeps its five dots and name. Its PLO trigger and rotation are unchanged.
- Cards stay on the 3D table. Table view keeps the same table design. It enlarges the player's hand and a single board, moves the print beside that board outward, darkens the room and leaves the avatars out. Each player's last action hangs below their name in a pill colored by kind. In both views, bets and the pot stay inside the white line and each player's own chips stay outside it. Adjustable bets and pot presets are available alongside the [keyboard shortcuts](README.md#playing-at-the-table).
- A shared Rust module handles hand evaluation, legal bets, contributions, side pots, refunds and payouts. A separate browser worker uses the exposed hands to calculate Hold’em wins and double-board Omaha equity during all-in runouts.
- Tested practice and private play locally in Edge, including two browser sessions and eight occupied seats. Verified avatar changes, walking, emotes, hidden cards, betting controls and the mobile layout.

## Room and table

- Rebuilt the room from the group's photos and videos with Three.js. The couch faces the fireplace and sits perpendicular to the window. The fireplace is white-painted brick with a brass surround and a moving fire behind its glass doors. The couch's leg turns up the side wall, has a low armrest halfway down it, and stops short of a woven-top bench holding the open chip case. The long rail runs parallel to the couch. The kitchen doorway is centered behind it with a pull-up bar across the opening. On the side wall, an open white door shows a laundry room with a red back door, and clicking it closes or opens it. The kitchen, dining room and hall are built as far as they can be seen through the doorway. To its left, the corner past the sliding doors has a floor lamp, a lattice-back armchair and a framed print.
- Modeled the navy folding table with its padded rail, silver cup holders, cream spade pattern, queens, printed card spaces and fold seam. The room includes the wall-mounted TV, bookcase, shelf, ceiling fan, staggered floorboards, paneling, wall pictures, cushions and throw. The right wall has a pair of sliding glass doors onto a wooden balcony with guardrails, stairs down to the left and autumn trees beyond, with curtains that start open.
- Each player has a seat perspective. Drag to look around, center the view or inspect the room from the back corner. Dimensions are estimates. Reference media stays local.

## Room effects

- Press G for Effects. Under Harmless, watch Matthew cook at the kitchen pass-through or follow the Wicklow cat around the house. The nearest seated human’s avatar lets the cat in during a shared 15-second pause. Kitchen sounds have their own volume control.
- The Harmful group lets the host add Sathvik, Steven and Aarush Tippa. These optional opponents can change the deal or fund calls with valuables. See [room effects](README.md#room-effects) for the rules.

## Gameplay

- Every player's stack and last action show in both views. Bets sit in front of the players and slide into the pot. All-ins deal one street at a time, and showdowns point out the winning cards.
- Private tables have a 30-second turn clock with three time extensions, automatic dealing and sitting out. Players can choose check/fold, check or call before their turn. Odds appear after betting closes on an all-in.

- The local Fisher–Yates shuffle mixes snapshots from up to six cameras in Hawaii, Hong Kong, Finland and New Zealand with fresh server randomness in Hold’em and PLO. Each hand uses a fresh AES-256-CTR stream and rejection sampling for the 51 swaps. The table menu identifies each hand’s image sources. The shuffle also works offline. See [how the shuffle works](README.md#how-the-shuffle-works).

- Private invite links, practice bots, seat recovery and server-side dealing. Only the owner receives their hidden cards before showdown.
- No-limit Hold’em with default 10¢ / 20¢ blinds. Players can choose individual play-money buy-ins and buy back in after busting. The default is $20. Cream, pink, blue and purple chips are worth 10¢, 25¢, $1 and $5.
- Two triggers for double-board pot-limit Omaha. A same-suit Hold’em flop queues the next hand. When the dealer reaches the green ZYN marker, that deal is a bomb pot and ZYN moves one occupied seat counterclockwise afterward.
- Two pinks per player, four hole cards and two labeled boards. The server enforces pot limits and the two-hole-card rule, then divides side pots, ties and odd cents.

## Session ledger

- One account per player records deposits, rebuys, Hold’em and PLO results, stack, amount committed and net across the session. A vacated seat can be reused without losing the previous player's results.
- The host chooses the banker and whether to return full prepaid stacks or settle only net changes. Closing requires matching totals and no hand in progress. The read-only payout summary lists directions and amounts. Payments happen outside the game.
- Copy the list or export the summary, buy-in history and hand results to CSV. The game does not move money.
- Private sessions save locally outside the web root. Practice is temporary. Session files, photos, videos, browser previews and installed dependencies are excluded from Git.

## Render deployment

- Deployed the Node web service with [render.yaml](render.yaml). The website and multiplayer WebSocket connections share the same HTTPS address.
- Verified the deployed client, table and ledger files against the local build. Two browser sessions joined a private table using an invite, posted different buy-ins and played Hold’em and a ZYN bomb pot. The shared ledger balanced at $16.05.
- Verified CSV export and seat recovery after closing and reopening a browser tab. These checks used simulated players.

## Local verification

- The Node suite covers accounts, database behavior, Rust hand rankings and odds, shared avatars, emotes and movement, shuffling, pause timing, NPCs, payouts and ledger reconciliation.
- Checked the Effects menu, kitchen audio and mute, cat entrance, follow camera, watch and car in Edge. Two local WebSocket clients shared a timed pause across a reconnect and continued the same turn.
- Checked the eight seat views and mobile layouts in Edge. Played a private Hold’em hand and a PLO hand with separate $5.25 and $10.80 buy-ins. The final balances totaled $16.05.
- Checked settlement preview, a separate banker, CSV entries for both games, copying payouts, refreshing and resuming in another tab. A separate Node process recovered a balanced session from disk.

## Remaining work

- Configure Supabase for each deployed service. Without it, private rooms rely on temporary local files. Export the ledger before leaving.
- Guest seat recovery still requires the original browser credential. Host transfer is not implemented.
- Verify the room dimensions and house rules with the group during a full game. With two occupied seats, the current opposite-direction rule means the buttons meet on every deal after the first collision.
