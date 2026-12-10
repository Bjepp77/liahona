// The only file that talks to Firebase's hosted SDK. Everything else imports
// from here, so the browser tests can swap this one file for an offline fake.
import {initializeApp} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {getFirestore, collection, doc, setDoc, deleteDoc, getDocs, query, orderBy, serverTimestamp, writeBatch} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

// A Firebase web config is public by design; access is enforced by firestore.rules.
const firebaseApp = initializeApp({
  apiKey: "AIzaSyCaG_c5-A7QN_tAXxWlpAwCLr5bkx6b_tw",
  authDomain: "liahona-27801.firebaseapp.com",
  projectId: "liahona-27801",
  storageBucket: "liahona-27801.firebasestorage.app",
  messagingSenderId: "873264651618",
  appId: "1:873264651618:web:d7992a02b5e989d984603b",
});

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export {GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut};
export {collection, doc, setDoc, deleteDoc, getDocs, query, orderBy, serverTimestamp, writeBatch};
