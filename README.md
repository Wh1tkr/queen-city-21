# Queen City 21 

A casino blackjack game that runs in any phone or desktop browser. No install, no account, no real money.

- Shoe-dealt blackjack with house rules (main floor and high limit tables) plus a "home game" table with your own rules
- Lucky Lucky, Buster Blackjack and TriLux opening wagers, with an optional post-deal EZ Bust offer in Settings
- Play with friends: one phone hosts a table and friends join with a six-character code or an invite link
- Training room: dealer-led lessons, a basic strategy drill, a Hi-Lo card counting drill and a strategy chart
- Customizable felt, rail, card backs and table name
- Portrait and landscape layouts

Each player's bankroll, stats and settings are saved in their own browser.

The **Share anonymous hand data** switch in **Menu → Settings** is on by default, and the lobby says so (with a link to the switch) until the player has seen it once. A device switched off stays off. When on, each completed round (table rules, cards, decisions, wagers and results, linked by a random installation ID) goes to the game's own table service. After a connection loss the game retries queued rounds. Turning the switch off clears unsent rounds.

Added to the Home Screen, the web game also opens without a signal for solo play: a small offline helper (`sw.js`) keeps a copy of the page, pictures, sounds and the two bundled typefaces (Cinzel and Inter, SIL Open Font License, in `fonts/`). The page itself always comes from the network when there is one.

Shared tables and hand sharing both run on the game's own table service in [worker/](worker/README.md), a Cloudflare Worker on the owner's account.

## iPhone app

The iPhone app bundles the table for offline solo play and can show your hand in the Dynamic Island with sound turned off. It keeps its own bankroll and history. [Build and install the iPhone app](ios/README.md).

## Credits

- Card faces: Vector Playing Cards by Byron Knoll (public domain)
- Card, chip and shuffle sounds: Casino Audio by Kenney (CC0)
