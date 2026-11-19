"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { AuthProvider, useAuth } from "@/lib/AuthContext";

function Header() {
  const { user, profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let timeoutId: NodeJS.Timeout | null = null;

    const startInactivityTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      // Auto-hide after 2.5 seconds of inactivity when scrolled down
      timeoutId = setTimeout(() => {
        if (window.scrollY > 80 && !mobileOpen) {
          setVisible(false);
        }
      }, 2500);
    };

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrolledPastTop = currentScrollY > 20;
      setIsScrolled(scrolledPastTop);

      if (currentScrollY <= 20) {
        // At top: snap back to original position, always visible
        setVisible(true);
        if (timeoutId) clearTimeout(timeoutId);
      } else {
        // Scrolled down: show header while active, then start inactivity timer to hide after 2.5s
        setVisible(true);
        startInactivityTimer();
      }

      lastScrollY = currentScrollY;
    };

    const handleMouseMove = (e: MouseEvent) => {
      // If mouse moves near top of viewport (within 80px), reveal header
      if (e.clientY <= 80) {
        setVisible(true);
        startInactivityTimer();
      }
    };

    const handleTouch = () => {
      if (window.scrollY > 80) {
        setVisible(true);
        startInactivityTimer();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("touchstart", handleTouch, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchstart", handleTouch);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [mobileOpen]);

  return (
    <header
      className={`header ${isScrolled ? "scrolled" : ""} ${
        visible ? "header-visible" : "header-hidden"
      }`}
    >
      <div className="header-inner">
        <a href="/" className="header-logo">
          <Image
            src="/logo-white.png"
            alt="Maharakyat"
            width={180}
            height={54}
            priority
          />
          <span>Maharakyat</span>
        </a>

        <button
          className="mobile-menu-btn"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          <span />
          <span />
          <span />
        </button>

        <nav className={`header-nav ${mobileOpen ? "open" : ""}`}>
          <a href="/" onClick={() => setMobileOpen(false)}>
            Beranda
          </a>
          <a href="/about" onClick={() => setMobileOpen(false)}>
            Tentang
          </a>
          <a href="/submit" onClick={() => setMobileOpen(false)}>
            Tulis Artikel
          </a>
          {user && (
            <a href="/submit?tab=mine" onClick={() => setMobileOpen(false)}>
              Tulisan Saya
            </a>
          )}
          {profile?.role === "editor" && (
            <a href="/admin" onClick={() => setMobileOpen(false)}>
              Admin
            </a>
          )}
          {user ? (
            <button className="header-auth-btn" onClick={signOut}>
              Keluar
            </button>
          ) : (
            <a href="/login" onClick={() => setMobileOpen(false)}>
              <button className="header-auth-btn">Masuk</button>
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-logo">
          <Image
            src="/logo-white.png"
            alt="Maharakyat"
            width={32}
            height={32}
          />
          <span>Maharakyat</span>
        </div>
        <div className="footer-links">
          <a href="/">Beranda</a>
          <a href="/about">Tentang</a>
          <a href="/submit">Tulis Artikel</a>
          <a href="/feed.xml" target="_blank" rel="noopener noreferrer">RSS</a>
        </div>
        <p className="footer-text">
          &copy; {new Date().getFullYear()} Maharakyat. Platform publikasi
          kolektif.
        </p>
      </div>
    </footer>
  );
}

function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<Event | null>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Only show if user hasn't dismissed before
      const dismissed = localStorage.getItem("pwa-install-dismissed");
      if (!dismissed) setShowBanner(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (deferredPrompt as any).prompt();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (deferredPrompt as any).userChoice;
    if (result.outcome === "accepted") {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem("pwa-install-dismissed", "1");
  };

  if (!showBanner) return null;

  return (
    <div className="pwa-install-banner">
      <div className="pwa-install-content">
        <span>Install Maharakyat ke home screen untuk akses cepat</span>
        <div className="pwa-install-actions">
          <button className="btn btn-primary btn-sm" onClick={handleInstall}>Install</button>
          <button className="pwa-dismiss-btn" onClick={handleDismiss} aria-label="Tutup">&times;</button>
        </div>
      </div>
    </div>
  );
}

export function ClientLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("SW registration failed:", err);
      });
    }
  }, []);

  return (
    <AuthProvider>
      {/* Watermark background logo */}
      <div className="bg-watermark">
        <img
          src="/logo-white.png"
          alt=""
          aria-hidden="true"
        />
      </div>
      <Header />
      <main>{children}</main>
      <Footer />
      <InstallBanner />
    </AuthProvider>
  );
}
