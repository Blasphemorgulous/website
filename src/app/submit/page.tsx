"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { cleanExcerpt } from "@/lib/utils";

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
        const MAX_WIDTH = 800;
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
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

async function uploadToImgBB(base64Data: string): Promise<string> {
  try {
    const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, "");
    const formData = new FormData();
    formData.append("image", cleanBase64);

    const res = await fetch("https://api.imgbb.com/1/upload?key=70f3f2d2b5ff8544b82d3345e6912304", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    if (data && data.data && data.data.url) {
      return data.data.url; // Returns direct permanent https://i.ibb.co/.../cover.jpg
    }
  } catch (err) {
    console.warn("ImgBB upload error:", err);
  }
  return base64Data; // Fallback to base64 if network error
}

export default function SubmitPage() {
  const { profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const [author, setAuthor] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [body, setBody] = useState("");
  const [source, setSource] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  // Autofill author name from Google profile if logged in
  useEffect(() => {
    if (profile?.name && !author) {
      setAuthor(profile.name);
    }
  }, [profile]);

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

  const insertFormat = (prefix: string, suffix: string = "") => {
    const textarea = bodyRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = body.substring(start, end) || "teks";
    const replacement = `${prefix}${selectedText}${suffix}`;

    const newBody = body.substring(0, start) + replacement + body.substring(end);
    setBody(newBody);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selectedText.length
      );
    }, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
          coverImageURL = await uploadToImgBB(compressed);
        } catch (imgError) {
          console.warn("Error processing cover image:", imgError);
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
        tags: [],
        status: "pending",
        submittedAt: Timestamp.now(),
        publishedAt: null,
      });

      showToast("Artikel berhasil dikirim! Menunggu tinjauan editor.", "success");
      setTitle("");
      setCategory("");
      setBody("");
      setSource("");
      setCoverFile(null);
      setCoverPreview("");
    } catch (error: unknown) {
      console.error("Error submitting article:", error);
      const errMsg = error instanceof Error ? error.message : "Silakan coba lagi.";
      showToast(`Gagal mengirim artikel: ${errMsg}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-page animate-fade-in">
      <h1>Tulis Artikel</h1>
      <p className="form-subtitle">
        Kirim artikelmu untuk ditinjau oleh tim redaksi Maharakyat. Tidak perlu daftar akun.
      </p>

      <form onSubmit={handleSubmit}>
        {/* Nama Penulis */}
        <div className="form-group">
          <label className="form-label" htmlFor="author">
            Nama Penulis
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
          <label className="form-label" htmlFor="body">
            Isi Artikel
          </label>

          {/* Insite Formatting Toolbar */}
          <div className="editor-toolbar">
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("**", "**")}
              title="Tebal (Bold)"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("*", "*")}
              title="Miring (Italic)"
            >
              <em>I</em>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("\n\n## ", "\n")}
              title="Judul Sub-Bab (H2)"
            >
              H2
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("\n\n### ", "\n")}
              title="Sub-Judul (H3)"
            >
              H3
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("\n\n> ", "\n")}
              title="Kutipan (Quote)"
            >
              Quote
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("\n\n- ", "\n- ")}
              title="Daftar Poin (List)"
            >
              List
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => insertFormat("[", "](https://)")}
              title="Tautan Link"
            >
              Link
            </button>
          </div>

          <textarea
            id="body"
            ref={bodyRef}
            className="form-textarea"
            placeholder="Tulis isi artikelmu di sini..."
            rows={12}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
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
              <div className="spinner" /> Mengirim...
            </>
          ) : (
            "Kirim Artikel"
          )}
        </button>
      </form>

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}
    </div>
  );
}
