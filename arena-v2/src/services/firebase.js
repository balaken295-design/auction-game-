import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCtmQgRHOsddvpu-kJZRLCCn48hQ4KcB_o",
  authDomain: "auction-game-67938.firebaseapp.com",
  projectId: "auction-game-67938",
  storageBucket: "auction-game-67938.firebasestorage.app",
  messagingSenderId: "331479128697",
  appId: "1:331479128697:web:5e5071e78f4e5d70ad12a8",
  measurementId: "G-MQ2LKCQTWL"
};
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export async function requireUser() {
  if (auth.currentUser) return auth.currentUser;
  const credential = await signInAnonymously(auth);
  return credential.user;
}