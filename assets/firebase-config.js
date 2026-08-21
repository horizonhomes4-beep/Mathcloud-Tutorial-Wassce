/* ==========================================================================
   Firebase config — REPLACE with your real project values.
   Realtime Database ONLY. Firebase Authentication is intentionally NOT used
   anywhere in this platform (per project requirement), so every login,
   session and device-lock check below is implemented by hand against the
   Realtime Database. Read the README security note before going live.
   ========================================================================== */
const firebaseConfig = {
  apiKey: "AIzaSyBZejxfnivyOSpoYazSzROJ9tBHhTE-M3I",
  authDomain: "chat-cf0b3.firebaseapp.com",
  databaseURL: "https://chat-cf0b3-default-rtdb.firebaseio.com",
  projectId: "chat-cf0b3",
  storageBucket: "chat-cf0b3.appspot.com",
  messagingSenderId: "440281445260",
  appId: "1:440281445260:web:06d323761375fff1b19ca9"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();
