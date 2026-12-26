# Wicklow Capital

First-person Texas Hold’em and double-board pot-limit Omaha for two to eight friends, using play chips. The table and room are built in Three.js. The Node server deals cards, validates bets, resolves side pots and only sends hidden cards to their owner.

[Play Wicklow Capital on Render](https://wicklow-capital.onrender.com/)

Choose **Invite friends** to start a private table. Pick the blinds and PLO mode, then share the room link. The homepage opens practice mode.

## Table rules

The host can choose a blind preset or enter the small and big blinds in dollars and cents. During a session, open **Table menu → Change blinds & PLO**. Everyone can see changes scheduled for the next deal. The current hand keeps its original stakes.

- **ZYN rotation** is the default. The dealer meeting ZYN or a same-suit Hold’em flop triggers a double-board PLO bomb pot.
- **Host toggle** keeps the selected game until the host switches. Between hands, use **Switch to PLO** or **Switch to Hold’em** beside the deal button. Automatic PLO triggers are off. Use **Pause** to stop the deal countdown if you need more time.
- PLO keeps the 50¢ ante. The configured big blind sets the minimum opening bet. The session CSV uses each hand’s stakes to calculate Hold’em BB/100. For lifetime BB/100, apply the [blinds migration](supabase/migrations/202612250001_blinds.sql) before playing at custom stakes.

See [project progress](PROGRESS.md) for the current features, verification and limitations.

## Accounts and statistics

Choose **Career** to sign in with Google and follow your results across sessions. The leaderboard includes signed-in players who have shared a qualifying hand with you. Only private hands played without bots count. Guests can still join with an invite link.

See [account setup and stat definitions](ACCOUNTS.md) for the Supabase migration, Google configuration and privacy details. The default installation works in guest mode without any credentials.

## Run locally

Use Node 22.9 or newer. From this folder, run `npm ci` and then `npm start`. Open [the local table](http://127.0.0.1:3000). Run `npm test` to check dealing, turn order and payouts.

- Practice starts on the flop against three computer players. Click the room and the mouse turns the view, with no button held. Q brings the cursor back, and Q or a click on the room hands the mouse over again. M opens the menu and C the seat map, and the view follows the mouse again once they close. On a phone, drag to look. Scroll to change the field of view, and choose **Center view** (Z) to face the table again without changing the zoom. To undo the zoom, open the table menu and choose **Reset zoom to this default** in the View tab of Settings. Move **Default field of view** there to change the default, which is remembered on that device. In the table menu, choose **View from back corner** for a view of the layout. Choose **Return to seat** to resume.
- Every betting button names its key: F folds, V checks or calls, R opens the bet or raise, Enter confirms it and X or R cancels it. While a bet is open, the arrow keys change the amount by a big blind, or five with Shift, A picks the most allowed, and typing a number sets it. By key, folding and going all in take a second press, and keys rest for half a second as your turn begins. Enter also deals the next hand.
- To walk around the house, choose the house button or click the kitchen doorway behind the couch. The doorway lights up when you point at it, or whenever it is in view on a touch screen. Walk with W, A, S, D or the arrow keys, hold Shift to go faster and move the mouse to look, with no button held. A crosshair marks what a click will hit. Q or Esc frees the mouse, and Q or clicking the view takes it back. If the browser won't hand over the mouse, the view follows the visible cursor and keeps turning while it is near a side. The View tab of Settings has a mouse speed slider. On a phone, use the on-screen stick and drag to look. The poker room itself is only for sitting: click its doorway, press E near it, or choose **Return to seat** (R) from anywhere to sit back down. **Choose a seat** (C) at the doorway opens the seat map.
- Your seat and chips are kept while you walk, and you sit out new hands. If you leave in the middle of a hand, you stay in it. At a private table your 30-second turn clock keeps running while you’re up, and you check or fold when it ends. Practice waits for you. Once you join, you can see other players from the same table walking around. Exploring before joining stays private.
- Choose **Invite friends**, enter a name and create a private table. Copy the link and open it in a second tab to test locally. A loopback address only works on your computer.
- Anyone with the link can join an open seat, or choose **Look around the house first** and join from the doorway later. Until they join they see none of the game. Choose **Deal cards** when everyone is present. Late arrivals play the next hand.
- To change places, press C and tap an open seat. On a phone, open the table menu and choose **Switch seat**. Between hands you move at once. During a hand the seat is reserved and you move at the next deal, unless you cancel. The dealer button and ZYN stay behind, so a move can bring a blind sooner or skip one.
- Each player chooses a play-money buy-in in dollars and cents. The default is $20. A player with an empty stack can choose **Buy back in** or sit out. Bots refill automatically.
- Private tables deal the next hand by themselves, 8 seconds after a showdown or 4½ after everyone folds. Anyone can choose **Next hand** to skip the wait or **Pause** to stop dealing until someone deals again. **Sit out next hand** in the table menu keeps your seat and chips until you choose **I’m back**. Practice waits for you to deal.
- Blinds default to 10¢ / 20¢. The cream chips are worth 10¢, pink 25¢, blue $1 and purple $5. Stack totals include leftover cents and the display caps each physical pile at 20 chips. Raise amounts are totals for the current round.
- Refresh the original tab to reconnect. After closing the tab, reopen the invite in the same browser profile and choose **Resume last seat**. A disconnected player checks or folds after 15 seconds on their turn when other players remain connected. Reconnecting in time restores what was left of the turn, or 10 seconds if that is more.

## Room effects

Press **G** or click the sparkle button in the top bar to open **Effects**. Press **Z** to leave a camera view and return to your seat or your spot in the house.

### Harmless

- **Matthew** flips steaks beside four unseasoned eggs at the kitchen pass-through. Walk over or choose **Watch** for a close-up. The sizzling and clatter get louder as you enter the kitchen. Adjust **Matthew’s kitchen** under **Settings → Audio**.
- **The Wicklow cat** arrives once per session, 45–120 seconds after the first deal or when play next resumes. The nearest connected human at the table gets up to slide the balcony door open. Everyone sees that player’s avatar during the 15-second pause, then the same turn resumes. In practice, choose **Preview** while seated to start the visit immediately. Once play resumes, choose **Follow** to see the cat stop for a look at Matthew’s steaks and explore the house. Sliding the **Cat cutscene** switch off cancels the visit and its pause for the whole table. Any player can change it until the cat arrives, and private tables save it with the session.

### Harmful

Private tables start with no harmful NPCs. Only the host can add or remove them between hands. In practice, changing NPCs during a hand starts a fresh practice session. Each NPC takes one of the eight seats.

The table identifies active NPCs. They use play credit and deliberately change the odds. Their accounts stay in the ledger if you remove them. Adding them back restores their balances.

- **Sathvik** chooses the strongest of ten Hold’em hands or the best combined result from six Omaha hands against the upcoming boards. He uses his own cards and the undealt remainder. Other hands and board cards stay in place.
- **Steven** checks or calls every bet. When short, he puts down a watch, car or other valuable for exactly the missing amount. The ledger and CSV list the item as play credit.
- **Aarush Tippa** starts with low cards, usually 4–5 offsuit in Hold’em. On his turn he looks for a way to beat every live opponent with the remaining deck. He checks or calls and arranges those future cards, or folds if he can only tie or lose. In Omaha he tries to win both boards, then settles for one if necessary. He can change the future board that Sathvik picked his hand against. Exposed cards and other players’ hands stay fixed.

## Playing at the table

Your cards sit face up on your own rail. Other players see their backs until a showdown. Folded cards stay private. Use the controls along the bottom of the screen or these shortcuts.

Click the cup holder to your right, or press **P → Drink**. Pick **Tipp’s Purple Monster**, **Black coffee**, **Diet Dr Pepper**, **White Monster** or **No drink**, then select **Save drink**. Everyone sees your choice. It stays at the table while you walk around and follows you when you switch seats. **Surprise me** on the Drink tab changes only the drink.

| Key | Action |
| --- | --- |
| G | Open room effects. |
| P | Edit your avatar or drink. Signed-in players save their choices to their profile. Guests save them on this device. |
| T | Send one of eleven animated table reactions. |
| B | Switch between your seat and table view, which shows the cards and chips from above without the avatars. Emotes appear beside names. |
| O | View the odds breakdown while the board runs out after an all-in. |
| H | Use a time extension on your turn at a private table. |

Press the same key again to close whatever it opened. This also works for the table menu (M), the seat map (C) and Effects (G).

When betting, choose half, three quarters or the full pot, or enter a total. Presets include a call before calculating the raise and respect the allowed minimum and maximum. Duplicate sizes collapse when chips or pot limits cap the bet.

Each player’s label shows their stack and what they last did, such as “Raised to $1.20”. Bets stay in front of the players until the round ends, then slide into the pot. When nobody left in the hand can bet, the hands turn up and the rest of the board comes one street at a time. The winning cards get a gold edge at a showdown. In double-board Omaha that covers the winner of each board.

### Acting before your turn

While you wait, press **F** for check/fold or **V** to check or call the amount shown. Your choice plays when your turn comes, and pressing the key again cancels it. A check or call is canceled if the price changes, and every choice ends with the betting round.

### Turn clock

At a private table each turn lasts 30 seconds, with a chime when 10 are left. Everyone sees the countdown. You start with three extensions of 30 seconds each and can use more than one on a turn. You earn one back every 10 hands you’re dealt, and never hold more than three. If time runs out you check when that’s free and fold otherwise. You then sit out the next hand unless you act again first. Practice has no clock.

### Estimated odds

In practice and private rooms, odds appear only when an all-in has ended betting and there are still cards to come. Every player in the showdown can see their own odds, including someone who covered a shorter stack. Folded players and spectators see no estimate. Side betting must finish first.

Hold’em shows the chance of an outright win. Double-board Omaha shows expected pot share, with a breakdown for winning each board, tying and scooping both. Each Omaha hand must use exactly two of its own cards and three community cards.

The browser uses the exposed hands and public boards. With one or two cards left it checks every possible runout. With more cards left it samples 5,000 runouts without replacement across boards. It cannot see the deck or folded cards. Estimates exclude NPC card manipulation, side pots and odd cents.

### Rust engine

[Poker rules](poker.rs) compile to [WebAssembly](public/poker.wasm). The server uses Rust for hand rankings, bet sizing, raise validation, capped payments, side pots, ties and refunds. Node manages turn order, dealing, sockets and the session ledger. The odds worker uses its own instance of the same module. The test suite compares Rust rankings with the previous JavaScript evaluator.

The compiled module is included so a normal install and Render deployment only need Node. After changing the Rust source, install the target with `rustup target add wasm32-unknown-unknown`, run `npm run build:poker`, then `npm test`. Commit the updated module with its source.

## How the shuffle works

These steps describe the initial shuffle. When enabled, Sathvik and Aarush apply their effects afterward.

```mermaid
flowchart TD
    A["Camera IDs and SHA-256 image hashes"] --> B["Camera digest (SHA-512)"]
    B --> C["HMAC-SHA-256"]
    D["Fresh 32-byte server secret"] -->|Key| C
    C -->|Per-hand key| E["AES-256-CTR"]
    F["Fresh 16-byte initial counter"] --> E
    E --> G["Rejection sampling"]
    G --> H["Fisher–Yates shuffle"]
    B -->|First 8 bytes when cameras contribute| I["Public frame fingerprint"]
```

Open **Table menu** and expand the hand number to see which inputs the server used. Two hands can share a frame fingerprint and still have independent shuffles. The fingerprint describes the images only. It cannot prove what deck the server chose or whether the server ran this code.

While players are connected, the Node server polls six cameras across four time zones. Different daylight hours help keep the images varied. A dark frame is safe to use because the shuffle gets its private randomness from the server.

- Three [USGS cameras at Kīlauea, Hawaii](https://www.usgs.gov/volcanoes/kilauea/summit-webcams) include a thermal view.
- The [Hong Kong Observatory](https://www.hko.gov.hk/en/wxinfo/ts/webcam/HKO_photo.htm) supplies a weather image.
- [Fintraffic / Digitraffic](https://www.digitraffic.fi/en/road-traffic/) supplies the Pakila road camera in Helsinki, Finland (C0151301).
- [GeoNet](https://www.geonet.org.nz/data/types/camera) supplies the north view of Mount Ruapehu, New Zealand.

One cache serves all rooms. Requests have a six-second timeout and a 2 MiB limit per image. Only SHA-256 digests and expiry information stay in the cache. Unchanged responses cannot extend a frame's 20-minute lifetime. On startup, or when all frames expire, play continues immediately with server randomness alone. Set `WICKLOW_CAMERAS=off` before starting the server to disable all camera requests.

Fisher–Yates fills the deck from the end. It chooses one of 52 cards for the last position, then one of the remaining 51 for the next position. After 51 swaps, the last remaining card is already in place.

For each hand, [shuffle.js](shuffle.js) combines the camera IDs and SHA-256 image hashes into one SHA-512 digest. With no cameras, it hashes an empty list. The server uses 32 fresh secret bytes from [Node crypto.randomBytes](https://nodejs.org/api/crypto.html#cryptorandombytessize-callback) as the HMAC-SHA-256 key and computes the HMAC over a version label and the full camera digest. The result is the AES-256 key for this hand. A fresh 16-byte initial counter starts the AES-256-CTR stream. Only the camera names and a short fingerprint of the public camera digest appear in the shuffle details.

The shuffle reads 32 bytes at a time from the same stream. With 52 cards left, it accepts byte values 0 through 207 and rejects 208 through 255. Each index has exactly four accepted values after taking the remainder modulo 52. For each subsequent step the cutoff changes to the largest multiple of the remaining card count less than or equal to 256. Rejected bytes consume more stream output as needed. If the server cannot generate private randomness, the deal fails.

## Download session stats

Open **Ledger → Download stats CSV** while playing or on the final ledger. Every seated player, including guests, can download the same table-wide report. It includes one row per player, separate Hold’em and PLO results, buy-ins, rebuys, and the [play stats](ACCOUNTS.md#what-gets-counted). **Export CSV** provides the payout summary and hand-by-hand changes.

- The report counts completed hands only. The live balance excludes outstanding bets from the calculation and reflects the last settled balance plus any new funding. An active hand’s result appears once it ends.
- A hot streak counts consecutive profitable hands. The biggest comeback measures the largest gain from a negative session low. Rebuys never count as a gain.
- A fold is credited to the last bettor or raiser only when the folding player faces that wager on the same street. Posting blinds earns no credit.
- Showdown matchups compare each pair of live players once per shared board regardless of side pots. W-L-T is from the row player’s perspective. A PLO split can give both players a win. Tied leaders share credit. Favorite emotes include accepted reactions only.
- Session stats include hands against NPCs, which are excluded from lifetime stats. A blank rate means no opportunity or no data. Earlier rooms may have partial action coverage.

Download before leaving the final ledger. The report is generated on demand. The additional counters travel with an open room for reconnects and are omitted from closed-room saves. After that room unloads, its saved ledger can still supply financial results, but detailed session-only counters are gone. Signed-in players keep their career results after the room expires.

## Settle a session

Open **Ledger** in the top bar at any time. Each player's net combines completed Hold’em and PLO hands. During a hand, the stack and committed amounts together account for that player's balance.

1. Finish the hand. The host chooses the banker and the settlement method. If the bank already collected the buy-ins, use **Buy-ins collected upfront** to return each player's full remaining stack. Otherwise choose **Settle net at the end** to collect losses and pay winnings.
2. Check the preview. A $20 buy-in and $27 final stack mean a $27 cash-out with prepaid buy-ins or a $7 payment under net settlement.
3. Choose **End session** and confirm to lock the game and the amounts. The game blocks closing while a hand is active or if the totals disagree.
4. **Copy payouts** lists who pays whom and how much. Handle payments outside the game. **Export CSV** includes the player summary, individual buy-ins and rebuys, and each completed hand's net changes.

Private tables save to the server's ignored `.sessions/` directory and, when configured, to Supabase. Keep these snapshots private because they include seat credentials and the current deal. The browser remembers the last private seat for each room. Practice games reset when reloaded.

## Leaving and closing a room

- **Taking a break.** Keep the invite link. When the last player disconnects, the server saves the room and removes it from memory after 60 seconds. The link can reopen the room while the local or cloud snapshot exists.
- **Finishing for the night.** Select **Pause** between hands to stop automatic dealing. The host selects **Ledger → End session** and confirms. This locks play and new joins. Returning players can reopen the saved ledger for 30 days after closing. Viewing it does not extend the deadline.
- **Cleanup.** The server checks for expired snapshots in Supabase and `.sessions/` on startup and at midnight UTC. Open rooms stay available even if everyone disconnects. Cleanup preserves player profiles and career results.
- **Saving the results.** Choose **Export CSV** before leaving. Render sleeps automatically after 15 minutes without incoming traffic. You don't need to suspend it manually. The [free service](https://render.com/docs/free) loses local files when it sleeps, restarts or redeploys. Synced Supabase snapshots survive. Avoid deploying during a game.

## House rules

- In ZYN rotation, a Hold’em flop with all three cards of one suit queues a fresh double-board PLO bomb pot for the next deal. Finish the current hand first.
- The green ZYN marker starts one occupied seat counterclockwise from the first dealer. When the dealer reaches it, that deal is a bomb pot. After the hand the marker moves one occupied seat counterclockwise. A suited-flop trigger alone leaves the marker in place. If both triggers coincide, play a single bomb pot. With only two players the two buttons meet on every subsequent deal.
- Each player antes two pink chips (50¢) or their remaining stack if short. Everyone gets four cards. Both flops are dealt before betting begins. The **Pot** button sets the largest legal pot-limit bet or raise.
- Use exactly two hole cards and three community cards per board. Each pot is split between A and B, with any odd cent going to A. Tied winners split their share clockwise from the dealer.
- To try this immediately, open the table menu in practice and select **Practice a PLO bomb pot**.

## Deploy another instance on Render

One [Render free web service](https://render.com/docs/free) runs the website and WebSocket server together. After pushing the project to GitHub, choose **New → Blueprint** in the [Render dashboard](https://dashboard.render.com), connect this repo and review the free service defined in [render.yaml](render.yaml). Alternatively, choose **New → Web Service** with the following settings.

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Plan | Free |
| Build | `npm ci --omit=dev` |
| Start | `npm start` |
| Environment variable | `HOST=0.0.0.0` |

Open the deployed HTTPS URL before creating the room, then share the invite link. Render supplies the port. The free service can take about a minute to wake up after an idle period.

## Room references

Keep the original photos and videos in the ignored `media/` and `catfiles/` directories. The server only serves specific client files and dependencies. The game draws its own materials, cat, card art and furniture and runs without the reference files.

The far wall faces the entry, with the ladder shelf to the right of the fireplace. To its left, the TV is mounted on the wall and turned toward the table, above a bookcase that sits flat against the wall. A still ceiling fan hangs near the middle of the room. Behind the couch, an open white door on the side wall leads to a small laundry room with a red back door. Click the white door to close or open it. The closet door in Matthew's room slides the same way. The door and the fire have sounds, made in code like the turn chime, and the Audio tab of Settings, in the table menu, has a volume slider for each and a button that mutes them all, remembered on that device. The fire goes quiet whenever another tab, window or app is in use. The kitchen doorway shows the refrigerator, a white cabinet, a counter with stools, and the dining room and hall beyond. The rest of the house is in [house.js](public/house.js), with the small household items in [decor.js](public/decor.js), and walking is in [walk.js](public/walk.js). Only rooms that can be seen through the doorways are drawn, which [sight.js](public/sight.js) works out for every picture, so a new opening between rooms has to be listed there. Adjust furniture in [room.js](public/room.js), seating and felt in [table.js](public/table.js), and viewing angles in [app.js](public/app.js). Dimensions are estimates from the two photos and videos. The L-shaped couch faces the fireplace and seats three along the long rail. Its leg runs up the side wall and holds the seat at that end of the table. A low armrest follows the wall halfway down the leg, and the rest has no back. The fireplace is white-painted brick with a brass surround and glass doors, and a fire burns behind them. The flames hold still for anyone whose device is set to reduce motion. The bookcase under the TV has glass doors and is filled with books and a few flat items. A wooden bench with a dark blue woven top stands along the side wall past the leg and holds the open chip case, with room for a chair between it and the table. The near right corner, past the sliding doors, holds a framed comic-style print, a floor lamp with a side reading light and a lattice-back armchair. Community cards stay in the same printed spaces from every seat.
