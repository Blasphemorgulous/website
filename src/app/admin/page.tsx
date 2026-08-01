"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";

type ArticleStatus = "pending" | "published" | "needs_revision" | "rejected";

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  author: string;
  category: string;
  status: ArticleStatus;
  submittedAt: { seconds: number };
}

interface Collaborator {
  id: string;
  name: string;
  logoUrl: string;
}

interface EventAdminItem {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  gmapsUrl?: string;
  partnerName?: string;
  description: string;
  coverImage?: string;
  author: string;
  status: "pending" | "published" | "rejected";
  createdAt?: { seconds: number };
}

const STATUS_LABELS: Record<ArticleStatus, string> = {
  pending: "Menunggu",
  published: "Terbit",
  needs_revision: "Revisi",
  rejected: "Ditolak",
};

const STATUS_CLASSES: Record<ArticleStatus, string> = {
  pending: "status-pending",
  published: "status-published",
  needs_revision: "status-revision",
  rejected: "status-rejected",
};

function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = document.createElement("img");
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 400;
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
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  const [section, setSection] = useState<"articles" | "collaborations" | "events">("articles");
  const [articles, setArticles] = useState<Article[]>([]);
  const [eventsList, setEventsList] = useState<EventAdminItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [activeTab, setActiveTab] = useState<ArticleStatus>("pending");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Collaborations state
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [collabName, setCollabName] = useState("");
  const [collabFile, setCollabFile] = useState<File | null>(null);
  const [collabPreview, setCollabPreview] = useState("");
  const [addingCollab, setAddingCollab] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  useEffect(() => {
    if (!loading && (!user || profile?.role !== "editor")) {
      router.push("/");
    }
  }, [user, profile, loading, router]);

  const fetchArticles = async () => {
    setFetching(true);
    try {
      const q = query(
        collection(db, "articles"),
        where("status", "==", activeTab),
        orderBy("submittedAt", "desc")
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Article[];
      setArticles(data);
    } catch (error) {
      console.error("Error fetching articles:", error);
    } finally {
      setFetching(false);
    }
  };

  const fetchCollaborators = async () => {
    setFetching(true);
    try {
      const q = query(collection(db, "collaborations"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Collaborator[];
      setCollaborators(data);
    } catch (error) {
      console.error("Error fetching collaborators:", error);
    } finally {
      setFetching(false);
    }
  };

  const fetchEvents = async () => {
    setFetching(true);
    try {
      const snap = await getDocs(collection(db, "events"));
      const data = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as EventAdminItem[];
      data.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      setEventsList(data);
    } catch (error) {
      console.error("Error fetching events:", error);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (profile?.role !== "editor") return;
    if (section === "articles") {
      fetchArticles();
    } else if (section === "collaborations") {
      fetchCollaborators();
    } else if (section === "events") {
      fetchEvents();
    }
  }, [activeTab, profile, section]);

  const showToast = (message: string, type: string) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const [ghTokenInput, setGhTokenInput] = useState("");
  const [showTokenModal, setShowTokenModal] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("github_pat");
    if (saved) setGhTokenInput(saved);
  }, []);

  const saveToken = () => {
    if (ghTokenInput.trim()) {
      localStorage.setItem("github_pat", ghTokenInput.trim());
      showToast("Token GitHub Auto-Deploy berhasil disimpan!", "success");
      setShowTokenModal(false);
    } else {
      localStorage.removeItem("github_pat");
      showToast("Token GitHub dihapus.", "info");
      setShowTokenModal(false);
    }
  };

  const triggerAutoDeploy = async () => {
    try {
      const token = process.env.NEXT_PUBLIC_GITHUB_PAT || localStorage.getItem("github_pat");
      if (token) {
        const res = await fetch(
          "https://api.github.com/repos/Blasphemorgulous/website/dispatches",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ event_type: "article_published" }),
          }
        );
        if (res.ok) {
          showToast("Sinyal Auto-Deploy terkirim ke GitHub! Metadata WA sedang diperbarui di background (~35 detik).", "success");
        } else {
          showToast("Gagal mengirim sinyal ke GitHub. Cek token GitHub kamu di settings.", "error");
        }
      } else {
        showToast("Token GitHub belum dipasang! Klik Token GitHub untuk memasang token auto-deploy.", "error");
        setShowTokenModal(true);
      }
    } catch (err) {
      console.error("Auto deploy trigger error:", err);
    }
  };

  const updateStatus = async (articleId: string, newStatus: ArticleStatus) => {
    try {
      const articleRef = doc(db, "articles", articleId);
      const updateData: Record<string, unknown> = { status: newStatus };

      if (newStatus === "published") {
        updateData.publishedAt = Timestamp.now();
      }

      await updateDoc(articleRef, updateData);
      setArticles((prev) => prev.filter((a) => a.id !== articleId));

      if (newStatus === "published") {
        triggerAutoDeploy();
        showToast(
          "Artikel diterbitkan! Auto-deploy metadata WA ke Firebase sedang berjalan (~30-40 detik).",
          "success"
        );
      } else {
        showToast(
          `Artikel berhasil diubah ke status: ${STATUS_LABELS[newStatus]}`,
          "success"
        );
      }
    } catch (error) {
      console.error("Error updating status:", error);
      showToast("Gagal mengubah status artikel.", "error");
    }
  };

  const deleteArticle = async (articleId: string) => {
    if (!window.confirm("Yakin mau hapus artikel ini? Tidak bisa dikembalikan.")) return;
    try {
      await deleteDoc(doc(db, "articles", articleId));
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      showToast("Artikel berhasil dihapus.", "success");
    } catch (error) {
      console.error("Error deleting article:", error);
      showToast("Gagal menghapus artikel.", "error");
    }
  };

  const handleApproveEvent = async (eventId: string) => {
    try {
      await updateDoc(doc(db, "events", eventId), {
        status: "published",
      });
      setEventsList((prev) =>
        prev.map((ev) => (ev.id === eventId ? { ...ev, status: "published" } : ev))
      );
      showToast("Jadwal Kegiatan berhasil diterbitkan!", "success");
      triggerAutoDeploy();
    } catch (err) {
      console.error("Error approving event:", err);
      showToast("Gagal menerbitkan kegiatan.", "error");
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!window.confirm("Hapus jadwal kegiatan ini?")) return;
    try {
      await deleteDoc(doc(db, "events", eventId));
      setEventsList((prev) => prev.filter((ev) => ev.id !== eventId));
      showToast("Jadwal Kegiatan berhasil dihapus.", "success");
    } catch (err) {
      console.error("Error deleting event:", err);
      showToast("Gagal menghapus kegiatan.", "error");
    }
  };

  // Add collaborator
  const handleAddCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collabName.trim()) {
      showToast("Mohon isi nama mitra / kolaborator.", "error");
      return;
    }

    setAddingCollab(true);

    try {
      let logoUrl = "";
      if (collabFile) {
        logoUrl = await compressImageToBase64(collabFile);
      }

      const docRef = await addDoc(collection(db, "collaborations"), {
        name: collabName.trim(),
        logoUrl,
        createdAt: Timestamp.now(),
      });

      setCollaborators((prev) => [
        { id: docRef.id, name: collabName.trim(), logoUrl },
        ...prev,
      ]);

      showToast("Mitra kolaborasi berhasil ditambahkan!", "success");
      setCollabName("");
      setCollabFile(null);
      setCollabPreview("");
    } catch (err) {
      console.error("Error adding collaborator:", err);
      showToast("Gagal menambahkan mitra kolaborasi.", "error");
    } finally {
      setAddingCollab(false);
    }
  };

  const handleDeleteCollaborator = async (id: string) => {
    if (!window.confirm("Hapus mitra kolaborasi ini?")) return;
    try {
      await deleteDoc(doc(db, "collaborations", id));
      setCollaborators((prev) => prev.filter((c) => c.id !== id));
      showToast("Mitra kolaborasi berhasil dihapus.", "success");
    } catch (err) {
      console.error("Error deleting collaborator:", err);
      showToast("Gagal menghapus mitra.", "error");
    }
  };

  const handleCollabLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCollabFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setCollabPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const formatDate = (timestamp: { seconds: number }) => {
    if (!timestamp) return "";
    return new Date(timestamp.seconds * 1000).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  if (loading || profile?.role !== "editor") {
    return (
      <div className="loading-page">
        <div className="spinner" />
      </div>
    );
  }

  const tabs: ArticleStatus[] = [
    "pending",
    "published",
    "needs_revision",
    "rejected",
  ];

  return (
    <div className="admin-page animate-fade-in">
      <h1>Panel Redaksi</h1>
      <p className="admin-subtitle">
        Kelola artikel, jadwal kegiatan, dan mitra kolaborasi Maharakyat.
      </p>

      {/* Main Section Selector */}
      <div className="admin-section-selector" style={{ marginBottom: "1.5rem" }}>
        <button
          className={`btn ${section === "articles" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("articles")}
          style={{ marginRight: "0.5rem" }}
        >
          Kelola Artikel
        </button>
        <button
          className={`btn ${section === "events" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("events")}
          style={{ marginRight: "0.5rem" }}
        >
          Kelola Kegiatan
        </button>
        <button
          className={`btn ${section === "collaborations" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("collaborations")}
          style={{ marginRight: "0.5rem" }}
        >
          Mitra &amp; Kolaborasi
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => setShowTokenModal(true)}
          style={{ marginRight: "0.5rem" }}
          title="Pengaturan Token GitHub Auto-Deploy"
        >
          Token GitHub
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => triggerAutoDeploy()}
          title="Paksa update metadata WhatsApp di Firebase untuk semua artikel terbaru"
        >
          Sync Metadata WA
        </button>
      </div>

      {section === "articles" ? (
        <>
          <div className="admin-tabs">
            {tabs.map((tab) => (
              <button
                key={tab}
                className={`admin-tab ${activeTab === tab ? "active" : ""}`}
                onClick={() => setActiveTab(tab)}
              >
                {STATUS_LABELS[tab]}
              </button>
            ))}
          </div>

          {fetching ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              <div className="spinner" style={{ margin: "0 auto" }} />
            </div>
          ) : articles.length === 0 ? (
            <div className="admin-empty">
              <p>Tidak ada artikel dalam status ini.</p>
            </div>
          ) : (
            <div className="admin-article-list">
              {articles.map((article) => (
                <div key={article.id} className="admin-article-item">
                  <div className="admin-article-content">
                    <h3 className="admin-article-title">{article.title}</h3>
                    <div className="admin-article-meta">
                      <span>{article.author}</span>
                      <span>•</span>
                      <span>{article.category}</span>
                      <span>•</span>
                      <span>{formatDate(article.submittedAt)}</span>
                      <span className={`status-badge ${STATUS_CLASSES[article.status]}`}>
                        {STATUS_LABELS[article.status]}
                      </span>
                    </div>

                    {expandedId === article.id && (
                      <div
                        style={{
                          marginTop: "1rem",
                          padding: "1rem",
                          background: "var(--color-bg-elevated)",
                          borderRadius: "var(--radius-md)",
                          fontSize: "0.9rem",
                          lineHeight: "1.7",
                          color: "var(--color-text-secondary)",
                          maxHeight: "300px",
                          overflowY: "auto",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {article.body}
                      </div>
                    )}
                  </div>

                  <div className="admin-article-actions">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setExpandedId(
                          expandedId === article.id ? null : article.id
                        )
                      }
                    >
                      {expandedId === article.id ? "Tutup" : "Preview"}
                    </button>
                    {activeTab === "pending" && (
                      <>
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => updateStatus(article.id, "published")}
                        >
                          Terbitkan
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            updateStatus(article.id, "needs_revision")
                          }
                        >
                          Revisi
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => updateStatus(article.id, "rejected")}
                        >
                          Tolak
                        </button>
                      </>
                    )}
                    {activeTab === "needs_revision" && (
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() => updateStatus(article.id, "published")}
                      >
                        Terbitkan
                      </button>
                    )}
                    {activeTab === "rejected" && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateStatus(article.id, "pending")}
                      >
                        Kembalikan
                      </button>
                    )}
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => deleteArticle(article.id)}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : section === "events" ? (
        /* KELOLA KEGIATAN PANEL */
        <div className="admin-events-panel">
          <h2>Daftar Posting Jadwal Kegiatan</h2>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            Tinjau dan terbitkan jadwal kegiatan komunitas untuk ditayangkan di halaman utama.
          </p>

          {fetching ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              <div className="spinner" style={{ margin: "0 auto" }} />
            </div>
          ) : eventsList.length === 0 ? (
            <div className="admin-empty">
              <p>Belum ada postingan kegiatan yang dikirim.</p>
            </div>
          ) : (
            <div className="admin-events-list" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {eventsList.map((ev) => (
                <div
                  key={ev.id}
                  style={{
                    background: "var(--color-bg-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "var(--radius-md)",
                    padding: "1.2rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.8rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem" }}>
                    <div>
                      <span
                        className={`admin-status-badge ${
                          ev.status === "published" ? "status-published" : "status-pending"
                        }`}
                        style={{ marginBottom: "0.4rem", display: "inline-block" }}
                      >
                        {ev.status === "published" ? "Terbit" : "Menunggu Ditinjau"}
                      </span>
                      <h3 style={{ fontSize: "1.1rem", margin: "0.2rem 0", color: "var(--color-text)" }}>
                        {ev.title}
                      </h3>
                      <p style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)" }}>
                        Tanggal: {ev.date} | Waktu: {ev.time} | Lokasi: {ev.location}
                        {ev.partnerName && ` | Mitra: ${ev.partnerName}`}
                        {` | Pengirim: ${ev.author}`}
                      </p>
                    </div>

                    {ev.coverImage && (
                      <img
                        src={ev.coverImage}
                        alt={ev.title}
                        style={{ width: 100, height: 60, objectFit: "cover", borderRadius: "var(--radius-sm)" }}
                      />
                    )}
                  </div>

                  <p style={{ fontSize: "0.9rem", color: "var(--color-text)", lineHeight: "1.4" }}>
                    {ev.description}
                  </p>

                  <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                    {ev.status !== "published" && (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleApproveEvent(ev.id)}
                      >
                        Terbitkan Kegiatan
                      </button>
                    )}
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteEvent(ev.id)}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* SECTION: COLLABORATIONS */
        <div className="admin-collaborations-section">
          <form onSubmit={handleAddCollaborator} className="comment-form" style={{ marginBottom: "2rem" }}>
            <h3 style={{ fontSize: "1.1rem", marginBottom: "1rem", color: "var(--color-text)" }}>
              Tambah Mitra / Kolaborator Baru
            </h3>
            <div className="form-group">
              <label className="form-label">Nama Organisasi / Mitra</label>
              <input
                type="text"
                className="form-input"
                placeholder="Nama mitra..."
                value={collabName}
                onChange={(e) => setCollabName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Logo Mitra (opsional)</label>
              <label className="form-file-upload" htmlFor="collab-logo-input" style={{ cursor: "pointer" }}>
                {collabPreview ? (
                  <img
                    src={collabPreview}
                    alt="Preview"
                    style={{ maxHeight: 100, objectFit: "contain" }}
                  />
                ) : (
                  <p className="form-file-upload-text">Ketuk untuk upload logo mitra</p>
                )}
              </label>
              <input
                id="collab-logo-input"
                type="file"
                accept="image/*"
                onChange={handleCollabLogoChange}
                style={{ display: "none" }}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={addingCollab}
              style={{ width: "fit-content" }}
            >
              {addingCollab ? "Menyimpan..." : "Tambah Mitra"}
            </button>
          </form>

          {fetching ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              <div className="spinner" style={{ margin: "0 auto" }} />
            </div>
          ) : collaborators.length === 0 ? (
            <div className="admin-empty">
              <p>Belum ada mitra kolaborasi yang ditambahkan.</p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                gap: "1rem",
              }}
            >
              {collaborators.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: "var(--color-bg-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "var(--radius-md)",
                    padding: "1rem",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "0.5rem",
                    textAlign: "center",
                  }}
                >
                  {c.logoUrl && (
                    <img
                      src={c.logoUrl}
                      alt={c.name}
                      style={{ height: 60, objectFit: "contain" }}
                    />
                  )}
                  <strong style={{ fontSize: "0.95rem", color: "var(--color-text)" }}>{c.name}</strong>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteCollaborator(c.id)}
                    style={{ marginTop: "0.5rem" }}
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showTokenModal && (
        <div className="modal-backdrop" onClick={() => setShowTokenModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px", padding: "1.5rem", borderRadius: "var(--radius-lg)" }}>
            <h3 style={{ marginBottom: "0.5rem" }}>Pengaturan Token GitHub Auto-Deploy</h3>
            <p style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)", marginBottom: "1rem", lineHeight: "1.4" }}>
              Masukkan Personal Access Token (PAT) GitHub sekali saja agar setiap kali kamu menekan Terbitkan, GitHub otomatis mem-build metadata WA dan mengunggahnya ke Firebase Hosting.
            </p>
            <input
              type="password"
              className="form-input"
              placeholder="github_pat_11..."
              value={ghTokenInput}
              onChange={(e) => setGhTokenInput(e.target.value)}
              style={{ marginBottom: "1rem", width: "100%" }}
            />
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setShowTokenModal(false)}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={saveToken}>
                Simpan Token
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}
    </div>
  );
}
