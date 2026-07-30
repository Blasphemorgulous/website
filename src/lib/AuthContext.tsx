"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  User,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";

interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  role: "member" | "editor";
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

async function saveProfile(
  firebaseUser: User,
  setProfile: (p: UserProfile) => void
) {
  try {
    const userRef = doc(db, "users", firebaseUser.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      setProfile(userSnap.data() as UserProfile);
    } else {
      const newProfile: UserProfile = {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || "Anon",
        email: firebaseUser.email || "",
        photoURL: firebaseUser.photoURL || "",
        role: "member",
      };
      await setDoc(userRef, newProfile);
      setProfile(newProfile);
    }
  } catch (err) {
    console.error("saveProfile error:", err);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const init = async () => {
      // STEP 1: resolve any pending redirect result FIRST.
      // This must complete before we start listening so we don't
      // set loading=false before the redirect user is available.
      try {
        await getRedirectResult(auth);
      } catch (err) {
        // No redirect in progress or redirect failed — ignore
        console.warn("getRedirectResult:", err);
      }

      // STEP 2: now subscribe to auth state (redirect result already applied)
      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        setUser(firebaseUser);
        if (firebaseUser) {
          await saveProfile(firebaseUser, setProfile);
        } else {
          setProfile(null);
        }
        setLoading(false);
      });
    };

    init();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    try {
      // Try popup (works on desktop, some mobile)
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? "";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/popup-closed-by-user"
      ) {
        // Popup blocked → use redirect (mobile browsers)
        await signInWithRedirect(auth, googleProvider);
      } else {
        throw err;
      }
    }
  };

  const signOutFn = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signInWithGoogle, signOut: signOutFn }}
    >
      {children}
    </AuthContext.Provider>
  );
}
