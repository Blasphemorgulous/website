# INFORMASI & DOKUMENTASI PUBLIK PLATFORM MAHARAKYAT

Selamat datang di pusat informasi publik website Maharakyat. Dokumen ini menjelaskan teknologi, fitur publik, serta prinsip privasi yang digunakan pada platform ini.

---

## 1. Profil Platform

Maharakyat adalah platform publikasi kolektif independen yang didirikan untuk menyediakan ruang suarakan opini, analisis, karya, dan agenda kegiatan komunitas. 

Slogan: "Semurni-murni iman, setinggi-tinggi ilmu, sepandai-pandai siasat."

---

## 2. Spesifikasi Teknologi (Tech Stack)

- Framework Tampilan: Next.js 16 (App Router) berbasis React 19 & TypeScript.
- Desain & Antarmuka: Vanilla CSS Design System dengan skema warna HSL, mode gelap (dark theme), serta antarmuka responsif untuk perangkat ponsel dan komputer.
- Layanan Cloud & Database: Google Cloud Firebase
  - Database Realtime: Cloud Firestore (Penyimpanan artikel, komentar, jadwal kegiatan, dan mitra).
  - Autentikasi: Firebase Auth via Google Single Sign-On (SSO).
- Infrastruktur Server: Firebase Web Hosting (HTTPS terenkripsi).

---

## 3. Fitur Layanan Untuk Publik

1. Publikasi Artikel Kolektif:
   - Pengunjung dapat membaca tulisan dalam berbagai kategori (Opini, Analisis, Berita, Edukasi, Budaya, Politik).
   - Pencarian artikel secara cepat berdasarkan kata kunci.
2. Agenda Kegiatan Komunitas:
   - Informasi kegiatan komunitas yang dapat diakses publik.
   - Peta Lokasi: Tombol pengarah langsung ke lokasi Google Maps.
   - Kalender Perangkat: Fitur "Simpan ke Kalender" untuk menambahkan jadwal ke Google Calendar atau Apple iCal (.ics).
3. Ruang Diskusi & Komentar Bertingkat (Reddit Style Tree):
   - Pengunjung dapat menyampaikan pandangan dan membalas komentar pengunjung lain secara terstruktur, tanpa harus login.
4. Pengiriman Tulisan & Kegiatan Mandiri (/submit):
   - Siapa saja dapat mengirimkan naskah tulisan atau informasi kegiatan publik untuk ditinjau oleh tim Redaksi Maharakyat.

---

## 4. Keamanan & Privasi Pengguna

1. Otentikasi Terverifikasi:
   - Proses masuk menggunakan akun Google resmi untuk memastikan keamanan dan mencegah penyalahgunaan.
2. Perlindungan Data:
   - Data akun pengguna hanya digunakan untuk verifikasi identitas pengirim tulisan/komentar.
   - Maharakyat tidak memperjualbelikan atau menyerahkan data pribadi pengguna kepada pihak ketiga.

---

Hak Cipta & Hak Milik: Maharakyat (Platform Publikasi Kolektif — Ditulis oleh Rakyat, untuk Rakyat).
Website Resmi: https://maharakyat.web.app 