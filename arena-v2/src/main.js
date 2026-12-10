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
let roomCode = "";
let stopWatchingRoom = null;
let activeUid = null;
let activeUser = null;
let auctionMounted = false;
let selectedSeason = "2027";
let selectedAuctionRoom = "room1";
let selectedRole = "team";
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
const teamTiles = () => FRANCHISES.map(team => `<div class="team-tile"><b>${team.code}</b><small>${escapeHtml(team.name)}</small></div>`).join("");
function renderHome() {
  const franchiseDetails = [
    {code:"CSK",name:"Chennai Super Kings",purse:"28.05",slots:6},
    {code:"DC",name:"Delhi Capitals",purse:"39.50",slots:9},
    {code:"GT",name:"Gujarat Titans",purse:"17.05",slots:5},
    {code:"KKR",name:"Kolkata Knight Riders",purse:"38.65",slots:8},
    {code:"LSG",name:"Lucknow Super Giants",purse:"56.65",slots:7},
    {code:"MI",name:"Mumbai Indians",purse:"32.60",slots:9},
    {code:"PBKS",name:"Punjab Kings",purse:"17.60",slots:6},
    {code:"RR",name:"Rajasthan Royals",purse:"27.05",slots:6},
    {code:"RCB",name:"Royal Challengers Bengaluru",purse:"14.15",slots:5},
    {code:"SRH",name:"Sunrisers Hyderabad",purse:"40.15",slots:7}
  ];
  const selectedCode = selectedSeat.split("-")[0];
  app.innerHTML = `
    <section class="dsec-entry dsec-entry-wide">
      <header class="dsec-heading">
        <div class="dsec-kicker">🏏 IPL-STYLE LIVE PLAYER AUCTION 🏆</div>
        <div class="dsec-emblem">DSEC <span>AUCTION</span></div>
        <p>Select your season &amp; role to enter the auction room ⚡</p>
      </header>
      <section class="dsec-entry-card">
        <div class="dsec-entry-selects">
          <div class="dsec-field">
            <label for="auctionRoomSelect">SELECT AUCTION ROOM / SET</label>
            <select id="auctionRoomSelect"><option value="room1">Room 1 (Main)</option><option value="room2">Room 2 (Fresh)</option></select>
          </div>
          <div class="dsec-field">
            <label for="auctionSeasonSelect">SELECT AUCTION SEASON / YEAR</label>
            <select id="auctionSeasonSelect">
              ${Array.from({length:20},(_,i)=>2027-i).map(year=>`<option value="${year}">IPL ${year}${year===2027?" (Active)":""}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="dsec-role-label">SELECT YOUR ROLE</div>
        <div class="dsec-role-grid">
          <button type="button" class="dsec-role ${selectedRole==="auctioneer"?"selected":""}" data-role="auctioneer"><span>🔨</span><b>Auctioneer</b></button>
          <button type="button" class="dsec-role ${selectedRole==="team"?"selected":""}" data-role="team"><span>🏏</span><b>Team Rep</b></button>
          <button type="button" class="dsec-role ${selectedRole==="spectator"?"selected":""}" data-role="spectator"><span>🎟️</span><b>Spectator</b></button>
        </div>
        <section id="franchisePicker" class="dsec-franchise-section ${selectedRole==="team"?"":"hidden"}">
          <div class="dsec-section-heading"><div><div class="dsec-role-label">SELECT FRANCHISE TEAM</div><p>Choose the team you will represent in the auction.</p></div><span class="dsec-selected-team" id="selectedTeamLabel">${selectedCode}</span></div>
          <div class="dsec-franchise-grid">
            ${franchiseDetails.map(team=>`<button type="button" class="dsec-franchise-card ${selectedCode===team.code?"selected":""}" data-franchise="${team.code}" aria-pressed="${selectedCode===team.code}">
              <span class="dsec-crest" aria-hidden="true"><svg viewBox="0 0 48 48" role="img"><path d="M24 3 42 10v13c0 11-7 18-18 22C13 41 6 34 6 23V10L24 3Z" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="1.8"/><text x="24" y="28" text-anchor="middle" font-size="${team.code.length>3?10:13}" font-weight="900" fill="currentColor">${team.code}</text></svg></span>
              <span class="dsec-team-name">${team.name}</span><span class="dsec-team-meta">Purse: <b>₹ ${team.purse} Cr</b></span><span class="dsec-team-meta">Slots: <b>${team.slots}</b></span>
            </button>`).join("")}
          </div>
          <div class="dsec-field dsec-pin-field"><label for="teamAccessPin">TEAM ACCESS PIN</label><input id="teamAccessPin" type="password" inputmode="numeric" autocomplete="off" placeholder="Enter your team access PIN"></div>
        </section>
        <section id="auctioneerPinSection" class="dsec-field ${selectedRole==="auctioneer"?"":"hidden"}"><label for="adminPin">ADMIN PIN</label><input id="adminPin" type="password" inputmode="numeric" placeholder="Enter admin PIN (if authorised)" autocomplete="off"></section>
        <button class="dsec-enter" id="enterAuctionRoom">🏏 ENTER AUCTION ROOM <span>→</span></button>
        <p class="dsec-footnote">DSEC AUCTION · IPL SEASON <span id="activeSeasonLabel">${selectedSeason}</span></p>
      </section>
    </section>`;
  document.querySelector("#auctionRoomSelect").value = selectedAuctionRoom;
  document.querySelector("#auctionSeasonSelect").value = selectedSeason;
  document.querySelector("#auctionRoomSelect").addEventListener("change",e=>selectedAuctionRoom=e.target.value);
  document.querySelector("#auctionSeasonSelect").addEventListener("change",e=>{selectedSeason=e.target.value;document.querySelector("#activeSeasonLabel").textContent=selectedSeason;});
  document.querySelectorAll("[data-role]").forEach(button=>button.addEventListener("click",()=>{
    selectedRole=button.dataset.role;
    document.querySelectorAll("[data-role]").forEach(item=>item.classList.toggle("selected",item.dataset.role===selectedRole));
    document.querySelector("#franchisePicker").classList.toggle("hidden",selectedRole!=="team");
    document.querySelector("#auctioneerPinSection").classList.toggle("hidden",selectedRole!=="auctioneer");
  }));
  document.querySelectorAll("[data-franchise]").forEach(button=>button.addEventListener("click",()=>{
    selectedSeat=button.dataset.franchise+"-1";
    document.querySelectorAll("[data-franchise]").forEach(item=>{
      const active=item.dataset.franchise===button.dataset.franchise;
      item.classList.toggle("selected",active);
      item.setAttribute("aria-pressed",String(active));
    });
    document.querySelector("#selectedTeamLabel").textContent=button.dataset.franchise;
  }));
  document.querySelector("#enterAuctionRoom").addEventListener("click",()=>{
    if(selectedRole==="spectator"){
      showNotice("Spectator entry is not connected yet. The spectator lobby and read-only live auction view still need to be implemented.");
      return;
    }
    if(selectedRole==="auctioneer"){
      auctioneerMode="manual";
      renderRoomAccess();
      const auctioneer=document.querySelector("#auctioneer");
      if(auctioneer) auctioneer.value="manual";
      const name=document.querySelector("#createName");
      if(name) name.placeholder="Auctioneer display name";
      showNotice("Auctioneer selected. Join an existing room using JOIN AS AUCTIONEER, or create a room and invite the teams.");
      return;
    }
    if(!selectedSeat || !FRANCHISES.some(team=>team.code===selectedSeat.split("-")[0])){
      showNotice("Select your franchise team before entering.");
      return;
    }
    renderRoomAccess();
    showNotice("Selected franchise: "+selectedSeat.split("-")[0]+". Choose a room code to join, or create a private auction room.");
  });
}
function renderRoomAccess() {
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
        <button class="btn full" id="createRoom">CREATE PRIVATE ROOM</button><p class="hint">Firebase room creation and live auction bidding are connected in this build.</p>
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
    <div class="notice">Live room creation and synchronized bidding are connected. This build currently uses the existing 31-player sample; the audited 700–800 player database, human microphone broadcast and full device testing remain outstanding.</div>`;
  document.querySelector("#backToDsecEntry")?.addEventListener("click", renderHome);\n  document.querySelector("#auctioneer").value = auctioneerMode;
  document.querySelector("#createSeat").value = selectedSeat;
  document.querySelector("#createSeat").addEventListener("change", e => selectedSeat = e.target.value);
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
      openRoom(result.roomId, result.user);
    } catch (error) { showNotice(error.message || "Could not join room."); }
    finally { button.disabled = false; }
  });
  document.querySelector("#joinAuctioneer").addEventListener("click", async () => {
    const button = document.querySelector("#joinAuctioneer"); button.disabled = true;
    try {
      const result = await joinAuctioneerRoom({ roomId: document.querySelector("#joinCode").value, displayName: document.querySelector("#joinName").value });
      openRoom(result.roomId, result.user);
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