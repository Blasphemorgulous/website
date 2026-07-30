"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

function isInAppBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  // Detect common in-app browsers: Instagram, Facebook, WhatsApp, TikTok, Line, Telegram
  return /Instagram|FBAN|FBAV|WhatsApp|TikTok|Line\/|Snapchat|Twitter|musical_ly/i.test(ua);
}

export default function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState("");
  const [inAppBrowser, setInAppBrowser] = useState(false);

  useEffect(() => {
    setInAppBrowser(isInAppBrowser());
  }, []);

  useEffect(() => {
    if (!loading && user) {
      router.push("/");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner" />
      </div>
    );
  }

  const handleSignIn = async () => {
    setSigningIn(true);
    setError("");
    try {
      await signInWithGoogle();
      // Popup worked → useEffect above will redirect
      // Redirect triggered → page will navigate to Google, come back logged in
    } catch (err: unknown) {
      const e = err as { message?: string; code?: string };
      console.error("Login error:", err);
      if (e.code === "auth/unauthorized-domain") {
        setError("Domain belum diizinkan. Hubungi admin.");
      } else {
        setError(e.message || "Login gagal. Coba lagi.");
      }
      setSigningIn(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card animate-fade-in-up">
        <Image
          src="/logo-red.jpeg"
          alt="Maharakyat"
          width={64}
          height={64}
          className="auth-card-logo"
          style={{ borderRadius: "12px" }}
        />
        <h1>Masuk ke Maharakyat</h1>
        <p>
          Bergabunglah sebagai kontributor dan mulai menulis untuk kolektif.
        </p>

        {inAppBrowser ? (
          <div className="inapp-warning">
            <div className="inapp-warning-icon">⚠️</div>
            <p>
              Browser in-app tidak mendukung login Google.
            </p>
            <p style={{ marginTop: "0.5rem" }}>
              Buka <strong>maharakyat.web.app</strong> di{" "}
              <strong>Chrome</strong> atau <strong>Safari</strong> untuk login.
            </p>
            <button
              className="inapp-copy-btn"
              onClick={() => {
                navigator.clipboard?.writeText("https://maharakyat.web.app/login");
              }}
            >
              Salin Link
            </button>
          </div>
        ) : (
          <>
            <button
              className="google-signin-btn"
              onClick={handleSignIn}
              disabled={signingIn}
            >
              {signingIn ? (
                <>
                  <div
                    className="spinner"
                    style={{ width: 20, height: 20, borderWidth: 2 }}
                  />
                  Menghubungkan...
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Masuk dengan Google
                </>
              )}
            </button>

            {error && (
              <p
                style={{
                  color: "var(--color-primary)",
                  fontSize: "0.85rem",
                  marginTop: "0.75rem",
                  textAlign: "center",
                }}
              >
                ⚠️ {error}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
