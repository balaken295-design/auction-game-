# IPL Auction Arena — V2 rebuild

This directory is a clean, parallel rebuild. The existing root-level application remains untouched while the new structure is developed and tested.

## Structure

- `index.html` — V2 entry point
- `styles/app.css` — responsive design system
- `src/main.js` — view routing and page composition
- `src/config/franchises.js` — franchise and seat configuration
- `src/data/player-store.js` — isolated player database contract

## Current stage

The first commit establishes the V2 interface, responsive navigation, franchise seat model, separate manual/computer auctioneer choices, player centre and rules pages.

## Not yet connected

- Firebase authentication and private-room persistence
- Realtime room membership and auction state
- Server-authoritative bid validation and synchronized timers
- WebRTC/SFU human auctioneer microphone broadcast
- Complete source-verified player list and individually verified portraits
- Automated tests and cross-device acceptance tests

Do not route the production deployment to this folder until these integrations are complete and verified. The root-level application remains the current production candidate during the rebuild.