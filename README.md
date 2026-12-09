# IPL Auction Arena 2027

A browser-based multiplayer IPL auction simulator prototype.

## Current interface

- Franchise-first lobby with a dedicated **Join Franchise** action for each of the ten teams.
- Host creates a room and shares a short room code with participants.
- Two auction formats:
  - **Mega Auction:** resets teams to ₹120 crore and 25 squad slots.
  - **Real Purse Auction:** uses the preloaded franchise remaining purses and available-slot figures.
- Live bidding, team purse/slot tracking, player image lookup and a Wikipedia profile-summary fallback.
- End-of-auction team ranking based on squad size, role coverage, overseas composition and spend profile.

## Run locally

Open `index.html` in a modern browser, or deploy the repository as a static site (for example, Vercel). Microphone access requires HTTPS or localhost.

## Multiplayer model

- PeerJS provides WebRTC signaling and peer-to-peer data/audio connections.
- The room creator is the authoritative host and must stay online for the room lifetime.
- The host shares the generated room code with participants.
- Each franchise has a maximum of three members (Owner, Coach, Analyst).
- Browser microphone permission is required for voice chat.

## Important data and production limitations

- The player pool in `index.html` is still a 31-player sample, not the complete official 282-player auction shortlist.
- Player portraits and profile summaries are looked up dynamically through Wikipedia's public REST summary endpoint. Coverage is not guaranteed for every player.
- Verified career statistics (matches, runs, strike rate, wickets, economy, etc.) are not yet populated. Do not treat profile summaries as a verified statistics feed.
- The Real Purse mode uses the purse and slot values currently preloaded in the team data. Verify these against the official auction advisory before using it as an exact simulation.
- Final rankings are heuristic simulator scores, not official performance predictions. They become more meaningful after the complete player list and verified player statistics are added.
- PeerJS's public cloud signaling service is used for the prototype. The host must stay online. A production release should use a managed realtime backend/signaling deployment, authentication, reconnect handling and server-authoritative auction validation.

## Official reference

- [TATA IPL 2027 official auction list PDF (3 December 2026)](https://www.iplt20.com/cms/files/jot2qw8s50z1/1C2rzkzPKzoAooxX6DUxJ2/98f575a1549feb25c4834476e1cfd4cb/TATA_IPL_2027_Auction_List_3rd_December.pdf)
- [IPL 2027 auction shortlist announcement](https://www.iplt20.com/news/article/tata-ipl-2027-player-auction-list-announced)
- [IPL 2027 auction register and franchise purse/slot advisory](https://www.iplt20.com/news/article/1-220-players-feature-on-auction-register-for-tata-ipl-2027-player-auction)


## Player-card data (official auction register)
The current featured 31-player set now displays official Test, ODI and T20I cap counts and IPL appearances from the BCCI/IPL 2027 auction register dated 3 December 2026. These are appearance/cap counts, not batting or bowling performance totals. A blank source value is represented as zero only for the displayed cap/appearance count. Career runs, batting average, strike rate, wickets and economy are not fabricated and are not yet available in this build.

Official source: https://www.iplt20.com/cms/files/jot2qw8s50z1/1C2rzkzPKzoAooxX6DUxJ2/98f575a1549feb25c4834476e1cfd4cb/TATA_IPL_2027_Auction_List_3rd_December.pdf
