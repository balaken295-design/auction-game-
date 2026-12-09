# IPL Auction Arena 2027

A multiplayer IPL mini-auction simulator prototype.

## Run locally

Open `index.html` in a modern browser, or deploy the repository as a static site (for example, GitHub Pages or Vercel). Microphone access requires HTTPS or localhost.

## Multiplayer model

- PeerJS provides WebRTC signaling and peer-to-peer data/audio connections.
- The room creator is the authoritative host and must stay online for the room lifetime.
- Share the host's PeerJS room code with participants.
- Each franchise has a maximum of three members (Owner, Coach, Analyst).
- The room currently supports up to 30 seats across the ten franchises.
- Browser microphone permission is required for voice chat.

## Important implementation status

This branch is an initial multiplayer/UI foundation, not a finished production auction:
- The local player array currently contains the first 31 entries from the official IPL 2027 auction PDF, not all 282 shortlisted players.
- The complete 282-player catalogue still needs to be extracted and verified against the official PDF before calling this an exact full-list game.
- Real player photographs are not bundled yet. The UI currently uses initials as a fallback; verified image URLs need to be added to the player records.
- Official 2027 franchise remaining purses and available slots are preloaded from the IPL auction media advisory.
- PeerJS's public cloud signaling service is used for the prototype. A production release should use a managed realtime backend/signaling deployment, room authentication, reconnect handling, and server-authoritative auction validation.

## Official reference

- [TATA IPL 2027 official auction list PDF (3 December 2026)](https://www.iplt20.com/cms/files/jot2qw8s50z1/1C2rzkzPKzoAooxX6DUxJ2/98f575a1549feb25c4834476e1cfd4cb/TATA_IPL_2027_Auction_List_3rd_December.pdf)
- [IPL 2027 auction shortlist announcement](https://www.iplt20.com/news/article/tata-ipl-2027-player-auction-list-announced)
- [IPL 2027 auction register and franchise purse/slot advisory](https://www.iplt20.com/news/article/1-220-players-feature-on-auction-register-for-tata-ipl-2027-player-auction)
