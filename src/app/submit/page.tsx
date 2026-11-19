"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { cleanExcerpt, splitSources } from "@/lib/utils";
import { RichEditor } from "@/components/RichEditor";
import { compressImageToBase64, uploadToCloudHost } from "@/lib/imageUpload";

interface MyArticleItem {
  id: string;
  title: string;
  slug: string;
  author?: string;
  editor?: string;
  category: string;
  body: string;
  source?: string;
  coverImage?: string;
  keywords?: string[];
  status: "pending" | "published" | "needs_revision" | "rejected";
  revisionNote?: string;
  submittedAt?: { seconds: number };
}

interface MyEventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  status: "pending" | "published" | "rejected";
}

const DRAFT_STORAGE_KEY = "maharakyat_article_draft";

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

export default function SubmitPage() {
  const { profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [submitType, setSubmitType] = useState<"article" | "event" | "mine">("article");

  // Common & Article states
  const [author, setAuthor] = useState("");
  const [editorName, setEditorName] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [body, setBody] = useState("");
  const [editorResetKey, setEditorResetKey] = useState(0);
  const [source, setSource] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [draftSavedAt, setDraftSavedAt] = useState<string>("");
  const [draftLoaded, setDraftLoaded] = useState(false);

  // Edit existing article state ("Tulisan Saya" -> Revisi / Pending)
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [editingRevisionNote, setEditingRevisionNote] = useState<string>("");
  const [existingCoverUrl, setExistingCoverUrl] = useState<string>("");

  // "Tulisan Saya" state
  const [myArticles, setMyArticles] = useState<MyArticleItem[]>([]);
  const [myEvents, setMyEvents] = useState<MyEventItem[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [mineAuthorFilter, setMineAuthorFilter] = useState<string>("Semua");

  // Daftar nama penulis & editor yang sudah terdaftar di database
  const [knownAuthors, setKnownAuthors] = useState<string[]>([]);
  const [knownEditors, setKnownEditors] = useState<string[]>([]);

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
  }, [profile, author]);

  // Buka tab dari query ?tab=mine
  useEffect(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "mine" || tab === "event" || tab === "article") {
        setSubmitType(tab);
      }
    }
  }, []);

  // Load draft otomatis dari localStorage saat pertama buka halaman
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.title) setTitle(parsed.title);
        if (parsed.editorName) setEditorName(parsed.editorName);
        if (parsed.category) setCategory(parsed.category);
        if (parsed.body) {
          setBody(parsed.body);
          setEditorResetKey((k) => k + 1);
        }
        if (parsed.source) setSource(parsed.source);
        if (Array.isArray(parsed.keywords)) setKeywords(parsed.keywords);
        if (parsed.savedAt) setDraftSavedAt(parsed.savedAt);
      }
    } catch {
      // ignore corrupted draft
    } finally {
      setDraftLoaded(true);
    }
  }, []);

  // Simpan draft otomatis ke localStorage saat mengetik (kecuali sedang mode edit revisi)
  useEffect(() => {
    if (!draftLoaded || editingArticleId || submitType !== "article") return;
    const isEmpty = !title.trim() && !editorName.trim() && !category && !body.trim() && !source.trim() && keywords.length === 0;
    const timer = setTimeout(() => {
      try {
        if (isEmpty) {
          localStorage.removeItem(DRAFT_STORAGE_KEY);
          setDraftSavedAt("");
        } else {
          const savedAt = new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          });
          localStorage.setItem(
            DRAFT_STORAGE_KEY,
            JSON.stringify({ title, editorName, category, body, source, keywords, savedAt })
          );
          setDraftSavedAt(savedAt);
        }
      } catch {
        // ignore quota errors
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [title, editorName, category, body, source, keywords, draftLoaded, editingArticleId, submitType]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch { }
    setTitle("");
    setEditorName("");
    setCategory("");
    setBody("");
    setEditorResetKey((k) => k + 1);
    setSource("");
    setCoverFile(null);
    setCoverPreview("");
    setExistingCoverUrl("");
    setKeywords([]);
    setKeywordInput("");
    setDraftSavedAt("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Ambil daftar kiriman milik user yang login ("Tulisan Saya")
  const fetchMySubmissions = async (uid: string) => {
    setLoadingMine(true);
    try {
      const qArt = query(collection(db, "articles"), where("authorUid", "==", uid));
      const snapArt = await getDocs(qArt);
      const artList = snapArt.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as MyArticleItem[];
      artList.sort((a, b) => (b.submittedAt?.seconds || 0) - (a.submittedAt?.seconds || 0));
      setMyArticles(artList);

      const qEv = query(collection(db, "events"), where("authorUid", "==", uid));
      const snapEv = await getDocs(qEv);
      const evList = snapEv.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as MyEventItem[];
      setMyEvents(evList);
    } catch (err) {
      console.error("Error fetching user submissions:", err);
    } finally {
      setLoadingMine(false);
    }
  };

  useEffect(() => {
    if (profile?.uid) {
      fetchMySubmissions(profile.uid);
    } else {
      setMyArticles([]);
      setMyEvents([]);
    }
  }, [profile?.uid]);

  const startEditMyArticle = (art: MyArticleItem) => {
    setEditingArticleId(art.id);
    setEditingRevisionNote(art.revisionNote || "");
    if (art.author) setAuthor(art.author);
    setEditorName(art.editor || "");
    setTitle(art.title);
    setCategory(art.category);
    setBody(art.body);
    setEditorResetKey((k) => k + 1);
    setSource(splitSources(art.source).join("\n"));
    setKeywords(art.keywords || []);
    setCoverFile(null);
    setExistingCoverUrl(art.coverImage || "");
    setCoverPreview(art.coverImage || "");
    setSubmitType("article");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEditMyArticle = () => {
    setEditingArticleId(null);
    setEditingRevisionNote("");
    setExistingCoverUrl("");
    clearDraft();
  };

  // Fetch partners list & daftar nama penulis/editor dari database
  useEffect(() => {
    async function fetchPartnersAndAuthors() {
      try {
        const [partnerSnap, artSnap] = await Promise.all([
          getDocs(collection(db, "collaborations")),
          getDocs(collection(db, "articles")),
        ]);
        const list = partnerSnap.docs.map((d) => ({ id: d.id, name: d.data().name as string }));
        setPartnersList(list);

        const authorMap = new Map<string, string>();
        const editorMap = new Map<string, string>();
        artSnap.docs.forEach((d) => {
          const data = d.data();
          const a = typeof data.author === "string" ? data.author.trim() : "";
          const ed = typeof data.editor === "string" ? data.editor.trim() : "";
          if (a && !authorMap.has(a.toLowerCase())) authorMap.set(a.toLowerCase(), a);
          if (ed && !editorMap.has(ed.toLowerCase())) editorMap.set(ed.toLowerCase(), ed);
        });
        setKnownAuthors(Array.from(authorMap.values()).sort((x, y) => x.localeCompare(y, "id")));
        setKnownEditors(Array.from(editorMap.values()).sort((x, y) => x.localeCompare(y, "id")));
      } catch (err) {
        console.error("Error fetching partners/authors:", err);
      }
    }
    fetchPartnersAndAuthors();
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

  // Submit Article (Baru atau Kirim Ulang Revisi)
  const handleSubmitArticle = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!author.trim() || !title.trim() || !category || !body.trim()) {
      showToast("Mohon lengkapi nama penulis, judul, kategori, dan isi artikel.", "error");
      return;
    }

    setSubmitting(true);

    try {
      let coverImageURL = editingArticleId ? existingCoverUrl : "";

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
      } else if (!coverPreview) {
        coverImageURL = "";
      }

      const cleanedKeywords = keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);

      if (editingArticleId) {
        await updateDoc(doc(db, "articles", editingArticleId), {
          title: title.trim(),
          excerpt: cleanExcerpt(body),
          body: body.trim(),
          author: author.trim(),
          editor: editorName.trim(),
          category,
          coverImage: coverImageURL,
          source: source.trim(),
          keywords: cleanedKeywords,
          status: "pending",
        });

        showToast(
          "Perbaikan artikel berhasil dikirim ulang ke Redaksi!",
          "success"
        );
        setEditingArticleId(null);
        setEditingRevisionNote("");
        setExistingCoverUrl("");
      } else {
        const slug = slugify(title) + "-" + Date.now().toString(36);

        await addDoc(collection(db, "articles"), {
          title: title.trim(),
          slug,
          excerpt: cleanExcerpt(body),
          body: body.trim(),
          author: author.trim(),
          editor: editorName.trim(),
          authorUid: profile?.uid || "",
          category,
          coverImage: coverImageURL,
          source: source.trim(),
          keywords: cleanedKeywords,
          status: "pending",
          submittedAt: Timestamp.now(),
          publishedAt: null,
        });

        showToast(
          "Artikel kamu berhasil dikirim! Redaksi akan meninjau sebelum dipublikasikan.",
          "success"
        );
      }

      clearDraft();
      if (author.trim()) {
        setKnownAuthors((prev) =>
          prev.some((a) => a.toLowerCase() === author.trim().toLowerCase())
            ? prev
            : [...prev, author.trim()].sort((x, y) => x.localeCompare(y, "id"))
        );
      }
      if (profile?.uid) fetchMySubmissions(profile.uid);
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
      if (profile?.uid) fetchMySubmissions(profile.uid);
    } catch (error) {
      console.error("Error submitting event:", error);
      showToast("Gagal mengirim postingan kegiatan. Coba lagi.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const revisionCount = myArticles.filter((a) => a.status === "needs_revision").length;

  return (
    <div className="submit-page animate-fade-in">
      <div className="submit-header">
        <h1>Kirim Tulisan atau Jadwal Kegiatan</h1>
        <p className="submit-subtitle">
          Bagikan karya, opini, atau posting jadwal kegiatan komunitasmu untuk masyarakat Indonesia.
        </p>
      </div>

      {/* Submit Type Selector Tabs */}
      <div className="submit-type-tabs" style={{ display: "flex", gap: "0.8rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <button
          type="button"
          className={`btn ${submitType === "article" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubmitType("article")}
          style={{ flex: 1, minWidth: "140px" }}
        >
          {editingArticleId ? "Revisi Artikel" : "Tulis Artikel"}
        </button>
        <button
          type="button"
          className={`btn ${submitType === "event" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubmitType("event")}
          style={{ flex: 1, minWidth: "140px" }}
        >
          Posting Jadwal Kegiatan
        </button>
        <button
          type="button"
          className={`btn ${submitType === "mine" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubmitType("mine")}
          style={{ flex: 1, minWidth: "140px", position: "relative" }}
        >
          Tulisan Saya
          {revisionCount > 0 && (
            <span
              style={{
                marginLeft: "0.45rem",
                background: "#f59e0b",
                color: "#111",
                borderRadius: "999px",
                padding: "0.05rem 0.45rem",
                fontSize: "0.72rem",
                fontWeight: 700,
              }}
              title={`${revisionCount} naskah perlu revisi`}
            >
              {revisionCount} Revisi
            </span>
          )}
        </button>
      </div>

      {submitType === "article" ? (
        /* FORM ARTIKEL */
        <form onSubmit={handleSubmitArticle} className="submit-form">
          {/* Banner Mode Revisi / Edit */}
          {editingArticleId ? (
            <div
              style={{
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.4)",
                borderRadius: "var(--radius-md)",
                padding: "1rem 1.2rem",
                marginBottom: "1.2rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.8rem", flexWrap: "wrap" }}>
                <strong style={{ color: "#fbbf24", fontSize: "0.95rem" }}>
                  ✏️ Mode Perbaikan / Revisi Naskah
                </strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={cancelEditMyArticle}
                >
                  Batal Edit
                </button>
              </div>
              {editingRevisionNote && (
                <p style={{ margin: "0.5rem 0 0", fontSize: "0.88rem", color: "var(--color-text)", whiteSpace: "pre-wrap" }}>
                  <strong>Catatan Redaksi:</strong> {editingRevisionNote}
                </p>
              )}
            </div>
          ) : (
            draftSavedAt && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "var(--color-bg-elevated)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-sm)",
                  padding: "0.5rem 0.85rem",
                  marginBottom: "1rem",
                  fontSize: "0.8rem",
                  color: "var(--color-text-secondary)",
                }}
              >
                <span>💾 Draft tersimpan otomatis ({draftSavedAt})</span>
                <button
                  type="button"
                  onClick={clearDraft}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--color-primary-light)",
                    cursor: "pointer",
                    fontSize: "0.8rem",
                    textDecoration: "underline",
                  }}
                >
                  Bersihkan Draft
                </button>
              </div>
            )
          )}

          {/* Penulis & Editor (2 Kolom) */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "1rem",
            }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="author">
                Nama Penulis / Kontributor
              </label>
              <input
                id="author"
                type="text"
                list="known-authors-list"
                className="form-input"
                placeholder="Ketik atau pilih nama penulis..."
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                required
              />
              <datalist id="known-authors-list">
                {knownAuthors.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              {knownAuthors.length > 0 && (
                <div style={{ marginTop: "0.45rem", display: "flex", flexWrap: "wrap", gap: "0.35rem", alignItems: "center" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                    Penulis terdaftar:
                  </span>
                  {knownAuthors.map((name) => {
                    const active = author.trim().toLowerCase() === name.toLowerCase();
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setAuthor(name)}
                        className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                        style={{ padding: "0.18rem 0.55rem", fontSize: "0.75rem", borderRadius: "999px" }}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="editor-name">
                Nama Editor / Penyunting (Opsional)
              </label>
              <input
                id="editor-name"
                type="text"
                list="known-editors-list"
                className="form-input"
                placeholder="Otomatis terisi Redaksi saat terbit..."
                value={editorName}
                onChange={(e) => setEditorName(e.target.value)}
              />
              <datalist id="known-editors-list">
                {knownEditors.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <p className="form-hint" style={{ marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                Kosongkan jika belum ada; otomatis diisi nama pengurus Redaksi yang menyetujui.
              </p>
            </div>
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
              Sumber / Referensi (opsional)
            </label>
            <p style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", margin: "0 0 0.4rem" }}>
              Tekan <strong>Enter</strong> untuk memisahkan tiap sumber ke baris baru.
            </p>
            <textarea
              id="source"
              className="form-textarea"
              rows={4}
              style={{ minHeight: "110px" }}
              placeholder={"Tulis satu sumber per baris, misal:\nUndang-Undang Nomor 27 Tahun 2022\nhttps://peraturan.bpk.go.id/..."}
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
                <div className="spinner" /> {editingArticleId ? "Menyimpan Perbaikan..." : "Mengirim Artikel..."}
              </>
            ) : editingArticleId ? (
              "Kirim Ulang Perbaikan Artikel"
            ) : (
              "Kirim Artikel"
            )}
          </button>
        </form>
      ) : submitType === "event" ? (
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
      ) : (
        /* TULISAN SAYA */
        <div className="my-submissions-panel">
          {!profile ? (
            <div
              style={{
                background: "var(--color-bg-card)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-md)",
                padding: "2rem",
                textAlign: "center",
              }}
            >
              <h3 style={{ marginTop: 0 }}>Pantau Status Kiriman Kamu</h3>
              <p style={{ color: "var(--color-text-secondary)", fontSize: "0.92rem", maxWidth: "480px", margin: "0.5rem auto 1.2rem" }}>
                Masuk dengan akun Google untuk melihat status artikel dan jadwal kegiatan yang kamu kirimkan, membaca catatan revisi dari Redaksi, serta memperbaiki naskah.
              </p>
              <a href="/login" className="btn btn-primary">
                Masuk dengan Google
              </a>
            </div>
          ) : loadingMine ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              <div className="spinner" style={{ margin: "0 auto" }} />
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.8rem" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.6rem", marginBottom: "0.8rem" }}>
                  <h2 style={{ fontSize: "1.15rem", margin: 0 }}>
                    Artikel Saya ({myArticles.length})
                  </h2>
                  {Array.from(new Set(myArticles.map((a) => (a.author || "").trim()).filter(Boolean))).length > 1 && (
                    <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>Filter Penulis:</span>
                      {["Semua", ...Array.from(new Set(myArticles.map((a) => (a.author || "").trim()).filter(Boolean)))].map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setMineAuthorFilter(name)}
                          className={`btn btn-sm ${mineAuthorFilter === name ? "btn-primary" : "btn-secondary"}`}
                          style={{ padding: "0.2rem 0.6rem", fontSize: "0.76rem", borderRadius: "999px" }}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {myArticles.length === 0 ? (
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                    Kamu belum mengirim artikel dengan akun ini.
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                    {myArticles
                      .filter((art) => mineAuthorFilter === "Semua" || (art.author || "").trim() === mineAuthorFilter)
                      .map((art) => {
                      const statusLabel =
                        art.status === "published"
                          ? "Terbit"
                          : art.status === "needs_revision"
                            ? "Perlu Revisi"
                            : art.status === "rejected"
                              ? "Ditolak"
                              : "Menunggu Ditinjau";
                      const statusClass =
                        art.status === "published"
                          ? "status-published"
                          : art.status === "needs_revision"
                            ? "status-revision"
                            : art.status === "rejected"
                              ? "status-rejected"
                              : "status-pending";

                      return (
                        <div
                          key={art.id}
                          style={{
                            background: "var(--color-bg-card)",
                            border: "1px solid var(--color-border)",
                            borderRadius: "var(--radius-md)",
                            padding: "1.1rem 1.2rem",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.6rem",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.8rem", flexWrap: "wrap" }}>
                            <div>
                              <span className={`status-badge ${statusClass}`} style={{ marginBottom: "0.35rem", display: "inline-block" }}>
                                {statusLabel}
                              </span>
                              <h3 style={{ margin: "0.15rem 0", fontSize: "1.05rem" }}>{art.title}</h3>
                              <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
                                {art.author ? `Penulis: ${art.author} • ` : ""}
                                Kategori: {art.category}
                                {art.submittedAt
                                  ? ` • Dikirim ${new Date(art.submittedAt.seconds * 1000).toLocaleDateString("id-ID", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  })}`
                                  : ""}
                              </span>
                            </div>

                            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                              {art.status === "published" && (
                                <a href={`/artikel/${art.slug}`} className="btn btn-secondary btn-sm">
                                  Lihat Artikel ↗
                                </a>
                              )}
                              {(art.status === "needs_revision" || art.status === "pending") && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => startEditMyArticle(art)}
                                >
                                  {art.status === "needs_revision" ? "✏️ Perbaiki & Kirim Ulang" : "Edit Naskah"}
                                </button>
                              )}
                            </div>
                          </div>

                          {art.revisionNote && (
                            <div
                              style={{
                                background: "rgba(245, 158, 11, 0.1)",
                                border: "1px solid rgba(245, 158, 11, 0.35)",
                                borderRadius: "var(--radius-sm)",
                                padding: "0.75rem 0.95rem",
                                fontSize: "0.86rem",
                              }}
                            >
                              <strong style={{ color: "#fbbf24", display: "block", marginBottom: "0.25rem" }}>
                                Catatan Revisi dari Redaksi:
                              </strong>
                              <p style={{ margin: 0, color: "var(--color-text)", whiteSpace: "pre-wrap" }}>
                                {art.revisionNote}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {myEvents.length > 0 && (
                <div>
                  <h2 style={{ fontSize: "1.15rem", marginBottom: "0.8rem" }}>
                    Jadwal Kegiatan Saya ({myEvents.length})
                  </h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {myEvents.map((ev) => (
                      <div
                        key={ev.id}
                        style={{
                          background: "var(--color-bg-card)",
                          border: "1px solid var(--color-border)",
                          borderRadius: "var(--radius-md)",
                          padding: "0.95rem 1.2rem",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "0.8rem",
                          flexWrap: "wrap",
                        }}
                      >
                        <div>
                          <h4 style={{ margin: "0 0 0.2rem", fontSize: "0.98rem" }}>{ev.title}</h4>
                          <span style={{ fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>
                            {ev.date} • {ev.time} • {ev.location}
                          </span>
                        </div>
                        <span
                          className={`status-badge ${ev.status === "published" ? "status-published" : "status-pending"
                            }`}
                        >
                          {ev.status === "published" ? "Terbit" : "Menunggu Ditinjau"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}
    </div>
  );
}
