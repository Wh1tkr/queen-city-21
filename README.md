# Queen City 21 

A casino blackjack game that runs in any phone or desktop browser. No install, no account, no real money.

- Shoe-dealt blackjack with house rules (main floor and high limit tables) plus a "home game" table with your own rules
- Lucky Lucky, Buster Blackjack and TriLux opening wagers, with an optional post-deal EZ Bust offer in Settings
- Play with friends: one phone hosts a table and friends join with a six-character code or an invite link
- Training room: dealer-led lessons, a basic strategy drill, a Hi-Lo card counting drill and a strategy chart
- Six immersive 3D worlds: Grand Casino, Astral Station, Everdawn Grove, Ocean Observatory, Ember Citadel, and Christmas Lodge
- Physical table equipment, playing cards and wager chips, with camera orbit and zoom throughout normal play
- Table Studio with a live 3D preview, world selection, 11 table-style presets, saved designs, customizable materials, lights, chips and cards
- Portrait and landscape layouts

Each player's bankroll, stats and settings are saved in their own browser.

The **Share anonymous hand data** switch in **Menu → Settings** is on by default. This preference lives in Settings and does not occupy the home screen. A device switched off stays off. When on, each completed round (table rules, cards, decisions, wagers and results, linked by a random installation ID) goes to the game's own table service. After a connection loss the game retries queued rounds. Turning the switch off clears unsent rounds.

Added to the Home Screen, the web game also opens without a signal for solo play: a small offline helper (`sw.js`) keeps a copy of the page, pictures, sounds and the two bundled typefaces (Cinzel and Inter, SIL Open Font License, in `fonts/`). The page itself always comes from the network when there is one.

Shared tables and hand sharing both run on the game's own table service in [worker/](worker/README.md), a Cloudflare Worker on the owner's account.

## iPhone app

The iPhone app bundles the table for offline solo play and can show your hand in the Dynamic Island with sound turned off. It keeps its own bankroll and history. [Build and install the iPhone app](ios/README.md).

## Cinematic table and releases

Choose **Original 2D** or **Immersive 3D** from **Table view** on the home screen or in the game menu. The same setting is available in Settings and Table Studio. Your choice is saved on that device, and you can switch during a hand without resetting your cards, wagers, bankroll or history. Choosing a world or table style preserves the selected view.

The locally bundled Three.js renderer supplies the worlds, table, dealer equipment, playing cards and wager-chip meshes. Each world has its own complete 360° panorama, mapped once around the scene with a narrow blend at the rear join. Landmarks occupy distinct directions: the orbital planet, for example, appears once instead of repeating across mirrored panels. Distant surroundings use panoramic artwork; the table, nearby architecture and interactive objects are modeled in 3D. Only the selected panorama is resident in the renderer. The game DOM remains authoritative for cards, wagers, controls and accessible labels. Rendering follows the current inventory, appearance and animations; it cannot deal cards or change bankrolls. It redraws when the scene changes, pauses when hidden, and falls back to a lightweight table if WebGL is unavailable. Original 2D restores the existing overhead table and releases the 3D renderer.

The seated 3D camera stays active throughout betting, dealing, decisions and settlement. Drag an open part of the table to orbit, or pinch or scroll to zoom. **Camera** opens the world selector, zoom buttons and **Reset**, which returns to your seat. **Done** closes only that toolbar and keeps the selected view. Game controls remain available while the camera moves. Keyboard arrows and +/− move the camera while its toolbar is open; normal game shortcuts still work. If hand signals are enabled, open **Camera** to use table gestures for the view and show the regular action buttons. Worlds can be changed without changing the current hand or bankroll. Table styles remain independently customizable, and saved designs retain their world.

Christmas lights and decorations appear only in **Christmas Lodge**. Settings can turn off the additional decorations around the table; the lodge's tree and fireplace remain part of its surroundings. The calendar does not add Christmas decorations to other worlds.

After changing the page or scene assets, run `python scripts/stamp_build.py`. This fingerprints the scene dependencies and refreshes the existing HTML build marker, so the between-hands updater also detects a change confined to external scene code or styles.

The public website is served from `gh-pages`. A merge to `main` alone does not publish it. A release must update the runtime files on `gh-pages`, confirm the corresponding Pages deployment, and verify the live page's build marker. Include `index.html`, `sw.js`, `table-scene.js`, `table-scene.css`, `vendor/`, and any changed runtime assets. The native resource phase and its CI validation also include the scene files and vendor directory.

## Credits

- Card faces: Vector Playing Cards by Byron Knoll (public domain)
- Card, chip and shuffle sounds: Casino Audio by Kenney (CC0)
- 3D renderer: Three.js r170 (MIT; license in `vendor/three-LICENSE.txt`)
- Environment panoramas: AI-generated artwork created for this game; nearby architecture and interactive table objects are rendered in 3D
