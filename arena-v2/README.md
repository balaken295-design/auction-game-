# IPL Auction Arena — V2 rebuild

This directory is a clean, parallel rebuild. The existing root-level application remains untouched while the new structure is developed and tested.

## Structure

- `index.html` — V2 entry point
- `styles/app.css` — responsive design system
- `src/main.js` — view routing and page composition
- `src/config/franchises.js` — franchise and seat configuration
- `src/data/player-store.js` — isolated player database contract
- `src/services/firebase.js` — Firebase initialization and anonymous sign-in
- `src/services/room-service.js` — transactional room creation, franchise joining, auctioneer joining and realtime room subscription
- `src/features/room-view.js` — reusable private-room lobby view

## Implemented in this foundation

- Responsive V2 home, players and rules views
- Ten franchises and 30 individually identified seats
- Private room creation using the existing Firebase project
- Transactional franchise seat joining with occupied-seat checks
- Separate manual auctioneer join using a separate account
- Live Firestore room/member/seat updates in the V2 lobby
- Explicit manual vs computer auctioneer preference saved on room creation

## Still required before production cutover

- Full auction-floor UI and integration with the existing auction state engine
- Bid controls and server-authoritative purse/squad validation
- Computer auctioneer call/timer/settlement integration
- Human auctioneer microphone broadcast to all franchise seats (WebRTC/SFU)
- Complete source-verified player list and individually verified portraits
- Player statistics import with source/provenance per field
- Automated tests and cross-device acceptance tests

The current root-level application is unchanged. Do not switch production deployment to `arena-v2/` until the remaining integrations and tests are complete.