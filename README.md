# IPL Auction Arena 2027

A browser-based IPL auction simulator with a Firebase-backed multiplayer room system.

## Latest arena upgrade

- Private-room players choose an exact seat: CSK 1, CSK 2, CSK 3 … SRH 1, SRH 2, SRH 3. A seat can be occupied by only one participant.
- A stadium-inspired 3D-depth auction floor, raised player presentation card, live timer, bid controls, standings and squad/purse panels.
- Fictional arena auctioneer persona **Raja** with seven spoken calls: player introduction, bid accepted, going once, going twice, going thrice, sold and unsold.
- Browser speech synthesis is used for the auctioneer voice. Each participant must enable sound in their own browser; the available voice depends on their device/browser.
- Player portraits are loaded dynamically from Wikipedia page summaries where a thumbnail is available.
- Player cards show official auction-register Test/ODI/T20I caps, IPL appearances and the listed 2026 IPL team where supplied by the register.

## Auction formats

- **Mega Auction:** each of the 30 franchise seats starts with ₹130 crore and 25 squad slots.
- **Mini Auction 2027:** uses the preloaded 2027 franchise remaining purse and available-slot figures. These values should be checked against the official advisory before treating the simulator as an exact reconstruction.

## Player-pool coverage

The current featured pool contains 31 players from the first five capped sets in the official 3 December 2026 auction list. It includes all seven players in the opening BA1 marquee batter set. It is **not** the complete 282-player auction list. The official register is linked below.

Career runs, batting average, strike rate, wickets and economy are not invented; the currently displayed performance fields are the appearance/cap counts provided in the auction register.

## Multiplayer

- Firebase Authentication uses anonymous sign-in.
- Firestore stores private/public waiting rooms, member seats and synchronized auction state.
- The room host starts and controls the auction; bid and timer state is synchronized through Firestore listeners.
- Each player selects a unique franchise seat before joining.

## Run locally

Open `index.html` in a modern browser, or deploy the repository as a static site (for example, Vercel). Firebase configuration is in `firebase-multiplayer.js`. The browser must be online for Firebase rooms and remote player portraits.

## Official references

- [TATA IPL 2027 final auction list PDF (3 December 2026)](https://www.iplt20.com/cms/files/jot2qw8s50z1/1C2rzkzPKzoAooxX6DUxJ2/98f575a1549feb25c4834476e1cfd4cb/TATA_IPL_2027_Auction_List_3rd_December.pdf)
- [Official IPL 2027 auction list announcement](https://www.iplt20.com/news/article/tata-ipl-2027-player-auction-list-announced)
- [Official IPL 2027 team purse and available-slot advisory](https://www.iplt20.com/news/article/1-220-players-feature-on-auction-register-for-tata-ipl-2027-player-auction)
