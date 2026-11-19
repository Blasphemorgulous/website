# DOKUMENTASI LENGKAP WEBSITE MAHARAKYAT

Catatan Proyek & Panduan Penggunaan
Hak Cipta & Hak Milik: Maharakyat (Platform Publikasi Kolektif — Ditulis oleh Rakyat, untuk Rakyat).

---

## 1. Teknologi Yang Digunakan (Tech Stack)

- Framework: Next.js 16 (App Router) dengan TypeScript & React 19.
- Styling: Vanilla CSS native dengan Design System tersentralisasi di src/app/globals.css (Dark theme, HSL color palette, Glassmorphism, Responsive Grid).
- Database & Auth: Google Firebase
  - Cloud Firestore: Database NoSQL realtime untuk Menyimpan Artikel, Kegiatan, Komentar Tree, Mitra, dan Data User/Role.
  - Firebase Authentication: Login Google OAuth 2.0.
- Hosting & Deployment: 
  - Firebase Hosting: Production URL di https://maharakyat.web.app.
  - GitHub Repository: Blasphemorgulous/website.

---

## 2. Fitur-Fitur Utama Website

### A. Halaman Beranda (/)
1. Header & Watermark Background:
   - Header sticky tersinkronisasi di semua halaman dengan logo Maharakyat dan menu navigasi.
   - Watermark logo transparan di latar belakang halaman (.bg-watermark).
2. Jadwal Kegiatan Komunitas (Agenda):
   - Menampilkan kegiatan komunitas Maharakyat yang sudah diterbitkan Redaksi.
   - Tab Mendatang vs Arsip & Notulensi: Kegiatan yang tanggalnya sudah berlalu (atau diarsipkan manual oleh Admin) otomatis pindah ke tab Arsip & Notulensi, lengkap dengan penanda "Ada Notulensi".
   - Pengecualian Status Open-Ended: Kegiatan berwaktu "s.d. Selesai" atau "s.d. Paham" tetap tampil di tab Mendatang sampai diarsipkan Admin.
   - Integrasi Kalender: Pengunjung dapat menekan tombol "Simpan ke Kalender" (Google Calendar / Apple iCal / Download .ics).
   - Link Google Maps: Tombol langsung menuju lokasi kegiatan di Google Maps.
3. Pencarian, Filter Kategori, & Urutan Artikel:
   - Pencarian artikel secara real-time berdasarkan judul, deskripsi, kata kunci, atau nama penulis (termasuk melalui parameter URL `/?q=kata`).
   - Tab filter kategori artikel (Semua, Opini, Analisis, Berita, Edukasi, Budaya, Politik, dll).
   - Pilihan urutan Terbaru atau Terpopuler (berdasarkan skor vote) serta badge "Baru" untuk artikel < 3 hari.

---

### B. Halaman Kirim Tulisan, Kegiatan, & Tulisan Saya (/submit)
1. Pengiriman Artikel:
   - Form pengiriman naskah artikel oleh rakyat/kontributor (bisa anonim maupun login).
   - Editor WYSIWYG (Tiptap): Tampilan saat menulis sama persis dengan artikel terbit (mendukung bold, italic, H2/H3, kutipan, daftar, link, dan sisipan gambar di tengah artikel).
   - Draft Otomatis (Auto-Save): Naskah otomatis tersimpan di localStorage browser selama menulis agar tidak hilang bila tab tertutup.
2. Tab Tulisan Saya (/submit?tab=mine):
   - Penulis yang login dapat memantau status artikel & kegiatan yang dikirimnya (Menunggu Ditinjau, Perlu Revisi, Terbit, Ditolak).
   - Menampilkan Catatan Revisi dari Redaksi dan tombol "Perbaiki & Kirim Ulang" untuk mengedit dan mengirim ulang naskah.
