import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDUksy3gzQsY_LvHqNbdYCsaB2FpBoG_Ro",
  authDomain: "maharakyat-53d82.firebaseapp.com",
  projectId: "maharakyat-53d82",
  storageBucket: "maharakyat-53d82.firebasestorage.app",
  messagingSenderId: "247339128017",
  appId: "1:247339128017:web:c148a6a2723dd4687861f0",
  measurementId: "G-MKPQFMFZ08",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
