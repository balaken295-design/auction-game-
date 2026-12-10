import { getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore, doc, getDoc, runTransaction, onSnapshot, updateDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

let db=null;
function ensureDb(){if(!db)db=getFirestore(getApp());return db;}
const $=id=>document.getElementById(id);
let stop=null, clock=null, roomId=null, currentUser=null, latestRoom=null, latestState=null, busy=false, serverOffsetMs=0;
let voiceEnabled=false,lastVoicePlayer='',lastVoiceLog='',lastCountdownMark=0,photoPlayerName='',selectedArenaVoiceURI='',autoCloseKey='',autoCloseBusy=false;
const playerPhotoCache=new Map();
function refreshArenaVoices(){
 const select=$('multiVoiceSelect');if(!select||!('speechSynthesis' in window))return;
 const voices=window.speechSynthesis.getVoices();
 const previous=selectedArenaVoiceURI||select.value;
 select.innerHTML='';
 voices.filter(v=>/^en(-|_)/i.test(v.lang)).forEach(v=>{const option=document.createElement('option');option.value=v.voiceURI;option.textContent=v.name+' ('+v.lang+')';select.append(option)});
 if(!select.options.length)voices.forEach(v=>{const option=document.createElement('option');option.value=v.voiceURI;option.textContent=v.name+' ('+v.lang+')';select.append(option)});
 const preferred=voices.find(v=>v.voiceURI===previous)||voices.find(v=>/^en-IN/i.test(v.lang))||voices.find(v=>/^en-GB/i.test(v.lang))||voices.find(v=>/^en-US/i.test(v.lang));
 if(preferred){select.value=preferred.voiceURI;selectedArenaVoiceURI=preferred.voiceURI;}
}
function speakArena(line){
 if(!voiceEnabled||!('speechSynthesis' in window))return;
 const utterance=new SpeechSynthesisUtterance(line);
 utterance.rate=.94;utterance.pitch=1;utterance.volume=1;
 const voices=window.speechSynthesis.getVoices();
 const voice=voices.find(v=>v.voiceURI===selectedArenaVoiceURI)||voices.find(v=>/^en-IN/i.test(v.lang))||voices.find(v=>/^en-GB/i.test(v.lang))||voices.find(v=>/^en-US/i.test(v.lang));
 if(voice){utterance.voice=voice;utterance.lang=voice.lang;}else utterance.lang='en-IN';
 window.speechSynthesis.speak(utterance);
}
function toggleArenaVoice(){
 if(!('speechSynthesis' in window)){const b=$('multiVoiceButton');if(b)b.textContent='VOICE NOT SUPPORTED';return;}
 voiceEnabled=!voiceEnabled;
 if(!voiceEnabled)window.speechSynthesis.cancel();
 const b=$('multiVoiceButton');if(b){b.textContent=voiceEnabled?'🔊 AUCTION VOICE ON':'🔇 AUCTION VOICE OFF';b.classList.toggle('active',voiceEnabled)}
 if(voiceEnabled){refreshArenaVoices();speakArena('Welcome to the arena. I am your auctioneer. Let the bidding begin!');}
}
function processAuctionVoice(state){
 if(!state||latestRoom?.auctioneerUid)return;
 const logs=state.log||[];
 const previousIndex=lastVoiceLog?logs.lastIndexOf(lastVoiceLog):-1;
 const freshLines=previousIndex>=0?logs.slice(previousIndex+1):logs.slice(-1);
 for(const line of freshLines){
  if(!line)continue;
  if(/ bids ₹/i.test(line))speakArena('New bidder! '+line.replace(/ bids ₹/i,' bids ').replace(/₹/g,'').replace(/Cr\./g,'crore.')+' Any advance?');
  else if(line.startsWith('SOLD:'))speakArena('SOLD! '+line.replace(/^SOLD:\s*/,'').replace(/₹/g,'').replace(/Cr\./g,'crore.'));
  else if(line.startsWith('UNSOLD:'))speakArena('UNSOLD! '+line.replace(/^UNSOLD:\s*/,''));
  else if(/Going once/i.test(line))speakArena('Going once!');
  else if(/Going twice/i.test(line))speakArena('Going twice!');
  else if(/Going thrice/i.test(line))speakArena('Going thrice!');
  lastVoiceLog=line;
 }
 const player=state.currentPlayer;
 if(player?.name&&player.name!==lastVoicePlayer){
  lastVoicePlayer=player.name;lastCountdownMark=0;
  speakArena('Next lot. Presenting '+player.name+'. '+player.country+'. '+player.role+'. Base price '+money(player.base)+' crore. Do I hear an opening bid?');
 }
}
function loadPlayerPhoto(player){
 if(!player)return;
 const avatar=$('multiAvatar');if(!avatar)return;
 if(photoPlayerName===player.name&&avatar.querySelector('img'))return;
 photoPlayerName=player.name;
 const initials=player.name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();
 avatar.textContent=initials;
 (window.resolveAuctionPlayerPhoto?window.resolveAuctionPlayerPhoto(player):Promise.resolve(player.image||''))
  .then(url=>applyPlayerPhoto(player.name,url)).catch(()=>{});
}
function applyPlayerPhoto(name,url){
 if(!url||latestState?.currentPlayer?.name!==name)return;
 const avatar=$('multiAvatar');if(!avatar)return;
 const img=new Image();img.onload=()=>{if(latestState?.currentPlayer?.name===name){img.alt=name;avatar.replaceChildren(img)}};
 img.src=url;
}
const FRANCHISE_ORDER=["CSK","DC","GT","KKR","LSG","MI","PBKS","RCB","RR","SRH"];
const FRANCHISES=(window.AUCTION_DATA?.TEAMS||[]).slice().sort((a,b)=>FRANCHISE_ORDER.indexOf(a.id)-FRANCHISE_ORDER.indexOf(b.id));
const teamForSeat=i=>({franchise:FRANCHISES[Math.floor(i/3)]?.id||"TEAM",slot:i%3+1});
const money=n=>Number(n||0).toFixed(2);
const escapeHtml=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const increment=p=>Math.round((p+(p<1?.05:p<2?.1:p<5?.2:.25))*100)/100;
const serverNowMs=()=>Date.now()+serverOffsetMs;
const deadlineMs=s=>{const start=s?.timerStartedAt?.toMillis?s.timerStartedAt.toMillis():Number(s?.timerStartedAt||0);return start+Number(s?.durationMs||Number(s?.timerSeconds||10)*1000)};
const shuffle=a=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x};
const teamLabel=i=>{const x=teamForSeat(i);return x.franchise+" "+x.slot};
const paddleColor=franchise=>({CSK:"#f5c542",DC:"#4b9cf5",GT:"#7d8798",KKR:"#c5a3ff",LSG:"#54c9c2",MI:"#3b82f6",PBKS:"#ed5555",RCB:"#e34d4d",RR:"#ed8ac5",SRH:"#f28b38"}[franchise]||"#d6b46a");
const memberFor=(state,uid)=>Object.values(state.members||{}).find(m=>m.uid===uid);
function initialTeams(format){
 const result=[];
 FRANCHISES.forEach(t=>{for(let n=1;n<=3;n++)result.push({
  id:t.id+" "+n,franchise:t.id,slot:n,purse:format==="mega"?130:Number(t.purse||0),
  maxSlots:format==="mega"?25:Number(t.slots||25),maxOverseas:format==="mega"?8:Number(t.overseas||8),
  squad:[],spent:0,overseas:0
 })});
 return result;
}
function playersFor(format){
 const data=window.AUCTION_DATA;
 if(!data?.PLAYERS?.length)throw new Error("Player list is not available. Reload the website and try again.");
 const source=data.PLAYERS.map(p=>({...p}));
 if(format==="mega"&&data.DHONI)source.push({...data.DHONI});
 return shuffle(source);
}
function makeInitialState(format){
 const players=playersFor(format),teams=initialTeams(format);
 return {
  version:1,format,phase:"bidding",players,currentIndex:0,currentPlayer:players[0],
  currentPrice:Number(players[0]?.base||0),highBidderUid:null,highBidderTeam:null,
  timerSeconds:10,timerStartedAt:null,durationMs:10000,serverNow:null,passedUids:[],teams,log:["Auction started. "+players.length+" players are in the auction pool."],
  updatedAt:Date.now()
 };
}
function ensurePanel(){
 let panel=$("multiAuctionPanel");
 if(panel)return panel;
 panel=document.createElement("section");panel.id="multiAuctionPanel";panel.className="panel";panel.style.marginTop="18px";
 panel.innerHTML=`
 <div class="room-head"><div><div class="eyebrow">LIVE MULTIPLAYER AUCTION</div><h2 style="margin:5px 0">THE AUCTION ARENA</h2><div class="muted" id="multiMySeat"></div></div><div class="pill" id="multiPhase">WAITING</div></div>
 <section class="multi-live-board">
  <div class="multi-board-heading"><div><div class="eyebrow">THE LIVE AUCTION FLOOR</div><h2>PLAYER WALKOUT BOARD</h2><p>Every lot gets its own spotlight. Player portrait, profile, bid and timer stay together on one screen.</p></div><div class="multi-lot-chip" id="multiLot">LOT 01</div></div>
  <div class="multi-arena-layout">
   <section class="multi-arena-stage">
    <div class="multi-stage-top"><span class="live">LIVE · PLAYER ENTRANCE</span><span class="auctioneer-tag">🎙 THE AUCTIONEER</span></div>
    <p class="auctioneer-calls">PLAYER INTRO · BID ACCEPTED · GOING ONCE · GOING TWICE · GOING THRICE · SOLD · UNSOLD</p>
    <div class="multi-player-walkout">
     <div class="multi-player-poster"><div class="multi-poster-ribbon">NOW ON THE BLOCK</div><div class="multi-player-photo" id="multiAvatar">IPL</div><div class="multi-poster-footer">IPL 2027 · PLAYER LOT</div></div>
     <div class="multi-player-info"><div class="eyebrow">CURRENT PLAYER</div><h2 id="multiPlayerName">Waiting for host</h2><p class="muted" id="multiPlayerMeta">The host will start the auction.</p><div class="player-stats" id="multiPlayerStats"></div><p class="muted" id="multiLastTeam">LAST IPL TEAM · —</p><div class="multi-price-panel"><small>CURRENT BID</small><div class="price" id="multiPrice">₹ —</div><p class="muted" id="multiBidLeader">No active bid</p><p class="multi-next-bid" id="multiNextBid">NEXT BID · —</p></div></div>
    </div>
    <div class="multi-action-strip"><div class="multi-countdown-box"><small>BIDDING STATUS</small><div class="timer-readout" id="multiCountdown">OPEN</div></div><div class="bidbar"><button id="multiVoiceButton" class="ghost">🔇 AUCTION VOICE OFF</button><select id="multiVoiceSelect" aria-label="Auctioneer voice" title="Choose auctioneer voice" style="max-width:190px;min-width:120px"></select><button id="multiBidButton" disabled>PLACE BID</button><button id="multiPassButton" class="ghost" disabled>PASS</button></div></div>
    <p class="muted" id="multiFeedback" aria-live="polite"></p>
   </section>
   <aside class="multi-control-column">
    <section class="panel multi-my-franchise"><div class="eyebrow">YOUR FRANCHISE SEAT</div><h2 id="multiTeamName">—</h2><div class="mini-stat"><div class="stat"><small>Remaining purse</small><b id="multiPurse">₹0 Cr</b></div><div class="stat"><small>Squad</small><b id="multiSlots">0 / 25</b></div></div></section>
    <section class="panel multi-host-controls"><div class="eyebrow">AUCTIONEER CONTROL DESK</div><h2 id="multiAuctioneerTitle">Auctioneer controls</h2><div class="bidbar"><span class="pill" id="multiAuctionMode">COMPUTER AUCTIONEER · AUTO CLOSE</span><button class="ghost small" id="multiSold">SOLD</button><button class="danger small" id="multiUnsold">UNSOLD</button><button class="ghost small" id="multiPause">PAUSE</button><button class="ghost small" id="multiResume">RESUME</button><button class="danger small" id="multiEnd">END AUCTION</button></div><p class="muted" id="multiHostNote">The auctioneer decides when each lot closes.</p></section>
   </aside>
  </div>
  <section class="multi-team-board"><div class="multi-board-heading"><div><div class="eyebrow">30 FRANCHISE SEATS · LIVE STATUS</div><h2>THE FRANCHISE WALL</h2><p>All ten franchises, with three independently bidding seats each.</p></div><div class="multi-board-legend"><span><i class="seat-dot live-dot"></i> Active bidder</span><span><i class="seat-dot"></i> Waiting</span></div><div id="multiAiPaddle" class="multi-ai-paddle" hidden><span class="multi-ai-paddle-disc">AI</span><b>AI BIDDER · PADDLE RAISED</b></div></div><div id="multiStandings" class="multi-franchise-grid"></div></section>
  <div class="multi-history-grid"><section class="panel"><div class="eyebrow">SOLD PLAYERS / BID HISTORY</div><div id="multiLog" class="log"></div></section><section class="panel"><div class="eyebrow">ROOM PARTICIPANTS</div><div id="multiParticipants" class="members"></div></section></div>
 </section>`;
 $("roomPanel")?.append(panel);
 $("roomStartButton")?.addEventListener("click",()=>{});
 $("multiVoiceButton").onclick=toggleArenaVoice;
 $("multiVoiceSelect").onchange=e=>{selectedArenaVoiceURI=e.target.value;if(voiceEnabled)speakArena("Auctioneer voice changed.")};
 refreshArenaVoices();if("speechSynthesis" in window)window.speechSynthesis.addEventListener("voiceschanged",refreshArenaVoices);
 $("multiBidButton").onclick=placeBid;
 $("multiPassButton").onclick=passOnPlayer;
 $("multiPause").onclick=pauseAuction;
 $("multiResume").onclick=resumeAuction;
 $("multiSold").onclick=()=>settleLot("sold");
 $("multiUnsold").onclick=()=>settleLot("unsold");
 $("multiEnd").onclick=endAuction;
 return panel;
}
function isHost(){return latestRoom?.hostUid===currentUser?.uid}
function isAuctioneer(){return latestRoom?.auctioneerUid===currentUser?.uid}
function canControlAuction(){return isAuctioneer()||(!latestRoom?.auctioneerUid&&isHost())}
function myMember(){return latestRoom?.members?.[currentUser?.uid]||null}
function myTeam(state){const m=myMember();return m?state.teams?.[m.seatIndex]:null}
function canAfford(team,p,price){
 if(!team||!p)return false;
 const isIndian=["IND","IN","INDIA"].includes(String(p.country||"").trim().toUpperCase());
 return Number(team.purse||0)>=Number(price||0)&&(team.squad||[]).length<Number(team.maxSlots||25)&&(isIndian||Number(team.overseas||0)<Number(team.maxOverseas||8));
}
function render(){
 const panel=ensurePanel();panel.classList.remove("hidden");
 const m=myMember(),state=latestState;
 $("multiMySeat").textContent=m?"Your seat: "+teamLabel(m.seatIndex)+" · "+(m.name||"Player"):"You are not listed in this room.";
 const controller=canControlAuction();
 $("multiHostNote").textContent=isAuctioneer()?"You are the human auctioneer. Use SOLD or UNSOLD to close each lot.":latestRoom?.auctioneerUid?"Human auctioneer: "+(latestRoom.auctioneerName||"joined")+".":"Automatic voice auctioneer is active; the room host controls SOLD/UNSOLD.";
 $("multiAuctioneerTitle").textContent=isAuctioneer()?"Human auctioneer desk":latestRoom?.auctioneerUid?"Auctioneer desk · read only":"Computer auctioneer · automatic";
 $("multiAuctionMode").textContent=latestRoom?.auctioneerUid?"HUMAN AUCTIONEER · MANUAL CLOSE":"COMPUTER AUCTIONEER · AUTO CLOSE";
 ["multiSold","multiUnsold"].forEach(id=>{const el=$(id);if(el)el.disabled=!controller||!state||state.phase!=="bidding"});
 $("multiPause").disabled=!controller||!state||state.phase!=="bidding";
 $("multiResume").disabled=!controller||!state||state.phase!=="paused";
 $("multiEnd").disabled=!controller||!state||state.phase==="completed";
 if(!state){
  $("multiPhase").textContent="LOBBY";
  $("multiPlayerName").textContent="Waiting for host";
  $("multiPlayerMeta").textContent="The host can start once everyone has joined.";
  $("multiPlayerStats").innerHTML="";$("multiLastTeam").textContent="LAST IPL TEAM · —";
  $("multiBidButton").disabled=true;$("multiPassButton").disabled=true;
  const lobbyMembers=latestRoom?.members||{};
  $("multiStandings").innerHTML=Array.from({length:10},(_,f)=>{const franchise=FRANCHISES[f]?.id||"TEAM";return '<section class="multi-franchise-group"><header><b>'+escapeHtml(franchise)+'</b><small>3 SEATS</small></header><div class="multi-franchise-seats">'+[0,1,2].map(slot=>{const index=f*3+slot,member=Object.values(lobbyMembers).find(x=>x.seatIndex===index);return '<article class="multi-seat-card '+(member?'occupied':'open')+'"><div class="multi-seat-top"><b>'+escapeHtml(franchise)+' '+(slot+1)+'</b><span>'+(member?'● JOINED':'○ OPEN')+'</span></div><div class="multi-paddle-stage"><div class="multi-paddle" style="--paddle-color:'+paddleColor(franchise)+'" aria-label="'+escapeHtml(franchise)+' '+(slot+1)+' paddle down"><span>'+escapeHtml(franchise)+'</span></div><small>PADDLE READY</small></div><strong class="multi-seat-purse">'+(member?escapeHtml(member.name):'OPEN SEAT')+'</strong><small>'+(member?'IN LOBBY':'WAITING FOR PLAYER')+'</small></article>'}).join("")+'</div></section>'}).join("");
  $("multiParticipants").innerHTML=Object.values(lobbyMembers).map(x=>'<span class="member-chip">'+escapeHtml(x.name)+' · '+escapeHtml(teamLabel(x.seatIndex))+'</span>').join("");
  return;
 }
 const team=myTeam(state),p=state.currentPlayer;
 $("multiPhase").textContent=String(state.phase||"bidding").toUpperCase();
 $("multiLot").textContent="LOT "+Math.min((state.currentIndex||0)+1,state.players.length)+" / "+state.players.length;
 $("multiPlayerName").textContent=p?.name||"Auction completed";
 $("multiPlayerMeta").textContent=p?[p.role,p.country,p.status].filter(Boolean).join(" · ")+" · Base ₹"+money(p.base)+" Cr":"All players have been auctioned.";
 $("multiPlayerStats").innerHTML=p?[["TEST CAPS",p.testCaps],["ODI CAPS",p.odiCaps],["T20I CAPS",p.t20Caps],["IPL MATCHES",p.iplMatches]].map(x=>`<div class="player-stat"><b>${Number(x[1]||0)}</b><small>${x[0]}</small></div>`).join(""):"";
 $("multiLastTeam").textContent="LAST IPL TEAM (2026) · "+(p?.lastIplTeam||"Not listed");
 if(p)loadPlayerPhoto(p);else $("multiAvatar").textContent="🏆";
 const displayedBid=Number(state.currentPrice??p?.base??0);
 const nextBidAmount=state.highBidderUid?increment(displayedBid):displayedBid;
 $("multiPrice").textContent=p?"₹"+money(displayedBid)+" Cr":"AUCTION CLOSED";
 const leader=state.highBidderTeam?state.highBidderTeam+" is leading":"No bids yet";
 $("multiBidLeader").textContent=leader;
 $("multiNextBid").textContent=p?"NEXT BID · ₹"+money(nextBidAmount)+" Cr":"NEXT BID · —";
 $("multiBidButton").textContent=(state.highBidderUid?"RAISE BID · ₹":"PLACE BID · ₹")+money(nextBidAmount)+" Cr";
  $("multiBidButton").setAttribute("aria-label",(state.highBidderUid?"Raise bid to ":"Place bid at ")+money(nextBidAmount)+" crore");
 const allowed=state.phase==="bidding"&&p&&!!m&&state.highBidderUid!==currentUser.uid&&!(state.passedUids||[]).includes(currentUser.uid)&&canAfford(team,p,nextBidAmount);
 $("multiBidButton").disabled=!allowed||busy;
 if(!allowed&&!busy&&p&&state.phase==="bidding"){
  const reason=!m?"Join a franchise seat to bid.":state.highBidderUid===currentUser.uid?"You hold the highest bid. Wait for another team to raise.":(state.passedUids||[]).includes(currentUser.uid)?"You passed on this player.":!team?"Your franchise seat is not available.":team.squad.length>=team.maxSlots?"Your squad is full.":p.country!=="India"&&team.overseas>=team.maxOverseas?"Your overseas-player limit is full.":team.purse<nextBidAmount?"Insufficient purse for the next bid.":"";
  if(reason)$("multiFeedback").textContent=reason;else if(allowed)$("multiFeedback").textContent="You are eligible to bid for this player.";
 }
 $("multiPassButton").disabled=state.phase!=="bidding"||!p||!m;
 $("multiTeamName").textContent=team?team.id+" · "+team.franchise:"No seat";
 $("multiPurse").textContent="₹"+money(team?.purse)+" Cr";
 $("multiSlots").textContent=(team?.squad?.length||0)+" / "+(team?.maxSlots||25);
 const leadingMember=state.highBidderUid?latestRoom?.members?.[state.highBidderUid]:null;
 const aiLeading=!!state.highBidderUid&&!leadingMember;
 const activeSeat=leadingMember?.seatIndex??null;
 $("multiStandings").classList.toggle("ai-bidding",aiLeading);
 $("multiAiPaddle").hidden=!aiLeading;
 $("multiStandings").innerHTML=Array.from({length:10},(_,f)=>{const franchise=FRANCHISES[f]?.id||"TEAM";return '<section class="multi-franchise-group"><header><b>'+escapeHtml(franchise)+'</b><small>FRANCHISE</small></header><div class="multi-franchise-seats">'+[0,1,2].map(slot=>{const index=f*3+slot,t=state.teams?.[index],member=Object.values(latestRoom?.members||{}).find(x=>x.seatIndex===index),active=activeSeat===index;return '<article class="multi-seat-card '+(active?'active-bid':'')+' '+(member?'occupied':'open')+'"><div class="multi-seat-top"><b>'+escapeHtml(franchise)+' '+(slot+1)+'</b><span>'+(active?'🔴 LIVE':member?'● JOINED':'○ OPEN')+'</span></div><div class="multi-paddle-stage"><div class="multi-paddle '+(active?'raised':'')+'" style="--paddle-color:'+paddleColor(franchise)+'" aria-label="'+escapeHtml(franchise)+' '+(slot+1)+' '+(active?'paddle raised':'paddle down')+'"><span>'+escapeHtml(franchise)+'</span></div><small>'+(active?'BID RAISED':'PADDLE DOWN')+'</small></div><strong class="multi-seat-purse">₹'+money(t?.purse)+' Cr</strong><small>'+(t?.squad?.length||0)+' / '+(t?.maxSlots||25)+' PLAYERS</small><div class="multi-seat-progress"><i style="width:'+Math.min(100,((t?.squad?.length||0)/(t?.maxSlots||25))*100)+'%"></i></div><div class="multi-seat-last">'+(t?.squad?.length?'Last buy: '+escapeHtml(t.squad[t.squad.length-1].name):member?escapeHtml(member.name):'Waiting for player')+'</div></article>'}).join("")+'</div></section>'}).join("");
 $("multiParticipants").innerHTML=Object.values(latestRoom?.members||{}).map(x=>'<span class="member-chip">'+escapeHtml(x.name)+' · '+escapeHtml(teamLabel(x.seatIndex))+'</span>').join("");
 $("multiLog").innerHTML=(state.log||[]).slice().reverse().map(x=>'<div>'+escapeHtml(x)+'</div>').join("");
 if(state.phase==="completed"){$("multiFeedback").textContent="Auction completed.";$("multiBidButton").disabled=true}
}
function updateClock(){
 if(!latestState)return;
 if(latestState.phase==="paused"){$("multiCountdown").textContent="PAUSED";return}
 if(latestState.phase==="completed"){$("multiCountdown").textContent="00:00";return}
 const computerMode=!latestRoom?.auctioneerUid&&latestState.auctioneerMode==="computer";
 if(!computerMode){$("multiCountdown").textContent="OPEN";lastCountdownMark=0;autoCloseKey="";return}
 const started=latestState.timerStartedAt?.toMillis?latestState.timerStartedAt.toMillis():Number(latestState.timerStartedAt||0);
 const key=[latestState.currentIndex,latestState.highBidderUid||"none",latestState.currentPrice,started].join(":");
 if(key!==autoCloseKey){autoCloseKey=key;lastCountdownMark=0;autoCloseBusy=false;}
 const remaining=Math.max(0,Math.ceil((deadlineMs(latestState)-serverNowMs())/1000));
 $("multiCountdown").textContent="00:"+String(remaining).padStart(2,"0");
 if(remaining<=3&&remaining>0&&remaining!==lastCountdownMark){
  lastCountdownMark=remaining;
  if(remaining===3)speakArena("Going once!");
  else if(remaining===2)speakArena("Going twice!");
  else if(remaining===1)speakArena("Going thrice!");
 }
 if(remaining===0&&!autoCloseBusy){
  autoCloseBusy=true;
  settleLot(latestState.highBidderUid?"sold":"unsold",true).catch(()=>{}).finally(()=>{autoCloseBusy=false;});
 }
}
async function mutateState(mutator){
 const ref=doc(db,"rooms",roomId);
 await runTransaction(db,async tx=>{
  const snap=await tx.get(ref);if(!snap.exists())throw new Error("Room no longer exists.");
  const room=snap.data(),state=room.auctionState;
  if(!(room.auctioneerUid===currentUser.uid||(!room.auctioneerUid&&room.hostUid===currentUser.uid)))throw new Error("Only the assigned auctioneer can control the auction.");
  if(!state)throw new Error("Auction has not started.");
  const next=mutator(structuredClone(state),room);
  tx.update(ref,{auctionState:{...next,updatedAt:Date.now()}});
 });
}
async function placeBid(){
 if(busy||!latestState||latestState.phase!=="bidding")return;
 busy=true;render();
 try{
  const ref=doc(db,"rooms",roomId);
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);if(!snap.exists())throw new Error("Room no longer exists.");
   const room=snap.data(),state=room.auctionState,m=room.members?.[currentUser.uid];
   if(!m)throw new Error("You are no longer a member of this room.");
   if(room.status!=="auction"||!state||state.phase!=="bidding")throw new Error("Bidding is not open.");
   if((state.passedUids||[]).includes(currentUser.uid))throw new Error("You have passed on this player.");
   
   const team=state.teams[m.seatIndex],p=state.currentPlayer,amount=state.highBidderUid?increment(Number(state.currentPrice||0)):Number(state.currentPrice||p?.base||0);
   if(!canAfford(team,p,amount))throw new Error("Your franchise cannot afford this bid or has no eligible squad slot.");
   const next={...state,currentPrice:amount,highBidderUid:currentUser.uid,highBidderTeam:team.id,timerStartedAt:serverTimestamp(),durationMs:Number(state.timerSeconds||10)*1000,serverNow:serverTimestamp(),log:[...(state.log||[]).slice(-35),team.id+" bids ₹"+money(amount)+" Cr for "+p.name+"."],updatedAt:Date.now()};
   tx.update(ref,{auctionState:next});
  });
  $("multiFeedback").textContent="Your bid was accepted.";
 }catch(e){$("multiFeedback").textContent=e.message}
 finally{busy=false;render()}
}
async function passOnPlayer(){
 if(busy||!latestState||latestState.phase!=="bidding")return;
 busy=true;
 try{
  const ref=doc(db,"rooms",roomId);
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);if(!snap.exists())throw new Error("Room no longer exists.");
   const room=snap.data(),s=room.auctionState;
   if(!room.members?.[currentUser.uid]||!s||s.phase!=="bidding")throw new Error("Bidding is not open.");
   const passed=[...(s.passedUids||[])];
   if(!passed.includes(currentUser.uid))passed.push(currentUser.uid);
   tx.update(ref,{auctionState:{...s,passedUids:passed,log:[...(s.log||[]).slice(-35),room.members[currentUser.uid].name+" ("+teamLabel(room.members[currentUser.uid].seatIndex)+") passed on "+s.currentPlayer.name+"."],updatedAt:Date.now()}});
  });
  $("multiFeedback").textContent="You passed on this player.";
 }catch(e){$("multiFeedback").textContent=e.message}
 finally{busy=false;render()}
}
async function settleLot(result,automatic=false){
 const computerAuto=automatic&&!latestRoom?.auctioneerUid&&latestState?.auctioneerMode==="computer"&&!!myMember();
 if((!canControlAuction()&&!computerAuto)||busy||!latestState||latestState.phase!=="bidding")return;
 const expectedIndex=latestState.currentIndex,expectedStarted=latestState.timerStartedAt?.toMillis?latestState.timerStartedAt.toMillis():Number(latestState.timerStartedAt||0);
 busy=true;
 try{
  const ref=doc(db,"rooms",roomId);
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);if(!snap.exists())throw new Error("Room no longer exists.");
   const room=snap.data(),s=room.auctionState;
   const authorizedManual=room.auctioneerUid===currentUser.uid||(!room.auctioneerUid&&room.hostUid===currentUser.uid);
   const authorizedComputer=automatic&&!room.auctioneerUid&&s?.auctioneerMode==="computer"&&!!room.members?.[currentUser.uid];
   if(!(authorizedManual||authorizedComputer)||!s||s.phase!=="bidding")return;
   const liveStarted=s.timerStartedAt?.toMillis?s.timerStartedAt.toMillis():Number(s.timerStartedAt||0);
   if(automatic&&(s.currentIndex!==expectedIndex||liveStarted!==expectedStarted))throw new Error("This lot has already moved on.");
    const p=s.currentPlayer,teams=s.teams.map(t=>({...t,squad:[...(t.squad||[])]}));
   let line;
   if(result==="sold"&&s.highBidderUid&&p){
    const member=room.members?.[s.highBidderUid],team=member?teams[member.seatIndex]:null;
    if(team&&canAfford(team,p,s.currentPrice)){
     team.purse=Math.round((team.purse-s.currentPrice)*100)/100;team.spent=Math.round((team.spent+s.currentPrice)*100)/100;
     team.squad.push({...p,paid:s.currentPrice});if(p.country!=="India")team.overseas++;
     line="SOLD: "+p.name+" to "+team.id+" for ₹"+money(s.currentPrice)+" Cr.";
    }else line="UNSOLD: "+p.name+" (winning team no longer eligible).";
   }else line="UNSOLD: "+(p?.name||"Player")+(s.highBidderUid?" — auctioneer marked unsold.":" — no bids.");
   const nextIndex=(s.currentIndex||0)+1,nextPlayer=s.players[nextIndex]||null;
   const next={...s,teams,currentIndex:nextIndex,currentPlayer:nextPlayer,currentPrice:Number(nextPlayer?.base||0),highBidderUid:null,highBidderTeam:null,passedUids:[],phase:nextPlayer?"bidding":"completed",timerStartedAt:nextPlayer?serverTimestamp():null,durationMs:Number(s.timerSeconds||10)*1000,serverNow:serverTimestamp(),log:[...(s.log||[]).slice(-35),line,...(nextPlayer?["Next lot: "+nextPlayer.name+". Base price ₹"+money(nextPlayer.base)+" Cr."]:["Auction completed."])],updatedAt:Date.now()};
   tx.update(ref,{auctionState:next});
  });
 }catch(e){$("multiFeedback").textContent=e.message}
 finally{busy=false}
}
async function changeTimer(seconds){
 if(!isHost())return;
 try{await mutateState(s=>({...s,timerSeconds:seconds,timerStartedAt:serverTimestamp(),durationMs:seconds*1000,serverNow:serverTimestamp(),log:[...(s.log||[]).slice(-35),"Host set the bidding timer to "+seconds+" seconds."]}))}catch(e){$("multiFeedback").textContent=e.message}
}
async function pauseAuction(){
 if(!canControlAuction())return;
 try{await mutateState(s=>({...s,phase:"paused",remainingMs:Math.max(0,deadlineMs(s)-serverNowMs()),serverNow:serverTimestamp(),log:[...(s.log||[]).slice(-35),"Auction paused by host."]}))}catch(e){$("multiFeedback").textContent=e.message}
}
async function resumeAuction(){
 if(!canControlAuction())return;
 try{await mutateState(s=>({...s,phase:"bidding",timerStartedAt:serverTimestamp(),durationMs:Math.max(1000,Number(s.remainingMs||s.timerSeconds*1000)),serverNow:serverTimestamp(),log:[...(s.log||[]).slice(-35),"Auction resumed by host."]}))}catch(e){$("multiFeedback").textContent=e.message}
}
async function endAuction(){
 if(!canControlAuction()||!confirm("End this auction for everyone?"))return;
 try{await mutateState(s=>({...s,phase:"completed",timerStartedAt:null,serverNow:serverTimestamp(),log:[...(s.log||[]).slice(-35),"Host ended the auction."]}))}catch(e){$("multiFeedback").textContent=e.message}
}
export async function startMultiplayerAuction(id,user,format){
 ensureDb();
 const ref=doc(db,"rooms",id);
 await runTransaction(db,async tx=>{
  const snap=await tx.get(ref);if(!snap.exists())throw new Error("Room no longer exists.");
  const room=snap.data();if(room.hostUid!==user.uid)throw new Error("Only the host can start the auction.");
  if(Object.keys(room.members||{}).length<1)throw new Error("At least one participant is required.");
  if(room.status!=="waiting")throw new Error("This room has already started.");
  const auctionState={...makeInitialState(format),auctioneerMode:room.auctioneerUid?"human":"computer",auctioneerUid:room.auctioneerUid||null,timerStartedAt:serverTimestamp(),serverNow:serverTimestamp()};
  tx.update(ref,{status:"auction",startedAt:serverTimestamp(),auctionState});
 });
}
export function mountMultiplayerAuction(id,user){
 ensureDb();
 roomId=id;currentUser=user;
 if(!latestRoom?.auctioneerUid)voiceEnabled=true;
 ensurePanel().classList.remove("hidden");
 stop?.();clearInterval(clock);
 stop=onSnapshot(doc(db,"rooms",id),snap=>{
  if(!snap.exists())return;
  latestRoom=snap.data();latestState=latestRoom.auctionState||null;
  if(latestState?.serverNow?.toMillis)serverOffsetMs=latestState.serverNow.toMillis()-Date.now();
  render();processAuctionVoice(latestState);updateClock();
 },err=>{const el=$("multiFeedback");if(el)el.textContent="Auction sync error: "+err.message});
 clock=setInterval(updateClock,100);
}
export function unmountMultiplayerAuction(){
 stop?.();stop=null;clearInterval(clock);clock=null;latestRoom=null;latestState=null;
 $("multiAuctionPanel")?.classList.add("hidden");
}
