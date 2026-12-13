# Queen City 21 

A casino blackjack game that runs in any phone or desktop browser. No install, no account, no real money.

- Shoe-dealt blackjack with house rules (main floor and high limit tables) plus a "home game" table with your own rules
- Lucky Lucky, Buster Blackjack and TriLux opening wagers, with optional side bets configured in Casino Maker
- Play with friends: one phone hosts a table and friends join with a six-character code or an invite link
- Training room: dealer-led lessons, a basic strategy drill, a Hi-Lo card counting drill and a strategy chart
- Six immersive 3D worlds: Grand Casino, Astral Station, Everdawn Grove, Ocean Observatory, Ember Citadel, and Christmas Lodge
- Physical table equipment, playing cards and wager chips, with camera orbit and zoom throughout normal play
- Casino Maker: one editor for 2D tables and 3D worlds, with live previews, presets, saved designs, materials, lighting, chips, cards and table rules
- Portrait and landscape layouts

Each player's bankroll, stats and settings are saved in their own browser.

The **Share anonymous hand data** switch in **Menu → Settings** is on by default. This preference lives in Settings and does not occupy the home screen. A device switched off stays off. When on, each completed round (table rules, cards, decisions, wagers and results, linked by a random installation ID) goes to the game's own table service. After a connection loss the game retries queued rounds. Turning the switch off clears unsent rounds.

Added to the Home Screen, the web game also opens without a signal for solo play: a small offline helper (`sw.js`) keeps a copy of the page, pictures, sounds and the two bundled typefaces (Cinzel and Inter, SIL Open Font License, in `fonts/`). The page itself always comes from the network when there is one.

Shared tables and hand sharing both run on the game's own table service in [worker/](worker/README.md), a Cloudflare Worker on the owner's account.

## iPhone app

The iPhone app bundles the table for offline solo play and can show your hand in the Dynamic Island with sound turned off. It keeps its own bankroll and history. [Build and install the iPhone app](ios/README.md).

## Casino Maker

Open **Casino Maker** from Home or the game menu. Every opening starts with **2D Table** or **3D World**. After choosing, the same editor contains every option for that view: table styles, felt and rail materials, chip collections and denomination colors, card faces and backs, lighting, lettering, trim, saved designs and table rules. The 3D editor also contains the six worlds; the 2D editor includes the original overhead table and a Christmas Table preset. The back arrow returns to the two choices. Changes save automatically.

Each view remembers its own appearance, name and Christmas-decoration preference. Selecting a different view restores that view's design without changing cards, wagers, bankroll, rules or history. Existing users keep their current appearance during migration. Up to 12 named designs can be saved for each view; older saved designs remain available in both and are labeled Shared design.

Casino Maker is the only place to change appearance or select the game table. Its **Table rules** section contains table choice, custom rules and side-bet offerings. Rules remain shared between views and unlock only between solo hands. Changing the game table or its rules starts a fresh shoe; visual changes do not. Settings contains sound, coaching and gameplay preferences. The camera toolbar contains camera controls only.

## Cinematic table and releases

The locally bundled Three.js renderer supplies the worlds, table, dealer equipment, playing cards and wager-chip meshes. Each world has its own complete 360° panorama, mapped once around the scene with a narrow blend at the rear join. Landmarks occupy distinct directions: the orbital planet, for example, appears once instead of repeating across mirrored panels. Distant surroundings use panoramic artwork; the table, nearby architecture and interactive objects are modeled in 3D. Only the selected panorama is resident in the renderer. The game DOM remains authoritative for cards, wagers, controls and accessible labels. Rendering follows the current inventory, appearance and animations; it cannot deal cards or change bankrolls. It redraws when the scene changes, pauses when hidden, and falls back to a lightweight table if WebGL is unavailable. Original 2D restores the existing overhead table and releases the 3D renderer.

The 3D header shows **Menu** and a compact status with the current wager and turn. Tap the status for table details. To bet, tap **Main** or an available side bet printed on the felt, then tap a chip stack near your seat. You can also drag a chip directly onto a betting area. **Menu → Rules** lists the side bets and payouts. Keyboard players can focus a side bet and press **I** to open its paytable. Your remaining stacks stay on the felt during play and dim until betting reopens.

The seated 3D camera stays active throughout the hand. Drag an open part of the table to orbit, pinch or scroll to zoom, or choose **Menu → Adjust zoom or reset view**. With the toolbar open, use the arrow keys to orbit and **+** or **−** to zoom. **Reset** returns to your seat. **Done** closes the toolbar and keeps the selected view. When hand signals are enabled, opening this toolbar temporarily restores the regular action buttons so you can move the camera without signaling a play.

Choose a world in **Casino Maker → 3D World** without changing the current hand or bankroll. Table styles remain independently customizable, and saved designs retain their world.

Christmas lights and decorations belong only to **Christmas Lodge** in 3D and **Christmas Table** in 2D. **Casino Maker → Lighting** can turn off the additional decorations around the table; the lodge's tree and fireplace remain part of its panorama. Choosing a different 2D preset removes Christmas decorations. The calendar does not add them to other tables or worlds.

After changing the page or scene assets, run `python scripts/stamp_build.py`. This fingerprints the scene dependencies and refreshes the existing HTML build marker, so the between-hands updater also detects a change confined to external scene code or styles.

The public website is served from `gh-pages`. A merge to `main` alone does not publish it. A release must update the runtime files on `gh-pages`, confirm the corresponding Pages deployment, and verify the live page's build marker. Include `index.html`, `sw.js`, `table-scene.js`, `table-scene.css`, `vendor/`, and any changed runtime assets. The native resource phase and its CI validation also include the scene files and vendor directory.

## Credits

- Card faces: Vector Playing Cards by Byron Knoll (public domain)
- Card, chip and shuffle sounds: Casino Audio by Kenney (CC0)
- 3D renderer: Three.js r170 (MIT; license in `vendor/three-LICENSE.txt`)
- Environment panoramas: AI-generated artwork created for this game; nearby architecture and interactive table objects are rendered in 3D
