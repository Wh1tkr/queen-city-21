# Queen City 21 

**Contributors and coding assistants:** start with [AGENTS.md](AGENTS.md), then [PROJECT_STATUS.md](PROJECT_STATUS.md). The shared [work log](docs/WORK_LOG.md) records decisions and handoffs; [CLAUDE.md](CLAUDE.md) points Claude to the same instructions and status.

A casino blackjack game that runs in any phone or desktop browser. No install, no account, no real money.

- Shoe-dealt blackjack with house rules (main floor and high limit tables) plus a "home game" table with your own rules
- Lucky Lucky, Buster Blackjack and TriLux opening wagers, with optional side bets configured in Casino Maker
- Play with friends: one phone hosts a table and friends join with a six-character code or an invite link
- Training room: dealer-led lessons, a basic strategy drill, a Hi-Lo card counting drill and a strategy chart
- Six immersive 3D worlds: Grand Casino, Astral Station, Everdawn Grove, Ocean Observatory, Ember Citadel, and Christmas Lodge
- Physical table equipment, playing cards and wager chips, with camera look, position and zoom controls throughout normal play
- Casino Maker: one editor for 2D tables and 3D worlds, with live previews, presets, saved designs, materials, lighting, chips, cards and table rules
- Player Journey: ten learning, play and design goals, existing skill badges, and four earned table designs
- Portrait and landscape layouts

Each player's bankroll, stats, settings and Journey progress are saved in their own browser.

## Saved-game reliability

The profile, table checkpoint and hand history are committed together in `qc21-save-v1`. Existing browser saves are imported on first launch; the old keys remain compatibility mirrors and cannot override a migrated save. A failed save pauses play and keeps the previous complete checkpoint. **Retry saving** commits the pending safe checkpoint before reloading.

One tab owns the saved game at a time. A second tab offers **Continue here**. The current tab saves, stops accepting writes and releases ownership before the next tab opens the latest checkpoint. Shared tables must be left in the original tab before a local handoff. This is browser-local protection; account-based continuation between devices remains future work.

Modern browsers use Web Locks for ownership. The storage-only fallback waits for a cooperative handoff and never forcibly takes control from an unresponsive tab. If the fallback owner was killed without releasing its record, continuation remains blocked; no unsaved state is overwritten. Use a browser with Web Locks for reliable crash recovery. This conservative limitation is tracked in the shared project status.

The **Share anonymous hand data** switch in **Menu → Settings** is on by default. This preference lives in Settings and does not occupy the home screen. A device switched off stays off. When on, each completed round (table rules, cards, decisions, wagers and results, linked by a random installation ID) goes to the game's own table service. After a connection loss the game retries queued rounds. Turning the switch off clears unsent rounds.

Added to the Home Screen, the web game also opens without a signal for solo play: a small offline helper (`sw.js`) keeps a copy of the page, its code and the two bundled typefaces (Cinzel and Inter, SIL Open Font License, in `fonts/`), and saves each world's pictures and sounds the first time that world is used. A world that was never opened needs a connection the first time. The game opens from the saved copy at once; a newer version is saved completely in the background and then loads between hands.

Shared tables and hand sharing both run on the game's own table service in [worker/](worker/README.md), a Cloudflare Worker on the owner's account.

## iPhone app

The iPhone app bundles the table for offline solo play and can show your hand in the Dynamic Island with sound turned off. It keeps its own bankroll and history. [Build and install the iPhone app](ios/README.md).

## Casino Maker

Open **Casino Maker** from Home or the game menu and choose **2D Table** or **3D World**. The section buttons stay in view while you edit one group of controls at a time. Choose a world or table style, then fine-tune the surface, chips, cards, lighting and details. **Saved** opens your collection. The back arrow returns to the two view choices. Changes save automatically.

The live preview sits above the settings on phones in portrait and beside them on wide screens. Choose **Expand** for a closer look, then **Settings** to return to the same section. You can drag the 3D preview to look around without changing the camera at your seat.

