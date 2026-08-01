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

    const resetInactivityTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      // Auto-hide after 3.5 seconds of inactivity if scrolled down past 120px
      timeoutId = setTimeout(() => {
        if (window.scrollY > 120 && !mobileOpen) {
          setVisible(false);
        }
      }, 3500);
    };

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > 20);

      if (currentScrollY <= 20) {
        // At top: always visible
        setVisible(true);
        if (timeoutId) clearTimeout(timeoutId);
      } else if (currentScrollY < lastScrollY) {
        // Scrolling UP (drag cursor/finger up): show header
        setVisible(true);
        resetInactivityTimer();
      } else if (currentScrollY > lastScrollY && currentScrollY > 100) {
        // Scrolling DOWN: hide header
        setVisible(false);
        if (timeoutId) clearTimeout(timeoutId);
      }

      lastScrollY = currentScrollY;
    };

    const handleMouseMove = (e: MouseEvent) => {
      // If cursor is near top of screen (within 80px), show header
      if (e.clientY <= 80) {
        setVisible(true);
        resetInactivityTimer();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleMouseMove);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [mobileOpen]);

  return (
    <header className={`header ${isScrolled ? "scrolled" : ""} ${visible ? "header-visible" : "header-hidden"}`}>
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
        </div>
        <p className="footer-text">
          &copy; {new Date().getFullYear()} Maharakyat. Platform publikasi
          kolektif.
        </p>
      </div>
    </footer>
  );
}

export function ClientLayout({ children }: { children: React.ReactNode }) {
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
    </AuthProvider>
  );
}
