
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { getDatabase } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyC9ryVuLs9upCrwhFOQ8qoOKkVvJ8uLo3E",
  authDomain: "kelvin-share.firebaseapp.com",
  databaseURL: "https://kelvin-share-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kelvin-share",
  storageBucket: "kelvin-share.firebasestorage.app",
  messagingSenderId: "335909712769",
  appId: "1:335909712769:web:3c8d686067a37135e1ae80"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const database = getDatabase(app);

export async function connectKelvinShare() {
  const result = await signInAnonymously(auth);
  return result.user;
}
