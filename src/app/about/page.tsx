"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Collaborator {
  id: string;
  name: string;
  logoUrl: string;
}

export default function AboutPage() {
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);

  useEffect(() => {
    const fetchCollaborators = async () => {
      try {
        const q = query(collection(db, "collaborations"), orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Collaborator[];
        setCollaborators(data);
      } catch (err) {
        console.warn("Fetch collaborators error:", err);
      }
    };
    fetchCollaborators();
  }, []);

  return (
    <div className="about-container animate-fade-in">
      <section className="page-hero">
        <span className="hero-badge">Tentang Kami</span>
        <h1>Maharakyat</h1>
        <p className="hero-tagline">
          "Semurni-murni iman, setinggi-tinggi ilmu, sepandai-pandai siasat."
        </p>
      </section>

      <div className="about-content">
        {/* Ringkasan & Identitas Organisasi */}
        <div className="about-card highlight">
          <h2>Profil & Landasan Organisasi</h2>
          <p className="about-lead">
            Organisasi ini bernama <strong>Maharakyat</strong>, berstatus sebagai
            organisasi kerakyatan dan bersifat Independen. Maharakyat didirikan
            di Bandung pada tanggal 28 September 2025 untuk waktu yang tidak
            ditentukan dan berkedudukan di tempat Pengurus. Maharakyat berperan
            sebagai organisasi perjuangan dan berfungsi sebagai organisasi
            pergerakan.
          </p>
        </div>

        {/* Asas & Tujuan */}
        <div className="about-grid">
          <div className="about-card">
            <h3>Asas Organisasi</h3>
            <blockquote className="about-quote">
              "Semurni-murni iman, setinggi-tinggi ilmu, sepandai-pandai siasat."
            </blockquote>
          </div>

          <div className="about-card">
            <h3>Tujuan Organisasi</h3>
            <p>
              Membentuk sekelompok orang yang terorganisir, terdidik, dan terbina
              yang bertanggung jawab meniadakan segala bentuk penindasan pada
              masyarakat demi terwujudnya kesadaran masyarakat yang adil,
              sejahtera, dan terhormat.
            </p>
          </div>
        </div>

        {/* Usaha Perjuangan */}
        <div className="about-card">
          <h2>Usaha Perjuangan</h2>
          <div className="usaha-grid">
            <div className="usaha-item">
              <span className="usaha-num">01</span>
              <h4>Pendidikan Kerakyatan</h4>
              <p>Mendidik masyarakat Indonesia untuk mencapai kemerdekaan yang utuh.</p>
            </div>
            <div className="usaha-item">
              <span className="usaha-num">02</span>
              <h4>Ekonomi Inovatif</h4>
              <p>Memperkuat ekonomi masyarakat melalui karya inovatif dan kreatif.</p>
            </div>
            <div className="usaha-item">
              <span className="usaha-num">03</span>
              <h4>Gotong Royong</h4>
              <p>Memupuk kesadaran untuk bergotong-royong dalam mencapai kondisi masyarakat sejahtera.</p>
            </div>
            <div className="usaha-item">
              <span className="usaha-num">04</span>
              <h4>Leading Opinion</h4>
              <p>Berperan aktif dalam media dalam rangka menjadi opini pelopor (leading opinion).</p>
            </div>
          </div>
        </div>

        {/* Kolaborasi / Mitra */}
        {collaborators.length > 0 && (
          <div className="about-card">
            <h2>Mitra & Kolaborasi</h2>
            <div className="collaborators-grid">
              {collaborators.map((c) => (
                <div key={c.id} className="collaborator-item">
                  {c.logoUrl && (
                    <img
                      src={c.logoUrl}
                      alt={c.name}
                      className="collaborator-logo"
                    />
                  )}
                  <span className="collaborator-name">{c.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Transparansi & Dokumentasi Platform Publik */}
        <div className="about-card">
          <h2>Transparansi &amp; Spesifikasi Platform</h2>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "1rem", fontSize: "0.9rem" }}>
            Informasi teknologi, fitur layanan publik, dan prinsip keamanan data yang digunakan di website Maharakyat.
          </p>
          <div className="usaha-grid" style={{ marginTop: "1rem" }}>
            <div className="usaha-item">
              <span className="usaha-num">A</span>
              <h4>Teknologi Utama</h4>
              <p>Platform ini dibangun menggunakan Next.js 16 (App Router), TypeScript, dan Vanilla CSS Design System dengan tema gelap (dark mode) responsif.</p>
            </div>
            <div className="usaha-item">
              <span className="usaha-num">B</span>
              <h4>Infrastruktur Backend</h4>
              <p>Database realtime NoSQL Firestore dan Autentikasi Google OAuth 2.0 yang dikelola langsung di Google Cloud Firebase.</p>
            </div>
            <div className="usaha-item">
              <span className="usaha-num">C</span>
              <h4>Fitur Layanan Publik</h4>
              <p>Kanal tulisan kolektif, agenda kegiatan komunitas dengan link Google Maps &amp; fitur Simpan ke Kalender, serta ruang komentar bertingkat.</p>
            </div>
            <div className="usaha-item">
              <span className="usaha-num">D</span>
              <h4>Privasi &amp; Keamanan</h4>
              <p>Proses masuk aman via Google SSO. Data naskah dan komentar tersimpan aman di cloud tanpa menjual atau membagikan data ke pihak ketiga.</p>
            </div>
          </div>
        </div>

        {/* Call to Action */}
        <div className="about-cta">
          <h2>Suara Rakyat, Tulisan Kolektif</h2>
          <p>
            Punya gagasan, opini, atau analisis yang ingin dibagikan? Kirimkan
            tulisanmu ke Maharakyat dan suarakan perubahan bersama kami.
          </p>
          <a href="/submit" className="btn btn-primary">
            Tulis Artikel
          </a>
        </div>
      </div>
    </div>
  );
}
