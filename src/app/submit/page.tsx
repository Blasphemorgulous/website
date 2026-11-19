"use client";

import React, { useState, useRef, useEffect } from "react";
import { collection, addDoc, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { cleanExcerpt } from "@/lib/utils";
import { RichEditor } from "@/components/RichEditor";

const CATEGORIES = [
  "Opini",
  "Analisis",
  "Berita",
  "Edukasi",
  "Budaya",
  "Politik",
  "Sosial",
  "Ekonomi",
  "Teknologi",
  "Lainnya",
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = document.createElement("img");
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1200;
        let width = img.width;
        let height = img.height;
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

async function uploadToCloudHost(base64Data: string): Promise<string> {
  try {
    const res = await fetch(base64Data);
    const blob = await res.blob();
    const formData = new FormData();
    formData.append("reqtype", "fileupload");
    formData.append("fileToUpload", blob, `cover-${Date.now()}.jpg`);

    const uploadRes = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      body: formData,
    });

    const url = await uploadRes.text();
    if (url && url.startsWith("https://files.catbox.moe/")) {
      return url.trim();
    }
  } catch (err) {
    console.warn("Cloud image upload error:", err);
  }
  throw new Error("upload-failed");
}

export default function SubmitPage() {
  const { profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [submitType, setSubmitType] = useState<"article" | "event">("article");

  // Common & Article states
  const [author, setAuthor] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [body, setBody] = useState("");
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [source, setSource] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");

  // Event specific states
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTimeType, setEndTimeType] = useState<"selesai" | "paham" | "time" | "custom">("selesai");
  const [endTimeVal, setEndTimeVal] = useState("12:00");
  const [endTimeCustom, setEndTimeCustom] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [gmapsUrl, setGmapsUrl] = useState("");
  const [selectedPartners, setSelectedPartners] = useState<string[]>([]);
  const [customPartnerInput, setCustomPartnerInput] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [templateFormat, setTemplateFormat] = useState<"standard" | "location_first">("standard");

  const [partnersList, setPartnersList] = useState<{ id: string; name: string }[]>([]);

  const togglePartner = (name: string) => {
    if (selectedPartners.includes(name)) {
      setSelectedPartners(selectedPartners.filter((p) => p !== name));
    } else {
      setSelectedPartners([...selectedPartners, name]);
    }
  };

  const addCustomPartner = () => {
    const trimmed = customPartnerInput.trim();
    if (trimmed && !selectedPartners.includes(trimmed)) {
      setSelectedPartners([...selectedPartners, trimmed]);
      setCustomPartnerInput("");
    }
  };
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  // Autofill author name from Google profile if logged in
  useEffect(() => {
    if (profile?.name && !author) {
      setAuthor(profile.name);
    }
  }, [profile]);

  // Fetch partners list for event partner tag option
  useEffect(() => {
    async function fetchPartners() {
      try {
        const snap = await getDocs(collection(db, "collaborations"));
        const list = snap.docs.map((d) => ({ id: d.id, name: d.data().name as string }));
        setPartnersList(list);
      } catch (err) {
        console.error("Error fetching partners:", err);
      }
    }
    fetchPartners();
  }, []);

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setCoverPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const showToast = (message: string, type: string) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  // Submit Article
  const handleSubmitArticle = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!author.trim() || !title.trim() || !category || !body.trim()) {
      showToast("Mohon lengkapi nama penulis, judul, kategori, dan isi artikel.", "error");
      return;
    }

    setSubmitting(true);

    try {
      let coverImageURL = "";

      if (coverFile) {
        try {
          const compressed = await compressImageToBase64(coverFile);
          coverImageURL = await uploadToCloudHost(compressed);
        } catch (imgError) {
          console.warn("Error processing cover image:", imgError);
          showToast("Upload gambar gagal. Coba lagi, atau hapus gambar lalu kirim tanpa cover.", "error");
          setSubmitting(false);
          return;
        }
      }

      const slug = slugify(title) + "-" + Date.now().toString(36);

      await addDoc(collection(db, "articles"), {
        title: title.trim(),
        slug,
        excerpt: cleanExcerpt(body),
        body: body.trim(),
        author: author.trim(),
        authorUid: profile?.uid || "",
        category,
        coverImage: coverImageURL,
        source: source.trim(),
        keywords: keywords.map((k) => k.toLowerCase().trim()).filter(Boolean),
        status: "pending",
        submittedAt: Timestamp.now(),
        publishedAt: null,
      });

      showToast(
        "Artikel kamu berhasil dikirim! Redaksi akan meninjau sebelum dipublikasikan.",
        "success"
      );

      setTitle("");
      setCategory("");
      setBody("");
      setEditorResetKey((k) => k + 1);
      setSource("");
      setCoverFile(null);
      setCoverPreview("");
      setKeywords([]);
      setKeywordInput("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Error submitting article:", error);
      showToast("Gagal mengirim artikel. Coba lagi nanti.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Event / Jadwal Kegiatan
  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!author.trim() || !title.trim() || !eventDate || !eventLocation.trim() || !eventDescription.trim()) {
      showToast("Mohon lengkapi Judul, Tanggal, Jam, Lokasi, dan Keterangan Kegiatan.", "error");
      return;
    }

    const computedTime =
      endTimeType === "selesai"
        ? `${startTime} - s.d. Selesai`
        : endTimeType === "paham"
        ? `${startTime} - s.d. Paham`
        : endTimeType === "time"
        ? `${startTime} - ${endTimeVal} WIB`
        : `${startTime} - ${endTimeCustom.trim()}`;

    setSubmitting(true);

    try {
      let coverImageURL = "";

      if (coverFile) {
        try {
          const compressed = await compressImageToBase64(coverFile);
          coverImageURL = await uploadToCloudHost(compressed);
        } catch (imgError) {
          console.warn("Error processing cover image:", imgError);
          showToast("Upload gambar gagal. Coba lagi, atau hapus gambar lalu kirim tanpa cover.", "error");
          setSubmitting(false);
          return;
        }
      }

      await addDoc(collection(db, "events"), {
        title: title.trim(),
        date: eventDate,
        time: computedTime,
        location: eventLocation.trim(),
        gmapsUrl: gmapsUrl.trim(),
        partnerName: selectedPartners.join(", "),
        partnerNames: selectedPartners,
        description: eventDescription.trim(),
        templateFormat,
        coverImage: coverImageURL,
        author: author.trim(),
        authorUid: profile?.uid || "",
        status: "pending",
        createdAt: Timestamp.now(),
      });

      showToast(
        "Posting Jadwal Kegiatan berhasil dikirim! Redaksi akan meninjau sebelum ditayangkan di beranda.",
        "success"
      );

      setTitle("");
      setEventDate("");
      setStartTime("08:00");
      setEndTimeCustom("12:00 WIB");
      setEventLocation("");
      setGmapsUrl("");
      setSelectedPartners([]);
      setCustomPartnerInput("");
      setEventDescription("");
      setCoverFile(null);
      setCoverPreview("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Error submitting event:", error);
      showToast("Gagal mengirim postingan kegiatan. Coba lagi.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="submit-page animate-fade-in">
      <div className="submit-header">
        <h1>Kirim Tulisan atau Jadwal Kegiatan</h1>
        <p className="submit-subtitle">
          Bagikan karya, opini, atau posting jadwal kegiatan komunitasmu untuk masyarakat Indonesia.
        </p>
      </div>

      {/* Submit Type Selector Tabs */}
      <div className="submit-type-tabs" style={{ display: "flex", gap: "0.8rem", marginBottom: "1.5rem" }}>
        <button
          type="button"
          className={`btn ${submitType === "article" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubmitType("article")}
          style={{ flex: 1 }}
        >
          Tulis Artikel
        </button>
        <button
          type="button"
          className={`btn ${submitType === "event" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubmitType("event")}
          style={{ flex: 1 }}
        >
          Posting Jadwal Kegiatan
        </button>
      </div>

      {submitType === "article" ? (
        /* FORM ARTIKEL */
        <form onSubmit={handleSubmitArticle} className="submit-form">
          {/* Penulis */}
          <div className="form-group">
            <label className="form-label" htmlFor="author">
              Nama Penulis / Kontributor
            </label>
            <input
              id="author"
              type="text"
              className="form-input"
              placeholder="Nama kamu..."
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              required
            />
          </div>

          {/* Judul */}
          <div className="form-group">
            <label className="form-label" htmlFor="title">
              Judul Artikel
            </label>
            <input
              id="title"
              type="text"
              className="form-input"
              placeholder="Judul yang menarik perhatian..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          {/* Kategori */}
          <div className="form-group">
            <label className="form-label" htmlFor="category">
              Kategori
            </label>
            <select
              id="category"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              <option value="">Pilih kategori...</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Cover Image */}
          <div className="form-group">
            <label className="form-label">Gambar Cover (opsional)</label>
            <label className="form-file-upload" htmlFor="cover-image-input">
              {coverPreview ? (
                <img
                  src={coverPreview}
                  alt="Preview Cover"
                  className="form-file-preview"
                />
              ) : (
                <>
                  <div className="form-file-upload-icon">🖼️</div>
                  <p className="form-file-upload-text">Ketuk untuk upload gambar cover</p>
                  <p className="form-file-upload-subtext">Rasio 16:9 (Mendatar / Landscape)</p>
                </>
              )}
            </label>
            <p className="form-hint" style={{ marginTop: "0.5rem", fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>
              Saran ukuran: Gunakan gambar <strong>mendatar (16:9)</strong> dengan ukuran disarankan <strong>1200 x 675 piksel</strong> agar tampil pas dan tidak terpotong di beranda maupun preview WhatsApp.
            </p>
            {coverPreview && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: "0.5rem" }}
                onClick={() => {
                  setCoverFile(null);
                  setCoverPreview("");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              >
                Hapus gambar
              </button>
            )}
            <input
              id="cover-image-input"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverChange}
              style={{ display: "none" }}
            />
          </div>

          {/* Isi Artikel */}
          <div className="form-group">
            <label className="form-label">
              Isi Artikel
            </label>
            <RichEditor
              value={body}
              onChange={setBody}
              resetKey={editorResetKey}
              placeholder="Tuliskan gagasan, opini, atau analisismu di sini..."
            />
          </div>
          {/* Kata Kunci */}
          <div className="form-group">
            <label className="form-label">Kata Kunci (opsional)</label>
            <p style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", margin: "0 0 0.4rem" }}>
              Kata kunci membantu pencarian. Tidak ditampilkan di artikel.
            </p>
            <div className="keyword-chips-container" onClick={() => document.getElementById("keyword-input")?.focus()}>
              {keywords.map((kw, i) => (
                <span key={i} className="keyword-chip">
                  {kw}
                  <button
                    type="button"
                    className="keyword-chip-remove"
                    onClick={() => setKeywords(keywords.filter((_, idx) => idx !== i))}
                  >
                    &times;
                  </button>
                </span>
              ))}
              <input
                id="keyword-input"
                type="text"
                className="keyword-input"
                placeholder={keywords.length === 0 ? "Ketik lalu tekan Enter atau koma..." : ""}
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === ",") && keywordInput.trim()) {
                    e.preventDefault();
                    const kw = keywordInput.replace(/,/g, "").trim().toLowerCase();
                    if (kw && !keywords.includes(kw)) {
                      setKeywords([...keywords, kw]);
                    }
                    setKeywordInput("");
                  } else if (e.key === "Backspace" && !keywordInput && keywords.length > 0) {
                    setKeywords(keywords.slice(0, -1));
                  }
                }}
              />
            </div>
          </div>

          {/* Sumber */}
          <div className="form-group">
            <label className="form-label" htmlFor="source">
              Sumber (opsional)
            </label>
            <input
              id="source"
              type="text"
              className="form-input"
              placeholder="URL atau referensi sumber..."
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <div className="spinner" /> Mengirim Artikel...
              </>
            ) : (
              "Kirim Artikel"
            )}
          </button>
        </form>
      ) : (
        /* FORM JADWAL KEGIATAN */
        <form onSubmit={handleSubmitEvent} className="submit-form">
          {/* Pengirim */}
          <div className="form-group">
            <label className="form-label" htmlFor="event-author">
              Nama Pengirim / Penanggung Jawab
            </label>
            <input
              id="event-author"
              type="text"
              className="form-input"
              placeholder="Nama kamu..."
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              required
            />
          </div>

          {/* Judul Kegiatan */}
          <div className="form-group">
            <label className="form-label" htmlFor="event-title">
              Judul Kegiatan / Acara
            </label>
            <input
              id="event-title"
              type="text"
              className="form-input"
              placeholder="Misal: Diskusi Publik, Kerja Bakti, Lokakarya..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          {/* Tanggal & Penulisan Waktu/Jam */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="event-date">
                Tanggal Kegiatan
              </label>
              <input
                id="event-date"
                type="date"
                className="form-input"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Waktu / Jam Kegiatan
              </label>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <input
                  type="time"
                  className="form-input"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  style={{ width: "130px" }}
                  required
                />
                <select
                  className="form-select"
                  value={endTimeType}
                  onChange={(e) => setEndTimeType(e.target.value as any)}
                  style={{ width: "160px" }}
                >
                  <option value="selesai">s.d. Selesai</option>
                  <option value="paham">s.d. Paham</option>
                  <option value="time">Jam Selesai (HH:mm)</option>
                  <option value="custom">Teks Bebas (String)</option>
                </select>
                {endTimeType === "time" && (
                  <input
                    type="time"
                    className="form-input"
                    value={endTimeVal}
                    onChange={(e) => setEndTimeVal(e.target.value)}
                    style={{ width: "130px" }}
                    required
                  />
                )}
                {endTimeType === "custom" && (
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Teks bebas (misal: selesai rapat)..."
                    value={endTimeCustom}
                    onChange={(e) => setEndTimeCustom(e.target.value)}
                    style={{ flex: 1, minWidth: "160px" }}
                    required
                  />
                )}
              </div>
              <p className="form-hint" style={{ marginTop: "0.3rem", fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>
                Hasil tampilan jam: <strong>
                  {endTimeType === "selesai"
                    ? `${startTime} - s.d. Selesai`
                    : endTimeType === "paham"
                    ? `${startTime} - s.d. Paham`
                    : endTimeType === "time"
                    ? `${startTime} - ${endTimeVal} WIB`
                    : `${startTime} - ${endTimeCustom}`}
                </strong>
              </p>
            </div>
          </div>

          {/* Template Urutan Tampilan */}
          <div className="form-group">
            <label className="form-label">
              Template Urutan Informasi
            </label>
            <div style={{ display: "flex", gap: "0.8rem" }}>
              <button
                type="button"
                className={`btn ${templateFormat === "standard" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setTemplateFormat("standard")}
                style={{ flex: 1, fontSize: "0.8rem", textAlign: "left" }}
              >
                1. Tanggal → Jam → Tempat
              </button>
              <button
                type="button"
                className={`btn ${templateFormat === "location_first" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setTemplateFormat("location_first")}
                style={{ flex: 1, fontSize: "0.8rem", textAlign: "left" }}
              >
                2. Tempat → Tanggal → Jam
              </button>
            </div>
          </div>

          {/* Lokasi & Google Maps */}
          <div className="form-group">
            <label className="form-label" htmlFor="event-location">
              Nama Tempat / Lokasi
            </label>
            <input
              id="event-location"
              type="text"
              className="form-input"
              placeholder="Misal: Gedung Indonesia Menggugat, Bandung"
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="gmaps-url">
              Link Google Maps (Dapat diklik pembaca)
            </label>
            <input
              id="gmaps-url"
              type="url"
              className="form-input"
              placeholder="https://maps.app.goo.gl/... atau https://google.com/maps/..."
              value={gmapsUrl}
              onChange={(e) => setGmapsUrl(e.target.value)}
            />
            <p className="form-hint" style={{ marginTop: "0.3rem", fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>
              Buka aplikasi Google Maps → cari lokasi → klik &ldquo;Bagikan&rdquo; → salin link dan tempel di sini.
            </p>
          </div>

          {/* Mitra / Penyelenggara (Multi-select) */}
          <div className="form-group">
            <label className="form-label">
              Mitra / Penyelenggara (Dapat memilih lebih dari satu)
            </label>

            {partnersList.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.8rem" }}>
                {partnersList.map((p) => {
                  const isSelected = selectedPartners.includes(p.name);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => togglePartner(p.name)}
                      className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}`}
                      style={{ borderRadius: "var(--radius-xl)", padding: "0.35rem 0.75rem", fontSize: "0.82rem" }}
                    >
                      {isSelected ? "✓ " : "+ "} {p.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Custom Partner Input */}
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input
                type="text"
                className="form-input"
                placeholder="Ketik & tambah mitra kustom..."
                value={customPartnerInput}
                onChange={(e) => setCustomPartnerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomPartner();
                  }
                }}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={addCustomPartner}
              >
                + Tambah
              </button>
            </div>

            {/* Selected Partners Badges */}
            {selectedPartners.length > 0 && (
              <div style={{ marginTop: "0.8rem", display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center" }}>
                <span style={{ fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>Terpilih ({selectedPartners.length}):</span>
                {selectedPartners.map((name) => (
                  <span
                    key={name}
                    style={{
                      background: "var(--color-primary)",
                      color: "#fff",
                      padding: "0.2rem 0.6rem",
                      borderRadius: "12px",
                      fontSize: "0.8rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem",
                    }}
                  >
                    {name}
                    <button
                      type="button"
                      onClick={() => togglePartner(name)}
                      style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontWeight: "bold", padding: 0, lineHeight: 1 }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Cover / Poster Kegiatan */}
          <div className="form-group">
            <label className="form-label">Poster / Banner Kegiatan (opsional)</label>
            <label className="form-file-upload" htmlFor="cover-image-input">
              {coverPreview ? (
                <img
                  src={coverPreview}
                  alt="Preview Poster"
                  className="form-file-preview"
                />
              ) : (
                <>
                  <div className="form-file-upload-icon">🖼️</div>
                  <p className="form-file-upload-text">Ketuk untuk upload poster kegiatan</p>
                  <p className="form-file-upload-subtext">Rasio 16:9 atau poster tegak</p>
                </>
              )}
            </label>
            {coverPreview && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: "0.5rem" }}
                onClick={() => {
                  setCoverFile(null);
                  setCoverPreview("");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              >
                Hapus gambar
              </button>
            )}
            <input
              id="cover-image-input"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverChange}
              style={{ display: "none" }}
            />
          </div>

          {/* Deskripsi Kegiatan */}
          <div className="form-group">
            <label className="form-label" htmlFor="event-description">
              Keterangan / Deskripsi Kegiatan
            </label>
            <textarea
              id="event-description"
              className="form-textarea"
              placeholder="Jelaskan mengenai agenda kegiatan, syarat kepesertaan, atau informasi penting lainnya..."
              rows={6}
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <div className="spinner" /> Mengirim Posting Kegiatan...
              </>
            ) : (
              "Posting Jadwal Kegiatan"
            )}
          </button>
        </form>
      )}

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}
    </div>
  );
}