Each view remembers its own appearance, name and Christmas decoration preference. Selecting a different view restores that view's design without changing cards, wagers, bankroll, rules or history. Existing users keep their current appearance during migration. You can save up to 12 named designs per view. Older saved designs remain available in both and are labeled **Shared design**.

Casino Maker is the only place to change appearance or select the game table. Its **Table rules** section contains table choice, custom rules and side-bet offerings. Rules remain shared between views and unlock only between solo hands. Changing the game table or its rules starts a fresh shoe. Appearance changes preserve the shoe. Settings contains sound, coaching and gameplay preferences. The camera toolbar contains camera controls only.

## Player Journey

Open **Player Journey** on Home or in the game menu. **Goals** shows exact progress and points for completing rounds, lessons, strategy practice, flashcards, a workout, exploring worlds and saving a design. **Rewards** previews four earned designs, and **Badges** brings the existing skill badges into the same view. The Home card shows your rank and next reward. Progress updates quietly; Journey does not interrupt a hand with reward dialogs.

The ten goals award 1,200 points in total. **Copper Lounge** unlocks at 100 points, **Midnight Sapphire** at 350, **Ivory Atelier** at 700 and **Violet Crown** at 1,200. These are additional curated designs; every existing preset, world and chip collection remains available. An earned reward opens **Casino Maker → Table styles**, where **Use** changes its visual materials and chip palette. It keeps the current world, table name, rules, cards, wagers and bankroll. Each view continues to remember its own design.

Journey points are separate from chips and payouts. Progress lives in the same atomic browser save as the game. A completed, recorded round counts once, including after reload or another tab takes over. Older saves receive credit from actual completed history, recorded training and saved designs; the lifetime “Rounds played” statistic is not used because it increments before a round finishes. Missing old history cannot be reconstructed. Known goals and earned designs remain earned after resetting bankroll/stats or deleting a saved design. Account backup and cross-device Journey sync remain future work.

## Chip collections

All five chip collections share detailed denomination inlays and matching edge inserts across wallet stacks, wagers, dealer trays, chip movement, Casino Maker and the 3D table. Original casino and gilded clay use fine molded texture; ceramic has a smoother finish, Neon circuit has restrained fluorescent accents, and Obsidian alloy has a satin dark face. Gilded chips use thin foil details instead of thick metal rims. Chip colors and the four edge patterns remain editable in Casino Maker. Denominations, inventory and payouts are unchanged.

## Cinematic table and releases

The bundled Three.js renderer models the table, dealer equipment, cards and chips. Grand Casino and Christmas Lodge use furnished 3D rooms. Grand Casino has its own `casino-room.js` module with modeled joinery, stone surrounds, glazed bays, bar and curved upholstered furniture. A generated night-city exterior sits beyond the windows. Vertical wood grain, continuous counters, satin floor finishes and local contact/light shading distinguish the room's materials. Its scanned wood and marble maps are bundled locally; the source manifest is in `img/materials/`, and exterior provenance is in `img/worlds/`. Astral Station uses a modeled planet and star field. Everdawn Grove, Ocean Observatory and Ember Citadel combine 3D scenery with distant panoramic artwork. Only the selected world is active.

The game owns cards, wagers, controls and accessible labels. The renderer follows inventory and animations without dealing cards or changing bankrolls. It redraws when the scene changes, pauses when hidden, and falls back to a lightweight table if WebGL is unavailable. **2D Table** restores the original overhead view and releases the 3D renderer.

Each world has its own ground and lighting. Astral and Ocean use dry decks with structural window bays; Grove uses clustered moss, roots and fern fronds; Ember uses dark basalt and a few localized lava channels. Lodge combines a restrained hearth, varied exterior firs and irregular tree boughs. The worlds no longer share luminous platform rings. Distant panorama images retain their native resolution and can still look soft on a large display.