3. Pengiriman Posting Kegiatan Komunitas:
   - Native Time Picker (<input type="time">): Mencegah kesalahan pengetikan jam tidak valid (seperti 25:00).
   - Opsi Jam Selesai Fleksibel:
     - s.d. Selesai -> Format: 08:00 - s.d. Selesai
     - s.d. Paham -> Format: 08:00 - s.d. Paham
     - Jam Selesai (HH:mm) -> Format: 08:00 - 12:00 WIB
     - Teks Bebas (String) -> Pengisian teks kustom.
   - Multi-Pilihan Mitra / Penyelenggara:
     - Pengirim dapat memilih banyak mitra sekaligus dari daftar tombol chip mitra kolaborasi yang tersedia.
     - Opsi menambahkan mitra kustom jika belum ada di daftar.
   - Template Informasi: Pilihan format urutan (Tanggal -> Jam -> Lokasi ATAU Lokasi -> Tanggal -> Jam).

---

### C. Halaman Detail Artikel (/artikel/[slug]) & Komentar Tree
1. Tampilan Artikel:
   - Format pembacaan nyaman dengan typography Inter & Outfit serta tombol pengatur ukuran teks (`A-` / `A+`).
   - Daftar Isi (Table of Contents) otomatis untuk artikel dengan minimal 3 sub-judul (`H2`/`H3`).
   - Tag / Kata Kunci (`#keyword`) di bawah artikel yang dapat diklik untuk mencari artikel serupa di beranda.
   - Metadata penulis, tanggal terbit, kategori, upvote/downvote dengan penghitung skor, dan tombol bagikan artikel.
2. Sistem Komentar Bertingkat (Reddit Style Tree):
   - Pengunjung / user terautentikasi dapat memberikan komentar utama atau membalas (reply) komentar user lain hingga beberapa kedalaman (nested replies).
   - Cooldown anti-spam 15 detik antar pengiriman komentar dan tombol "Laporkan" untuk menandai komentar spam/pelanggaran ke Redaksi.
   - Hak Hapus Komentar: Pemilik komentar (saat login) dapat menghapus komentarnya selama belum dibalas; Admin Redaksi dapat menghapus komentar beserta seluruh balasannya.

---

### D. Panel Redaksi Admin (/admin)
1. Akses Khusus Editor & Dashboard Ringkasan:
   - Halaman /admin dilindungi sistem otorisasi (hanya role `editor`).
   - Kartu statistik cepat (Artikel Menunggu, Perlu Revisi, Terbit, Kegiatan Menunggu, Komentar Terlapor) dan daftar Top 3 Artikel Terpopuler.
2. Kelola Artikel:
   - Meninjau naskah masuk (Status: Pending / Menunggu Ditinjau).
   - Mengubah status artikel: Terbitkan (Published), Minta Revisi (beserta pengisian Catatan Revisi untuk penulis), Tolak, atau Hapus.
   - Edit Artikel: Redaksi dapat langsung merevisi judul, kategori, isi (editor WYSIWYG), dan sumber lewat tombol Edit.
3. Kelola Kegiatan:
   - Meninjau postingan kegiatan masuk dan menerbitkannya.
   - Pengisian Notulensi / Catatan Kegiatan, edit tanggal & waktu, serta tombol Arsipkan Kegiatan.
4. Moderasi Komentar Terlapor:
   - Meninjau komentar yang dilaporkan pembaca, mengabaikan laporan (reset), atau menghapus komentar.
5. Mitra & Kolaborasi:
   - Menambah mitra/organisasi baru beserta logo mitra.
   - Menghapus mitra dari database.

---

### E. Navigasi Smart Sticky & Auto-Hide Header
1. Mengikut Kebawah (Sticky Header):
   - Navbar header menempel di atas layar saat pengguna membaca artikel.
2. Inactivity Timeout (2.5 detik):
   - Jika pengguna diam membaca selama 2.5 detik saat di-scroll di tengah/bawah halaman, header otomatis bersembunyi (slide up) agar layar fokus pada tulisan.
3. Instant Reveal:
   - Scroll ke atas atau menggerakkan kursor ke atas layar (clientY <= 80px) akan langsung memunculkan kembali header secara halus.
4. Top Snap:
   - Ketika berada di paling atas layar (scrollY <= 20), header ngesnap diam di posisi awalnya.

---

## 3. Struktur File Proyek

