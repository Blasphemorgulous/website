"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AuthProvider, useAuth } from "@/lib/AuthContext";

function Header() {
  const { user, profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="header">
      <div className="header-inner">
        <a href="/" className="header-logo">
          <Image
            src="/logo-white.png"
            alt="Maharakyat"
            width={180}
            height={54}
            style={{ height: "54px", width: "auto", objectFit: "contain" }}
            priority
          />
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