The 3D header shows **Menu** and a compact status with the current wager and turn. Tap the status for table details. At a shared table, the six-character **Table** code sits beside Menu; tap it to open Players and send an invitation when hosting. The code stays clear of the cards and felt. To bet, tap **Main** or an available side bet printed on the felt, then tap a chip stack near your seat. You can also drag a chip directly onto a betting area. **Menu → Rules** lists the side bets and payouts. Keyboard players can focus a side bet and press **I** to open its paytable. All six chip denominations stay on the felt during play and dim until betting reopens, including denominations the dealer can make change for.

In the 3D and lightweight views, split hands each have their own Main wager. Occupied side bets stay together in a separate row, with their results visible until the round clears. Empty side-bet circles stay out of the split-hand layout.

A result appears briefly at settlement and clears before betting reopens. **Hand history** keeps the details available. With **Leave the cards out until I tap** enabled in solo play, the cards stay in place after the result disappears. Select **Next hand** or tap the table to continue.

The 3D camera stays active throughout the hand. Drag one finger in an open area to look around, including toward the ceiling or sky and down toward the floor. Drag two fingers down to move closer and over the felt, up to move back, or sideways to shift your viewpoint. From the default view, moving closer gives a steeper view over the felt. Movement stays above the table and within the existing room boundaries. Pinch to zoom. On a computer, drag to look, **Shift-drag** to move, and scroll to zoom. **Menu → Move and look around** opens the camera controls; arrow keys look around, **Shift + arrow keys** move, and **+** or **−** zoom. **Reset** returns to your original seat. **Done** closes the camera controls without resetting your view. When hand signals are enabled, open these camera controls first: regular action buttons temporarily return so moving the camera does not signal a play. The saved hand-signal preference is preserved. Casino Maker keeps its own table-focused preview; **Explore world** opens the full world camera.

Choose a world in **Casino Maker → 3D World** without changing the current hand or bankroll. Table styles remain independently customizable, and saved designs retain their world.

Christmas lights and decorations belong only to **Christmas Lodge** in 3D and **Christmas Table** in 2D. The ready 3D Lodge uses lights mounted on its tree, with no flat light strand across the screen. Original 2D and the lightweight Lodge fallback retain their table decorations. **Casino Maker → Lighting** can turn off the extra decorations. The tree and fireplace remain part of the lodge. Choosing a different 2D preset removes Christmas decorations. The calendar does not add them to other tables or worlds.

After changing the page or runtime assets, run `python scripts/stamp_build.py`. This fingerprints the shared chip artwork, session guard, Journey model/UI/styles, scene dependencies, `table-2d.css`, offline helper and room materials, refreshes the existing HTML build marker, and adds matching content versions to runtime script and stylesheet URLs. The between-hands updater detects changes confined to dependencies, while a newly loaded page requests its matching code and styles even before the offline helper takes control. The three renderer modules in `vendor/` get their versions through the page's import map. The offline helper reads the list of code from the page itself, so `sw.js` has no file list or cache name to change for a release. It saves a code file only when its SHA-256 matches the version in its address: always publish `index.html` together with every code file it names, or players stay on the version they have.

The public website is served from `gh-pages`. A merge to `main` alone does not publish it. A release must update the runtime files on `gh-pages`, confirm the corresponding Pages deployment, and verify the live page's build marker. Include `index.html`, `chip-art.js`, `sw.js`, `session-guard.js`, `journey.js`, `journey-ui.js`, `journey-ui.css`, `casino-room.js`, `table-scene.js`, `table-scene.css`, `table-2d.css`, `vendor/`, and any changed runtime assets. The native resource phase and its CI validation include the same required web modules and styles. The offline browser check fetches the plain and page-versioned modules/styles with the connection disabled; the native check compares every required resource with its source bytes.

## Credits

- Card faces: Vector Playing Cards by Byron Knoll (public domain)
- Card, chip and shuffle sounds: Casino Audio by Kenney (CC0)
- 3D renderer: Three.js r170 (MIT; license in `vendor/three-LICENSE.txt`)
- The environment panoramas use AI-generated artwork created for this game. The world thumbnails show the rendered tables.
- [Scanned floor, wall, wood and marble materials](img/materials/README.md) (CC0). The material notes list the authors, sources and all twelve texture maps.