maharakyat/
├── public/                     # File statis (logo, favicon, og-banner)
│   ├── logo-white.png          # Logo resmi Maharakyat putih
│   └── og-banner.png           # Banner social sharing
├── src/
│   ├── app/
│   │   ├── admin/              # Panel Redaksi Admin (/admin)
│   │   ├── artikel/[slug]/     # Halaman Detail Artikel
│   │   ├── tentang/            # Halaman Tentang Maharakyat (/about)
│   │   ├── kategori/[category]/# Halaman Filter Kategori Artikel
│   │   ├── kegiatan/[id]/      # Halaman Detail Kegiatan
│   │   ├── login/              # Halaman Login Google
│   │   ├── submit/             # Halaman Kirim Artikel & Kegiatan (/submit)
│   │   ├── ClientLayout.tsx    # Layout Pembungkus Utama (Navbar Header, Watermark BG, Footer)
│   │   ├── globals.css         # Global CSS Design System & Branding Tokens
│   │   ├── layout.tsx          # Root Layout Next.js & Metadata Icon Header
│   │   └── page.tsx            # Halaman Utama Beranda (Hero, Agenda, Artikel)
│   ├── components/
│   │   ├── CommentSection.tsx  # Komponen Komentar Tree Reddit-style
│   │   └── EventModal.tsx      # Modal Rincian Kegiatan & Tambah ke Kalender
│   └── lib/
│       ├── AuthContext.tsx     # Context Provider User Login & Role System
│       └── firebase.ts         # Konfigurasi SDK Firebase Web
├── firestore.rules             # Aturan Keamanan Database Firestore
├── firebase.json               # Konfigurasi Deployment Firebase Hosting
└── DOKUMENTASI_WEBSITE.md      # Catatan Dokumentasi Proyek Ini

---

## 4. Cara Menambah Akun Editor / Admin Baru

Untuk memberikan akses Panel Redaksi (/admin) kepada pengurus/editor baru:
1. Minta pengurus tersebut untuk Login dengan Google sekali di website (https://maharakyat.web.app/login).
2. Buka Firebase Console (https://console.firebase.google.com/) -> Pilih proyek maharakyat-53d82.
3. Masuk ke Firestore Database -> Buka collection users.
4. Cari document ID sesuai UID pengguna tersebut.
5. Ubah atau tambahkan field role menjadi "editor" (String).
6. Pengurus tersebut kini memiliki akses penuh ke halaman /admin.

---

## 5. Perintah Pengkodingan (Command Cheatsheet)

- Menjalankan Server Lokal (Development):
  npm run dev
- Kompilasi Production Build:
  npm run build
- Deploy ke Server Firebase Hosting:
  npx firebase-tools deploy --only hosting
- Push Perubahan ke GitHub:
  git add .
  git commit -m "pesan perubahan"
  git push origin main


---

## 6. Thumbnail Saat Link Dibagikan (Open Graph)

- Situs berupa static export, jadi meta tag OG dibuat saat build. Thumbnail memakai `coverImage` artikel/kegiatan (URL http/https); jika tidak ada, dipakai `/og-banner.png`.
- GitHub Actions (`.github/workflows/deploy.yml`) mengecek konten terbit tiap 15 menit lewat `scripts/content-fingerprint.mjs` dan hanya build+deploy bila ada perubahan. Jadi artikel yang baru diterbitkan baru punya thumbnail sendiri setelah deploy otomatis berikutnya (maksimal sekitar 15-20 menit).
- Perlu secret repo `FIREBASE_SERVICE_ACCOUNT` (JSON service account dengan peran Firebase Hosting Admin).
- Cache WhatsApp/Facebook bisa menahan preview lama; paksa refresh lewat Facebook Sharing Debugger.

## 7. Aturan Keamanan Firestore

- Pengunjung anonim boleh mengirim artikel/kegiatan (selalu `pending`), berkomentar, dan vote.
- Update publik pada artikel/komentar hanya boleh mengubah `upvotes`/`downvotes` sebesar +-1. Field lain (status, isi, dll.) hanya bisa diubah editor.
- Bentuk dan panjang data saat create divalidasi. `authorUid` harus kosong (anonim) atau sama dengan akun yang login.
- Deploy rules: `npx firebase-tools deploy --only firestore:rules`