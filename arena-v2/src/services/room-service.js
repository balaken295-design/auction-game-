import { collection, doc, onSnapshot, runTransaction, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db, requireUser } from "./firebase.js";

const franchiseOrder = ["CSK","DC","GT","KKR","LSG","MI","PBKS","RCB","RR","SRH"];
const makeCode = () => Math.random().toString(36).slice(2,8).toUpperCase();
const roomRef = code => doc(db, "rooms", code.toUpperCase());
function seatIndex(seatId) {
  const match = /^(CSK|DC|GT|KKR|LSG|MI|PBKS|RCB|RR|SRH)-([1-3])$/.exec(seatId || "");
  if (!match) throw new Error("Choose a valid franchise seat.");
  return franchiseOrder.indexOf(match[1]) * 3 + Number(match[2]) - 1;
}
function ensureName(value) {
  const clean = String(value || "").trim().slice(0,20);
  if (!clean) throw new Error("Enter your display name.");
  return clean;
}
export async function createPrivateRoom({ displayName, format, auctioneerPreference, seat }) {
  const user = await requireUser();
  const index = seatIndex(seat);
  const roomId = makeCode();
  await setDoc(roomRef(roomId), {
    roomId, visibility:"private", format:format === "mini" ? "mini" : "mega",
    auctioneerPreference:auctioneerPreference === "manual" ? "manual" : "computer",
    status:"waiting", hostUid:user.uid, createdAt:serverTimestamp(),
    members:{ [user.uid]:{ uid:user.uid, name:ensureName(displayName), seatIndex:index, joinedAt:Date.now() } },
    auctionState:null
  });
  return { roomId, user };
}
export async function joinFranchiseRoom({ roomId, displayName, seat }) {
  const user = await requireUser();
  const code = String(roomId || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("Enter the 6-character room code.");
  const index = seatIndex(seat);
  await runTransaction(db, async tx => {
    const ref = roomRef(code), snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("Room not found. Check the code.");
    const room = snap.data(), members = { ...(room.members || {}) };
    if (room.status !== "waiting") throw new Error("This auction has already started.");
    if (room.auctioneerUid === user.uid) throw new Error("The auctioneer cannot also occupy a franchise seat.");
    const occupied = Object.values(members).some(member => member.seatIndex === index);
    if (occupied && !members[user.uid]) throw new Error("That franchise seat is already occupied.");
    if (!members[user.uid]) {
      if (Object.keys(members).length >= 30) throw new Error("All franchise seats are full.");
      members[user.uid] = { uid:user.uid, name:ensureName(displayName), seatIndex:index, joinedAt:Date.now() };
      tx.update(ref, { members });
    }
  });
  return { roomId:code, user };
}
export async function joinAuctioneerRoom({ roomId, displayName }) {
  const user = await requireUser();
  const code = String(roomId || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("Enter the 6-character room code.");
  await runTransaction(db, async tx => {
    const ref = roomRef(code), snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("Room not found. Check the code.");
    const room = snap.data();
    if (room.status !== "waiting") throw new Error("The auction has already started.");
    if (room.members?.[user.uid]) throw new Error("Use a separate account from your franchise seat.");
    if (room.auctioneerUid && room.auctioneerUid !== user.uid) throw new Error("A manual auctioneer has already joined.");
    tx.update(ref, { auctioneerUid:user.uid, auctioneerName:ensureName(displayName), auctioneerJoinedAt:Date.now() });
  });
  return { roomId:code, user };
}
export function watchRoom(roomId, callback, onError = () => {}) {
  return onSnapshot(roomRef(roomId), snapshot => {
    if (!snapshot.exists()) { onError(new Error("This room no longer exists.")); return; }
    callback({ id:snapshot.id, ...snapshot.data() });
  }, onError);
}
export function currentUid() { return auth.currentUser?.uid || null; }