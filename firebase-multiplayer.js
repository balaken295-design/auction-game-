import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { mountMultiplayerAuction, unmountMultiplayerAuction, startMultiplayerAuction } from "./multiplayer-auction.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, setDoc, updateDoc, onSnapshot, runTransaction, serverTimestamp, query, where, getDocs, limit } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCtmQgRHOsddvpu-kJZRLCCn48hQ4KcB_o",
  authDomain: "auction-game-67938.firebaseapp.com",
  projectId: "auction-game-67938",
  storageBucket: "auction-game-67938.firebasestorage.app",
  messagingSenderId: "331479128697",
  appId: "1:331479128697:web:5e5071e78f4e5d70ad12a8",
  measurementId: "G-MQ2LKCQTWL"
};
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
let user=null, roomUnsub=null, activeRoom=null;
const $=id=>document.getElementById(id);
const status=(s)=>{const el=$('onlineStatus');if(el)el.textContent=s};
const code=()=>Math.random().toString(36).slice(2,8).toUpperCase();
const name=()=>( $('onlinePlayerName')?.value.trim() || $('playerNameInput')?.value.trim() || 'Player').slice(0,20);
const franchiseCodes=['CSK','DC','GT','KKR','LSG','MI','PBKS','RCB','RR','SRH'];
function selectedSeatIndex(members){
 const value=$('onlineTeamChoice')?.value||'';
 const match=/^(CSK|DC|GT|KKR|LSG|MI|PBKS|RCB|RR|SRH)-([1-3])$/.exec(value);
 if(!match)throw new Error('Choose an exact seat such as CSK 1, CSK 2 or CSK 3.');
 const seatIndex=franchiseCodes.indexOf(match[1])*3+Number(match[2])-1;
 if(Object.values(members||{}).some(m=>m.seatIndex===seatIndex))throw new Error(match[1]+' '+match[2]+' is already occupied. Select another seat.');
 return seatIndex;
}
const format=()=> $('auctionModeOnline')?.value || 'mega';
function showLobby(){ $('onlineLobby')?.classList.remove('hidden'); $('aiSetupGrid')?.classList.add('hidden'); }
function showSetup(){ $('onlineLobby')?.classList.add('hidden'); $('aiSetupGrid')?.classList.remove('hidden'); $('modePicker')?.classList.remove('hidden'); }
function roomUI(roomId,data){
 activeRoom={id:roomId,...data};
 const preference=data.auctioneerPreference==='manual'?'manual':'computer';
 const auctioneerLabel=data.auctioneerUid?'Manual auctioneer connected: '+(data.auctioneerName||'Human auctioneer'):(preference==='manual'?'Manual auctioneer selected · waiting for a person. Computer auctioneer takes over if nobody joins.':'Computer auctioneer selected · automatic calls and settlement.');
 if($('roomAuctioneerStatus'))$('roomAuctioneerStatus').textContent=auctioneerLabel;
 if($('roomAuctioneerModeHelp'))$('roomAuctioneerModeHelp').textContent=data.auctioneerUid?'The human auctioneer has a separate role and controls SOLD / UNSOLD.':(preference==='manual'?'Join from a separate device/account. Franchise members cannot also be the auctioneer.':'The computer will run the auction automatically.');
 const auctioneerButton=$('roomJoinAuctioneer');
 if(auctioneerButton){auctioneerButton.disabled=!!data.auctioneerUid||data.status!=='waiting'||!!data.members?.[user.uid];auctioneerButton.textContent=data.auctioneerUid?'AUCTIONEER ALREADY JOINED':data.members?.[user.uid]?'USE A SEPARATE ACCOUNT TO JOIN AS AUCTIONEER':'JOIN THIS ROOM AS AUCTIONEER';auctioneerButton.classList.toggle('hidden',data.status!=='waiting'||!!data.auctioneerUid);}
 $('roomCodeValue').textContent=roomId;
 $('roomModeValue').textContent=(data.format||'mega').toUpperCase()+' AUCTION';
 $('roomMembers').innerHTML=Object.values(data.members||{}).map(m=>'<div class="member-chip">'+safe(m.name)+(m.uid===data.hostUid?' · HOST':'')+'</div>').join('');
 $('roomSeats').innerHTML=Array.from({length:30},(_,i)=>{const seat=Object.values(data.members||{}).find(m=>m.seatIndex===i);return '<div class="roster-row"><span>'+seatLabel(i)+'</span><b>'+(seat?safe(seat.name):'OPEN')+'</b></div>'}).join('');
 $('roomStartButton').disabled=data.hostUid!==user.uid || Object.keys(data.members||{}).length<1 || data.status!=='waiting';
 $('roomStartButton').textContent=data.status==='auction'?'AUCTION IN PROGRESS':(data.hostUid===user.uid?'START AUCTION':'WAITING FOR HOST');
 status(data.status==='auction'?'Auction room active':'Room connected · '+Object.keys(data.members||{}).length+'/30 players');
}
function seatLabel(i){const teams=['CSK','DC','GT','KKR','LSG','MI','PBKS','RCB','RR','SRH'];return teams[Math.floor(i/3)]+' '+(i%3+1)}
function safe(v){return String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function listen(roomId){roomUnsub?.();roomUnsub=onSnapshot(doc(db,'rooms',roomId),snap=>{if(!snap.exists()){status('Room no longer exists');return}roomUI(roomId,snap.data())},err=>status('Connection error: '+err.message))}
async function createPrivate(){
 await ensureSignedIn();
 status('Creating your private room…');
 const roomId=code(), ref=doc(db,'rooms',roomId),seatIndex=selectedSeatIndex({});
 const auctioneerPreference=$('privateAuctioneerMode')?.value==='manual'?'manual':'computer';
 await setDoc(ref,{roomId,visibility:'private',format:format(),auctioneerPreference,status:'waiting',hostUid:user.uid,createdAt:serverTimestamp(),members:{[user.uid]:{uid:user.uid,name:name(),seatIndex,joinedAt:Date.now()}},auctionState:null});
 joinRoomScreen(roomId); listen(roomId);
}
function withTimeout(promise,ms,message){
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)})]).finally(()=>clearTimeout(timer));
}
async function ensureSignedIn(){
 user=auth.currentUser;
 if(!user){
  status('Connecting securely…');
  const credential=await withTimeout(signInAnonymously(auth),15000,'Firebase sign-in is taking too long. Check your mobile internet connection and try again.');
  user=credential.user||auth.currentUser;
 }
 if(!user)throw new Error('Firebase authentication did not complete. Please try again.');
 return user;
}
async function joinAsAuctioneer(roomIdOverride){
 await ensureSignedIn();
 const roomId=String(roomIdOverride||$('joinRoomCode').value).trim().toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(roomId))throw new Error('Enter the 6-character room ID.');
 await runTransaction(db,async tx=>{
  const ref=doc(db,'rooms',roomId),snap=await tx.get(ref);
  if(!snap.exists())throw new Error('Room not found. Check the ID.');
  const d=snap.data();
  if(d.status!=='waiting')throw new Error('The auction has already started.');
  if(d.members?.[user.uid])throw new Error('A franchise seat holder cannot also be the auctioneer. Join with a separate account.');
  if(d.auctioneerUid&&d.auctioneerUid!==user.uid)throw new Error('A human auctioneer has already joined this room.');
  tx.update(ref,{auctioneerUid:user.uid,auctioneerName:name(),auctioneerJoinedAt:Date.now()});
 });
 if(activeRoom?.id!==roomId)joinRoomScreen(roomId);
 listen(roomId);
}
async function joinPrivate(){
 await ensureSignedIn();
 const roomId=$('joinRoomCode').value.trim().toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(roomId))throw new Error('Enter the 6-character room ID.');
 await runTransaction(db,async tx=>{const ref=doc(db,'rooms',roomId),snap=await tx.get(ref);if(!snap.exists())throw new Error('Room not found. Check the ID.');const d=snap.data();if(d.status!=='waiting')throw new Error('This auction has already started.');const members={...(d.members||{})};if(!members[user.uid]){const seatIndex=selectedSeatIndex(members);members[user.uid]={uid:user.uid,name:name(),seatIndex,joinedAt:Date.now()};tx.update(ref,{members});}});
 joinRoomScreen(roomId);listen(roomId);
}
async function findPublic(){
 await ensureSignedIn();
 const q=query(collection(db,'rooms'),where('visibility','==','public'),where('status','==','waiting'),where('format','==',format()),limit(10));
 const found=await getDocs(q);let selected=null;
 for(const snap of found.docs){try{await runTransaction(db,async tx=>{const fresh=await tx.get(snap.ref);if(!fresh.exists()||fresh.data().status!=='waiting')throw new Error('changed');const d=fresh.data(),members={...(d.members||{})};if(members[user.uid]){selected=snap.id;return;}const seatIndex=selectedSeatIndex(members);members[user.uid]={uid:user.uid,name:name(),seatIndex,joinedAt:Date.now()};tx.update(snap.ref,{members});selected=snap.id;});if(selected)break;}catch{}}
 if(!selected){selected=code();await setDoc(doc(db,'rooms',selected),{roomId:selected,visibility:'public',format:format(),status:'waiting',hostUid:user.uid,createdAt:serverTimestamp(),members:{[user.uid]:{uid:user.uid,name:name(),seatIndex:selectedSeatIndex({}),joinedAt:Date.now()}},auctionState:null});}
 joinRoomScreen(selected);listen(selected);
}
function joinRoomScreen(id){window.stopIntroVideo?.();showLobby();$('roomPanel').classList.remove('hidden');$('roomActions').classList.add('hidden');$('roomCodeValue').textContent=id;mountMultiplayerAuction(id,user)}
async function leaveRoom(){roomUnsub?.();roomUnsub=null;unmountMultiplayerAuction();activeRoom=null;$('roomPanel').classList.add('hidden');$('roomActions').classList.remove('hidden');status('Choose an online mode');}
async function startRoom(){window.stopIntroVideo?.();if(!activeRoom||activeRoom.hostUid!==user.uid)return;await startMultiplayerAuction(activeRoom.id,user,activeRoom.format||format());status('Live multiplayer auction started.');}
async function boot(){
 // Keep room controls usable on slow mobile networks. Authentication is retried
 // when the user actually creates or joins a room.
 ['createPrivate','joinPrivate','findPublic'].forEach(id=>{if($(id))$(id).disabled=false});
 status('Ready · connect when you create or join a room');
 try{
  user=auth.currentUser;
  if(!user){
   const credential=await withTimeout(signInAnonymously(auth),12000,'Mobile sign-in is taking longer than expected. You can still retry with Create or Join.');
   user=credential.user||auth.currentUser;
  }
  if(user)status('Connected · choose a mode');
 }catch(e){
  status('Ready to retry · '+(e.message||'Firebase connection unavailable'));
 }
}
$('modeAI').onclick=()=>{showSetup();$('aiSetupGrid')?.scrollIntoView({behavior:'smooth',block:'start'});};
$('backToAI').onclick=()=>{leaveRoom();showSetup()};
$('modePrivate').onclick=()=>{showLobby();$('roomActions').classList.remove('hidden')};
$('modePublic').onclick=async()=>{showLobby();status('Finding a public room…');try{await findPublic()}catch(e){status(e.message)}};
$('createPrivate').onclick=async()=>{const b=$('createPrivate');b.disabled=true;try{await withTimeout(createPrivate(),20000,'Room creation timed out. Check your connection and try again.')}catch(e){const code=e.code||'unknown';status('Could not create room ('+code+'): '+e.message)}finally{b.disabled=false}};
$('joinAsAuctioneer').onclick=async()=>{const b=$('joinAsAuctioneer');b.disabled=true;status('Joining as auctioneer…');try{await withTimeout(joinAsAuctioneer(),20000,'Auctioneer entry timed out. Try again.')}catch(e){status('Could not join as auctioneer: '+e.message)}finally{b.disabled=false}};
$('roomJoinAuctioneer').onclick=async()=>{const b=$('roomJoinAuctioneer');b.disabled=true;status('Joining this room as auctioneer…');try{if(!activeRoom?.id)throw new Error('Open the private room lobby first.');await withTimeout(joinAsAuctioneer(activeRoom.id),20000,'Auctioneer entry timed out. Try again.')}catch(e){status('Could not join as auctioneer: '+e.message)}finally{b.disabled=false}};
$('joinPrivate').onclick=async()=>{const b=$('joinPrivate');b.disabled=true;status('Joining room…');try{await withTimeout(joinPrivate(),20000,'Joining timed out. Check your connection and room ID, then try again.')}catch(e){status('Could not join room ('+(e.code||'unknown')+'): '+e.message)}finally{b.disabled=false}};
$('findPublic').onclick=async()=>{try{status('Finding a public room…');await findPublic()}catch(e){status(e.message)}};
$('leaveRoom').onclick=leaveRoom;
$('roomStartButton').onclick=async()=>{try{await startRoom()}catch(e){status(e.message)}};
boot();
