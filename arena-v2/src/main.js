import { FRANCHISES, ALL_SEATS } from "./config/franchises.js";
import { searchPlayers, getPlayerPoolStatus } from "./data/player-store.js";
import { createPrivateRoom, joinFranchiseRoom, joinAuctioneerRoom, watchRoom } from "./services/room-service.js";
import { roomMarkup } from "./features/room-view.js";
import { AUCTION_DATA } from "./data/auction-data.js";
import { auth } from "./services/firebase.js";
import { startMultiplayerAuction, mountMultiplayerAuction, unmountMultiplayerAuction } from "../../multiplayer-auction.js";
window.AUCTION_DATA = AUCTION_DATA;

const app = document.querySelector("#app");
let currentView = "home";
let selectedSeat = ALL_SEATS[0]?.id ?? "";
let auctioneerMode = "computer";
let roomCode = "";\nlet stopWatchingRoom = null;\nlet activeUid = null;
let activeUser = null;
let auctionMounted = false;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
const teamTiles = () => FRANCHISES.map(team => `<div class="team-tile"><b>${team.code}</b><small>${escapeHtml(team.name)}</small></div>`).join("");
function renderHome() {
  app.innerHTML = `
    <section class="hero">
      <div><div class="eyebrow">The auction floor is yours</div><h1>BUILD YOUR<br><span>CHAMPIONS.</span></h1><p>A fresh, mobile-ready auction experience with dedicated franchise seats, a separate auctioneer role and a player database built for accuracy.</p></div>
      <div class="hero-art" aria-hidden="true"><div class="trophy">🏆</div></div>
    </section>
    <section class="cards">
      <article class="panel"><div class="panel-top"><span class="panel-icon">＋</span><span class="tag">HOST A ROOM</span></div><h2>Create private auction</h2><p class="muted">Set the auction format, choose the auctioneer and invite franchise members with a room code.</p>
        <div class="field"><label for="createName">Your display name</label><input id="createName" maxlength="20" placeholder="Enter your name"></div>
        <div class="field"><label for="createSeat">Your host franchise seat</label><select id="createSeat">${ALL_SEATS.map(s => `<option value="${s.id}">${s.franchise} ${s.id.split("-")[1]} · ${s.role}</option>`).join("")}</select></div>
        <div class="form-row"><div class="field"><label for="format">Auction format</label><select id="format"><option value="mega">Mega auction</option><option value="mini">Mini auction</option></select></div><div class="field"><label for="auctioneer">Auctioneer</label><select id="auctioneer"><option value="computer">Computer auctioneer</option><option value="manual">Manual auctioneer</option></select></div></div>
        <button class="btn full" id="createRoom">CREATE PRIVATE ROOM</button><p class="hint">Room creation will connect to the existing Firebase service in the next integration stage.</p>
      </article>
      <article class="panel"><div class="panel-top"><span class="panel-icon">↗</span><span class="tag">JOIN A ROOM</span></div><h2>Enter the arena</h2><p class="muted">Join as a franchise bidder or enter separately as the manual auctioneer. The auctioneer never occupies a franchise seat.</p>
        <div class="field"><label for="joinCode">Private room code</label><input id="joinCode" maxlength="8" placeholder="e.g. A7K92Q"></div>
        <div class="field"><label for="joinName">Your display name</label><input id="joinName" maxlength="20" placeholder="Enter your name"></div>
        <div class="field"><label for="seat">Franchise seat</label><select id="seat">${ALL_SEATS.map(s => `<option value="${s.id}">${s.franchise} ${s.id.split("-")[1]} · ${s.role}</option>`).join("")}</select></div>
        <div class="form-row"><button class="btn" id="joinFranchise">JOIN AS FRANCHISE</button><button class="btn secondary" id="joinAuctioneer">JOIN AS AUCTIONEER</button></div>
        <p class="hint">Auctioneer entry is a separate role and does not take a CSK–SRH bidding seat.</p>
      </article>
    </section>
    <section class="section-head"><div><div class="eyebrow">Ten franchises · thirty seats</div><h2>Choose your side</h2></div><span class="tag">3 SEATS PER TEAM</span></section>
    <div class="team-grid">${teamTiles()}</div>
    <div class="notice">This is the new interface foundation. Live room creation, synchronized bidding, human microphone streaming and the audited full player/portrait database must be integrated and tested before this version replaces the current live app.</div>`;
  document.querySelector("#auctioneer").value = auctioneerMode;\n  document.querySelector("#createSeat").value = selectedSeat;\n  document.querySelector("#createSeat").addEventListener("change", e => selectedSeat = e.target.value);
  document.querySelector("#seat").value = selectedSeat;
  document.querySelector("#auctioneer").addEventListener("change", e => auctioneerMode = e.target.value);
  document.querySelector("#seat").addEventListener("change", e => selectedSeat = e.target.value);
  document.querySelector("#createRoom").addEventListener("click", async () => {
    const button = document.querySelector("#createRoom"); button.disabled = true;
    try {
      const result = await createPrivateRoom({ displayName: document.querySelector("#createName").value, format: document.querySelector("#format").value, auctioneerPreference: auctioneerMode, seat: document.querySelector("#createSeat").value });
      openRoom(result.roomId, result.user);
    } catch (error) { showNotice(error.message || "Could not create room."); }
    finally { button.disabled = false; }
  });
  document.querySelector("#joinFranchise").addEventListener("click", async () => {
    const button = document.querySelector("#joinFranchise"); button.disabled = true;
    try {
      const result = await joinFranchiseRoom({ roomId: document.querySelector("#joinCode").value, displayName: document.querySelector("#joinName").value, seat: selectedSeat });
      openRoom(result.roomId, result.user.uid);
    } catch (error) { showNotice(error.message || "Could not join room."); }
    finally { button.disabled = false; }
  });
  document.querySelector("#joinAuctioneer").addEventListener("click", async () => {
    const button = document.querySelector("#joinAuctioneer"); button.disabled = true;
    try {
      const result = await joinAuctioneerRoom({ roomId: document.querySelector("#joinCode").value, displayName: document.querySelector("#joinName").value });
      openRoom(result.roomId, result.user.uid);
    } catch (error) { showNotice(error.message || "Could not join as auctioneer."); }
    finally { button.disabled = false; }
  });
}
function showNotice(message) {
  let node = document.querySelector("#actionNotice");
  if (!node) { node = document.createElement("div"); node.id = "actionNotice"; node.className = "notice"; app.append(node); }
  node.textContent = message;
}
function openRoom(code, user) {
  roomCode = code;
  activeUser = user;
  activeUid = user.uid;
  auctionMounted = false;
  currentView = "room";
  document.querySelectorAll("[data-view]").forEach(button => button.classList.remove("active"));
  stopWatchingRoom?.();
  app.innerHTML = '<div class="empty-state">Connecting to private room…</div>';
  stopWatchingRoom = watchRoom(roomCode, room => {
    if (room.status === "auction") {
      if (!auctionMounted) {
        app.innerHTML = roomMarkup(room, activeUid);
        document.querySelector("#backHome")?.addEventListener("click", leaveActiveRoom);
        mountMultiplayerAuction(roomCode, activeUser || auth.currentUser);
        auctionMounted = true;
      }
      return;
    }
    app.innerHTML = roomMarkup(room, activeUid);
    document.querySelector("#backHome")?.addEventListener("click", leaveActiveRoom);
    const start = document.querySelector("#startAuction");
    if (start) start.addEventListener("click", async () => {
      start.disabled = true;
      try { await startMultiplayerAuction(roomCode, activeUser || auth.currentUser, room.format || "mega"); }
      catch (error) { showNotice(error.message || "Could not start auction."); start.disabled = false; }
    });
  }, error => { app.innerHTML = '<div class="notice">' + escapeHtml(error.message) + '</div>'; });
}
function leaveActiveRoom() {
  stopWatchingRoom?.(); stopWatchingRoom = null;
  unmountMultiplayerAuction(); auctionMounted = false; activeUser = null; activeUid = null;
  currentView = "home"; render();
}
function renderPlayers() {
  const status = getPlayerPoolStatus();
  app.innerHTML = `<section class="page-title"><div class="eyebrow">Player centre</div><h1>PLAYER DATABASE</h1><p class="muted">Searchable, source-audited player records will live separately from the auction interface.</p></section>
  <section class="panel"><div class="panel-top"><h2>Player register</h2><span class="tag">${status.total} RECORDS LOADED</span></div><div class="field"><label for="playerSearch">Search players</label><input id="playerSearch" placeholder="Search name, country or role"></div><div id="playerResults" class="empty-state">No verified player records have been imported into this new database yet. The old 31-player sample is not being presented as a complete register.</div><p class="hint">Verified records: ${status.verified}. Portraits will be linked only when the image is confirmed to match the player.</p></section>`;
  const input = document.querySelector("#playerSearch");
  input.addEventListener("input", () => {
    const results = searchPlayers(input.value);
    document.querySelector("#playerResults").innerHTML = results.length ? `<div class="list">${results.map(p => `<div class="list-item"><b>${escapeHtml(p.name)}</b><span>${escapeHtml(p.role || "Role pending")}</span></div>`).join("")}</div>` : "No matching verified players in this build.";
  });
}
function renderRules() {
  app.innerHTML = `<section class="page-title"><div class="eyebrow">How the arena works</div><h1>AUCTION RULES</h1><p class="muted">The core rules are separated from the live auction screen so they can be configured and tested independently.</p></section>
  <section class="cards">
    <article class="panel"><h2>Franchise seats</h2><p class="muted">Ten franchises, three seats each. Every seat is unique. Only a participant assigned to a franchise seat can place bids for that team.</p></article>
    <article class="panel"><h2>Manual auctioneer</h2><p class="muted">A separate account joins as auctioneer. The auctioneer controls the calling process and SOLD / UNSOLD actions, without occupying a franchise seat.</p></article>
    <article class="panel"><h2>Computer auctioneer</h2><p class="muted">The computer mode handles the player call, bid countdown and settlement automatically when the connected auction engine is active.</p></article>
    <article class="panel"><h2>Fair bidding</h2><p class="muted">Bids must be validated against the current lot, team purse, squad capacity and the active auction state on the server.</p></article>
  </section>
  <div class="notice">These are the target rules for the rebuild. Server-side enforcement and multi-device tests are still required before production use.</div>`;
}
function render() {
  document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === currentView));
  if (currentView === "players") renderPlayers();
  else if (currentView === "rules") renderRules();
  else renderHome();
}
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => { currentView = button.dataset.view; render(); }));
render();