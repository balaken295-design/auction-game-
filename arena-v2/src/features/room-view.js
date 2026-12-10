import { FRANCHISES } from "../config/franchises.js";
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
export function roomMarkup(room, uid) {
  const members = Object.values(room.members || {});
  const seats = Array.from({length:30}, (_, i) => {
    const team = FRANCHISES[Math.floor(i / 3)];
    const member = members.find(person => person.seatIndex === i);
    return `<div class="list-item"><span>${team.code} ${i % 3 + 1}</span><b>${member ? esc(member.name) : "OPEN"}</b></div>`;
  }).join("");
  const mode = room.auctioneerUid ? "Manual auctioneer connected" : room.auctioneerPreference === "manual" ? "Manual auctioneer requested · waiting" : "Computer auctioneer";
  const role = room.auctioneerUid === uid ? "You are the manual auctioneer" : members.some(m => m.uid === uid) ? "You are a franchise participant" : "You are viewing this room";
  const isHost = room.hostUid === uid;
  const inAuction = room.status === "auction";
  return `<section id="roomPanel" class="room-panel">
    <section class="page-title"><div class="eyebrow">Private room · ${inAuction ? "live auction" : "waiting lobby"}</div><h1>ROOM <span style="color:var(--gold)">${esc(room.id)}</span></h1><p class="muted">Share this six-character code with your auction participants.</p></section>
    <section class="cards"><article class="panel"><div class="eyebrow">Auction configuration</div><h2>${esc((room.format || "mega").toUpperCase())} AUCTION</h2><p class="muted">${esc(mode)}</p><p class="hint">${esc(role)}</p>
      ${inAuction ? '<div class="notice">Auction is live. Your bid button is on the auction floor below.</div>' : isHost ? '<button class="btn full" id="startAuction">START AUCTION</button><p class="hint">Starting the auction opens the live bidding floor for every connected franchise seat.</p>' : '<div class="notice">Waiting for the host to start the auction.</div>'}
    </article>
    <article class="panel"><div class="eyebrow">Room members</div><h2>${members.length} / 30 FRANCHISE SEATS</h2><div class="list">${members.map(m => `<div class="list-item"><span>${esc(m.name)}</span><b>${m.uid === room.hostUid ? "HOST" : "FRANCHISE"}</b></div>`).join("") || "No franchise members yet"} </div>${room.auctioneerUid ? `<p class="hint">Auctioneer: ${esc(room.auctioneerName || "Connected")}</p>` : ""}</article></section>
    <section class="section-head"><div><div class="eyebrow">Live seat occupancy</div><h2>Franchise roster</h2></div><span class="tag">30 SEATS</span></section><div class="list">${seats}</div>
    <button class="btn secondary" id="backHome" style="margin-top:20px">BACK TO HOME</button>
  </section>`;
}
