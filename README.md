# DSEC Auction

IPL-style live player auction website.

## Deploy
Use Render Blueprint and select this repository. Render generates secure ADMIN_PIN and TEAM_PIN values. Set your own values in the Render Environment page if preferred.

## Local
Node.js 20+, run `npm install` then `npm start`; open http://localhost:10000.

Auctioneer controls the player queue and sold/unsold state. Team representatives can bid for a franchise. Spectators are read-only. Demo state is stored in data.json; use a managed database and individual authentication for production.
