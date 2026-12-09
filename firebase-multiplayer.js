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
function selectedFranchise(){const value=$('onlineTeamChoice')?.value;if(!franchiseCodes.includes(value))throw new Error('Choose your franchise before creating or joining a room.');return value;}
function chooseSeat(members,franchise){const base=franchiseCodes.indexOf(franchise)*3;for(let i=base;i<base+3;i++)if(!Object.values(members||{}).some(m=>m.seatIndex===i))return i;throw new Error(franchise+' already has three participants. Choose another franchise.');}
const format=()=> $('auctionModeOnline')?.value || 'mega';
function showLobby(){ $('onlineLobby')?.classList.remove('hidden'); $('aiSetupGrid')?.classList.add('hidden'); }
function showSetup(){ $('onlineLobby')?.classList.add('hidden'); $('aiSetupGrid')?.classList.remove('hidden'); }
function roomUI(roomId,data){
 activeRoom={id:roomId,...data};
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
 const roomId=code(), ref=doc(db,'rooms',roomId),seatIndex=chooseSeat({},selectedFranchise());
 await setDoc(ref,{roomId,visibility:'private',format:format(),status:'waiting',hostUid:user.uid,createdAt:serverTimestamp(),members:{[user.uid]:{uid:user.uid,name:name(),seatIndex,joinedAt:Date.now()}},auctionState:null});
 joinRoomScreen(roomId); listen(roomId);
}
async function ensureSignedIn(){
 user=auth.currentUser||user;
 if(!user){status('Signing in to Firebase…');const credential=await signInAnonymously(auth);user=credential.user||auth.currentUser;}
 if(!user)throw new Error('Firebase authentication did not complete. Check Anonymous sign-in and the API key.');
 return user;
}
async function joinPrivate(){
 await ensureSignedIn();
 const roomId=$('joinRoomCode').value.trim().toUpperCase(),franchise=selectedFranchise();
 if(!/^[A-Z0-9]{6}$/.test(roomId))throw new Error('Enter the 6-character room ID.');
 await runTransaction(db,async tx=>{const ref=doc(db,'rooms',roomId),snap=await tx.get(ref);if(!snap.exists())throw new Error('Room not found. Check the ID.');const d=snap.data();if(d.status!=='waiting')throw new Error('This auction has already started.');const members={...(d.members||{})};if(!members[user.uid]){const seatIndex=chooseSeat(members,franchise);members[user.uid]={uid:user.uid,name:name(),seatIndex,joinedAt:Date.now()};tx.update(ref,{members});}});
 joinRoomScreen(roomId);listen(roomId);
}
async function findPublic(){
 await ensureSignedIn();
 const q=query(collection(db,'rooms'),where('visibility','==','public'),where('status','==','waiting'),where('format','==',format()),limit(10));
 const franchise=selectedFranchise();const found=await getDocs(q);let selected=null;
 for(const snap of found.docs){try{await runTransaction(db,async tx=>{const fresh=await tx.get(snap.ref);if(!fresh.exists()||fresh.data().status!=='waiting')throw new Error('changed');const d=fresh.data(),members={...(d.members||{})};if(members[user.uid]){selected=snap.id;return;}const seatIndex=chooseSeat(members,franchise);members[user.uid]={uid:user.uid,name:name(),seatIndex,joinedAt:Date.now()};tx.update(snap.ref,{members});selected=snap.id;});if(selected)break;}catch{}}
 if(!selected){selected=code();await setDoc(doc(db,'rooms',selected),{roomId:selected,visibility:'public',format:format(),status:'waiting',hostUid:user.uid,createdAt:serverTimestamp(),members:{[user.uid]:{uid:user.uid,name:name(),seatIndex:chooseSeat({},franchise),joinedAt:Date.now()}},auctionState:null});}
 joinRoomScreen(selected);listen(selected);
}
function joinRoomScreen(id){showLobby();$('roomPanel').classList.remove('hidden');$('roomActions').classList.add('hidden');$('roomCodeValue').textContent=id;mountMultiplayerAuction(id,user)}
async function leaveRoom(){roomUnsub?.();roomUnsub=null;unmountMultiplayerAuction();activeRoom=null;$('roomPanel').classList.add('hidden');$('roomActions').classList.remove('hidden');status('Choose an online mode');}
async function startRoom(){if(!activeRoom||activeRoom.hostUid!==user.uid)return;await startMultiplayerAuction(activeRoom.id,user,activeRoom.format||format());status('Live multiplayer auction started.');}
async function boot(){
 const actions=['createPrivate','joinPrivate','findPublic'];
 actions.forEach(id=>{if($(id))$(id).disabled=true});
 try{
  status('Connecting to Firebase…');
  if(!auth.currentUser)await signInAnonymously(auth);
  user=auth.currentUser;
  if(!user)throw new Error('Firebase did not return a signed-in user.');
  actions.forEach(id=>{if($(id))$(id).disabled=false});
  status('Connected · choose a mode');
 }catch(e){
  status('Firebase sign-in failed ('+(e.code||'unknown')+'): '+e.message+' · You can tap Create/Join to retry.');
  actions.forEach(id=>{if($(id))$(id).disabled=false});
 }
}
$('modeAI').onclick=()=>{leaveRoom();showSetup()};
$('backToAI').onclick=()=>{leaveRoom();showSetup()};
$('modePrivate').onclick=()=>{showLobby();$('roomActions').classList.remove('hidden')};
$('modePublic').onclick=async()=>{showLobby();status('Finding a public room…');try{await findPublic()}catch(e){status(e.message)}};
$('createPrivate').onclick=async()=>{const b=$('createPrivate');b.disabled=true;try{await createPrivate()}catch(e){const code=e.code||'unknown';status('Could not create room ('+code+'): '+e.message)}finally{b.disabled=false}};
$('joinPrivate').onclick=async()=>{const b=$('joinPrivate');b.disabled=true;status('Joining room…');try{await joinPrivate()}catch(e){status('Could not join room ('+(e.code||'unknown')+'): '+e.message)}finally{b.disabled=false}};
$('findPublic').onclick=async()=>{try{status('Finding a public room…');await findPublic()}catch(e){status(e.message)}};
$('leaveRoom').onclick=leaveRoom;
$('roomStartButton').onclick=async()=>{try{await startRoom()}catch(e){status(e.message)}};
boot();
