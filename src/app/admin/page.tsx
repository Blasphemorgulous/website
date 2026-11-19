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
import { RichEditor } from "@/components/RichEditor";
import { ArticleBody } from "@/components/ArticleBody";
import { cleanExcerpt, splitSources } from "@/lib/utils";
import { uploadImageFile } from "@/lib/imageUpload";

type ArticleStatus = "pending" | "published" | "needs_revision" | "rejected";

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  author: string;
  editor?: string;
  coverImage?: string;
  category: string;
  status: ArticleStatus;
  keywords?: string[];
  source?: string;
  revisionNote?: string;
  featured?: boolean;
  upvotes?: number;
  downvotes?: number;
  submittedAt: { seconds: number };
}

interface ReportedCommentItem {
  id: string;
  articleSlug: string;
  author: string;
  body: string;
  reports: number;
  createdAt?: { seconds: number };
}

const ARTICLE_CATEGORIES = [
  "Opini", "Analisis", "Berita", "Edukasi", "Budaya",
  "Politik", "Sosial", "Ekonomi", "Teknologi", "Lainnya",
];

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
  notulensi?: string;
  coverImage?: string;
  archived?: boolean;
  attendees?: number;
  articleSlug?: string;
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

  const [section, setSection] = useState<"articles" | "collaborations" | "events" | "comments">("articles");
  const [articles, setArticles] = useState<Article[]>([]);
  const [eventsList, setEventsList] = useState<EventAdminItem[]>([]);
  const [reportedComments, setReportedComments] = useState<ReportedCommentItem[]>([]);
  const [stats, setStats] = useState({
    pendingArticles: 0,
    revisionArticles: 0,
    publishedArticles: 0,
    pendingEvents: 0,
    reportedComments: 0,
    topArticles: [] as { id: string; title: string; slug: string; score: number }[],
  });
  const [fetching, setFetching] = useState(true);
  const [activeTab, setActiveTab] = useState<ArticleStatus>("pending");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Edit Article State (revisi dilakukan langsung oleh redaksi)
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editEditor, setEditEditor] = useState("");
  const [editCoverImage, setEditCoverImage] = useState("");
  const [uploadingEditCover, setUploadingEditCover] = useState(false);
  const [editCategory, setEditCategory] = useState("Opini");
  const [editBody, setEditBody] = useState("");
  const [editSource, setEditSource] = useState("");

  // Edit Event Notulensi State
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editNotulensi, setEditNotulensi] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editEventArticleSlug, setEditEventArticleSlug] = useState("");
  const [publishedArticleOptions, setPublishedArticleOptions] = useState<{ slug: string; title: string }[]>([]);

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

  const fetchDashboardStats = async () => {
    try {
      const [artSnap, evSnap, comSnap] = await Promise.all([
        getDocs(collection(db, "articles")),
        getDocs(collection(db, "events")),
        getDocs(collection(db, "comments")),
      ]);

      let pendingArticles = 0;
      let revisionArticles = 0;
      let publishedArticles = 0;
      const publishedList: { id: string; title: string; slug: string; score: number }[] = [];

      artSnap.docs.forEach((d) => {
        const data = d.data();
        if (data.status === "pending") pendingArticles++;
        else if (data.status === "needs_revision") revisionArticles++;
        else if (data.status === "published") {
          publishedArticles++;
          const score = (data.upvotes || 0) - (data.downvotes || 0);
          publishedList.push({
            id: d.id,
            title: data.title || "",
            slug: data.slug || "",
            score,
          });
        }
      });

      publishedList.sort((a, b) => b.score - a.score);
      setPublishedArticleOptions(
        publishedList.map((a) => ({ slug: a.slug, title: a.title }))
      );

      const pendingEvents = evSnap.docs.filter((d) => d.data().status === "pending").length;
      const repList = comSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as ReportedCommentItem)
        .filter((c) => (c.reports || 0) > 0)
        .sort((a, b) => (b.reports || 0) - (a.reports || 0));

      setReportedComments(repList);
      setStats({
        pendingArticles,
        revisionArticles,
        publishedArticles,
        pendingEvents,
        reportedComments: repList.length,
        topArticles: publishedList.slice(0, 3),
      });
    } catch (err) {
      console.error("Error fetching dashboard stats:", err);
    }
  };

  useEffect(() => {
    if (profile?.role !== "editor") return;
    fetchDashboardStats();
    if (section === "articles") {
      fetchArticles();
    } else if (section === "collaborations") {
      fetchCollaborators();
    } else if (section === "events") {
      fetchEvents();
    } else if (section === "comments") {
      setFetching(false);
    }
  }, [activeTab, profile, section]);

  const showToast = (message: string, type: string) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const updateStatus = async (articleId: string, newStatus: ArticleStatus, revisionNote?: string) => {
    try {
      const articleRef = doc(db, "articles", articleId);
      const updateData: Record<string, unknown> = { status: newStatus };

      if (newStatus === "published") {
        updateData.publishedAt = Timestamp.now();
        updateData.revisionNote = "";
        const targetArt = articles.find((a) => a.id === articleId);
        if (!targetArt?.editor?.trim()) {
          updateData.editor = profile?.name || "Redaksi Maharakyat";
        }
      } else if (typeof revisionNote === "string") {
        updateData.revisionNote = revisionNote.trim();
      }

      await updateDoc(articleRef, updateData);
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      fetchDashboardStats();

      showToast(
        `Artikel berhasil diubah ke status: ${STATUS_LABELS[newStatus]}`,
        "success"
      );
    } catch (error) {
      console.error("Error updating status:", error);
      showToast("Gagal mengubah status artikel.", "error");
    }
  };

  const requestRevisionWithNote = async (article: Article) => {
    const note = window.prompt(
      "Tulis catatan revisi untuk penulis (misal: bagian yang perlu diperbaiki):",
      article.revisionNote || ""
    );
    if (note === null) return;
    await updateStatus(article.id, "needs_revision", note);
  };

  const toggleFeaturedArticle = async (article: Article) => {
    const next = !article.featured;
    try {
      await updateDoc(doc(db, "articles", article.id), { featured: next });
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? { ...a, featured: next } : a))
      );
      showToast(
        next ? "Artikel dijadikan Sorotan Redaksi di Beranda!" : "Status Sorotan dilepas.",
        "success"
      );
    } catch (err) {
      console.error("Toggle featured error:", err);
      showToast("Gagal mengubah status Sorotan.", "error");
    }
  };

  const handleToggleArchiveEvent = async (ev: EventAdminItem) => {
    const nextArchived = !ev.archived;
    try {
      await updateDoc(doc(db, "events", ev.id), {
        archived: nextArchived,
      });
      setEventsList((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, archived: nextArchived } : item))
      );
      showToast(
        nextArchived
          ? "Kegiatan dipindahkan ke tab Arsip & Notulensi."
          : "Kegiatan dikembalikan ke daftar Mendatang.",
        "success"
      );
    } catch (err) {
      console.error("Error archiving event:", err);
      showToast("Gagal mengubah status arsip kegiatan.", "error");
    }
  };

  const handleDismissCommentReport = async (commentId: string) => {
    try {
      await updateDoc(doc(db, "comments", commentId), { reports: 0 });
      setReportedComments((prev) => prev.filter((c) => c.id !== commentId));
      fetchDashboardStats();
      showToast("Laporan komentar diabaikan.", "success");
    } catch (err) {
      console.error("Dismiss report error:", err);
      showToast("Gagal mengabaikan laporan.", "error");
    }
  };

  const handleDeleteReportedComment = async (commentId: string) => {
    if (!window.confirm("Hapus komentar terlapor ini?")) return;
    try {
      await deleteDoc(doc(db, "comments", commentId));
      setReportedComments((prev) => prev.filter((c) => c.id !== commentId));
      fetchDashboardStats();
      showToast("Komentar terlapor berhasil dihapus.", "success");
    } catch (err) {
      console.error("Delete reported comment error:", err);
      showToast("Gagal menghapus komentar.", "error");
    }
  };

  const startArticleEdit = (article: Article) => {
    setEditingArticleId(article.id);
    setEditTitle(article.title);
    setEditAuthor(article.author || "");
    setEditEditor(article.editor || profile?.name || "");
    setEditCoverImage(article.coverImage || "");
    setEditCategory(article.category);
    setEditBody(article.body);
    setEditSource(splitSources(article.source).join("\n"));
  };

  const handleEditCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingEditCover(true);
    try {
      const url = await uploadImageFile(file, 1000, 0.78);
      setEditCoverImage(url);
    } catch {
      showToast("Gagal memproses gambar cover.", "error");
    } finally {
      setUploadingEditCover(false);
    }
  };

  const saveArticleEdit = async (articleId: string) => {
    if (!editTitle.trim() || !editAuthor.trim() || !editBody.trim()) {
      showToast("Judul, nama penulis, dan isi artikel tidak boleh kosong.", "error");
      return;
    }
    try {
      const data = {
        title: editTitle.trim(),
        author: editAuthor.trim(),
        editor: editEditor.trim(),
        coverImage: editCoverImage,
        category: editCategory,
        body: editBody.trim(),
        excerpt: cleanExcerpt(editBody),
        source: editSource.trim(),
      };
      await updateDoc(doc(db, "articles", articleId), data);
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, ...data } : a)));
      setEditingArticleId(null);
      showToast("Perubahan artikel berhasil disimpan.", "success");
    } catch (error) {
      console.error("Error saving article:", error);
      showToast("Gagal menyimpan perubahan artikel.", "error");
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
    } catch (err) {
      console.error("Error approving event:", err);
      showToast("Gagal menerbitkan kegiatan.", "error");
    }
  };

  const handleSaveEventDetails = async (eventId: string) => {
    try {
      await updateDoc(doc(db, "events", eventId), {
        notulensi: editNotulensi.trim(),
        date: editDate.trim(),
        time: editTime.trim(),
        articleSlug: editEventArticleSlug.trim(),
      });
      setEventsList((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? {
                ...ev,
                notulensi: editNotulensi.trim(),
                date: editDate.trim(),
                time: editTime.trim(),
                articleSlug: editEventArticleSlug.trim(),
              }
            : ev
        )
      );
      setEditingEventId(null);
      showToast("Notulensi dan detail kegiatan berhasil disimpan!", "success");
    } catch (err) {
      console.error("Error saving event details:", err);
      showToast("Gagal menyimpan notulensi kegiatan.", "error");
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
        Kelola artikel, jadwal kegiatan, komentar, dan mitra kolaborasi Maharakyat.
      </p>

      {/* Dashboard Summary Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "0.8rem",
          marginBottom: "1.2rem",
        }}
      >
        <button
          type="button"
          onClick={() => {
            setSection("articles");
            setActiveTab("pending");
          }}
          style={{
            background: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "0.9rem 1rem",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>Artikel Menunggu</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#fbbf24", marginTop: "0.2rem" }}>
            {stats.pendingArticles}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection("articles");
            setActiveTab("needs_revision");
          }}
          style={{
            background: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "0.9rem 1rem",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>Perlu Revisi</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--color-text)", marginTop: "0.2rem" }}>
            {stats.revisionArticles}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection("articles");
            setActiveTab("published");
          }}
          style={{
            background: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "0.9rem 1rem",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>Artikel Terbit</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#4ade80", marginTop: "0.2rem" }}>
            {stats.publishedArticles}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection("events")}
          style={{
            background: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "0.9rem 1rem",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>Kegiatan Menunggu</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#fbbf24", marginTop: "0.2rem" }}>
            {stats.pendingEvents}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection("comments")}
          style={{
            background: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "0.9rem 1rem",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>Komentar Terlapor</div>
          <div
            style={{
              fontSize: "1.5rem",
              fontWeight: 800,
              color: stats.reportedComments > 0 ? "#f87171" : "var(--color-text-secondary)",
              marginTop: "0.2rem",
            }}
          >
            {stats.reportedComments}
          </div>
        </button>
      </div>

      {stats.topArticles.length > 0 && (
        <div
          style={{
            background: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "0.85rem 1.1rem",
            marginBottom: "1.5rem",
            fontSize: "0.85rem",
          }}
        >
          <strong style={{ color: "var(--color-text)", marginRight: "0.6rem" }}>
            🔥 Artikel Terpopuler (Skor Vote):
          </strong>
          {stats.topArticles.map((art, i) => (
            <a
              key={art.id}
              href={`/artikel/${art.slug}`}
              style={{
                color: "var(--color-text-secondary)",
                marginRight: "1rem",
                textDecoration: "underline",
                display: "inline-block",
              }}
            >
              {i + 1}. {art.title} ({art.score >= 0 ? `+${art.score}` : art.score})
            </a>
          ))}
        </div>
      )}

      {/* Main Section Selector */}
      <div className="admin-section-selector" style={{ marginBottom: "1.5rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <button
          className={`btn ${section === "articles" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("articles")}
        >
          Kelola Artikel
        </button>
        <button
          className={`btn ${section === "events" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("events")}
        >
          Kelola Kegiatan
        </button>
        <button
          className={`btn ${section === "comments" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("comments")}
        >
          Komentar Terlapor {stats.reportedComments > 0 ? `(${stats.reportedComments})` : ""}
        </button>
        <button
          className={`btn ${section === "collaborations" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSection("collaborations")}
        >
          Mitra &amp; Kolaborasi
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
                      <span>Penulis: {article.author}</span>
                      {article.editor && (
                        <>
                          <span>•</span>
                          <span>Editor: {article.editor}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{article.category}</span>
                      <span>•</span>
                      <span>{formatDate(article.submittedAt)}</span>
                      <span className={`status-badge ${STATUS_CLASSES[article.status]}`}>
                        {STATUS_LABELS[article.status]}
                      </span>
                      {article.featured && (
                        <span className="badge-new" style={{ marginLeft: "0.3rem" }}>
                          📌 Sorotan
                        </span>
                      )}
                    </div>

                    {article.revisionNote && (
                      <div
                        style={{
                          marginTop: "0.6rem",
                          padding: "0.6rem 0.85rem",
                          background: "rgba(245, 158, 11, 0.1)",
                          border: "1px solid rgba(245, 158, 11, 0.35)",
                          borderRadius: "var(--radius-sm)",
                          fontSize: "0.83rem",
                          color: "var(--color-text)",
                        }}
                      >
                        <strong style={{ color: "#fbbf24" }}>Catatan Revisi:</strong> {article.revisionNote}
                      </div>
                    )}

                    {editingArticleId === article.id ? (
                      <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.8rem" }}>
                        {/* 2 Kolom Penulis & Editor */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.8rem" }}>
                          <div>
                            <label className="form-label" style={{ fontSize: "0.8rem" }}>Nama Penulis</label>
                            <input
                              type="text"
                              className="form-input"
                              value={editAuthor}
                              onChange={(e) => setEditAuthor(e.target.value)}
                              placeholder="Nama penulis..."
                            />
                          </div>
                          <div>
                            <label className="form-label" style={{ fontSize: "0.8rem" }}>Nama Editor / Penyunting</label>
                            <input
                              type="text"
                              className="form-input"
                              value={editEditor}
                              onChange={(e) => setEditEditor(e.target.value)}
                              placeholder="Nama editor redaksi..."
                            />
                          </div>
                        </div>

                        <input
                          type="text"
                          className="form-input"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Judul artikel"
                        />
                        <select
                          className="form-select"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                        >
                          {ARTICLE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>

                        {/* Gambar Cover di Edit Admin */}
                        <div style={{ background: "var(--color-bg-elevated)", padding: "0.85rem", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
                          <label className="form-label" style={{ fontSize: "0.82rem", marginBottom: "0.4rem", display: "block" }}>
                            Gambar Cover Artikel
                          </label>
                          {editCoverImage && (
                            <img
                              src={editCoverImage}
                              alt="Cover"
                              style={{ maxHeight: "180px", borderRadius: "var(--radius-sm)", marginBottom: "0.6rem", display: "block", objectFit: "cover" }}
                            />
                          )}
                          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                            <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                              {uploadingEditCover ? "Memproses..." : editCoverImage ? "Ganti Gambar Cover" : "+ Upload Gambar Cover"}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleEditCoverChange}
                                style={{ display: "none" }}
                              />
                            </label>
                            {editCoverImage && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setEditCoverImage("")}
                              >
                                Hapus Cover
                              </button>
                            )}
                          </div>
                        </div>

                        <RichEditor
                          value={editBody}
                          onChange={setEditBody}
                          resetKey={article.id}
                        />
                        <div>
                          <label className="form-label" style={{ fontSize: "0.8rem" }}>
                            Sumber / Referensi (Satu sumber per baris — tekan Enter untuk baris baru)
                          </label>
                          <textarea
                            className="form-textarea"
                            rows={4}
                            style={{ minHeight: "110px" }}
                            value={editSource}
                            onChange={(e) => setEditSource(e.target.value)}
                            placeholder="Tulis satu sumber/referensi per baris..."
                          />
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => setEditingArticleId(null)}>
                            Batal
                          </button>
                          <button className="btn btn-primary btn-sm" onClick={() => saveArticleEdit(article.id)}>
                            Simpan Perubahan
                          </button>
                        </div>
                      </div>
                    ) : (
                      expandedId === article.id && (
                        <>
                          {article.coverImage && (
                            <img
                              src={article.coverImage}
                              alt={article.title}
                              style={{
                                marginTop: "0.8rem",
                                maxHeight: "200px",
                                borderRadius: "var(--radius-md)",
                                objectFit: "cover",
                                display: "block",
                              }}
                            />
                          )}
                          <div
                            style={{
                              marginTop: "1rem",
                              padding: "1rem 1.2rem",
                              background: "var(--color-bg-elevated)",
                              borderRadius: "var(--radius-md)",
                              maxHeight: "420px",
                              overflowY: "auto",
                            }}
                          >
                            <ArticleBody text={article.body} />
                          </div>
                          {article.keywords && article.keywords.length > 0 && (
                            <div style={{ marginTop: "0.6rem", display: "flex", flexWrap: "wrap", gap: "0.3rem", alignItems: "center" }}>
                              <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginRight: "0.3rem" }}>Kata Kunci:</span>
                              {article.keywords.map((kw, i) => (
                                <span key={i} className="keyword-chip">{kw}</span>
                              ))}
                            </div>
                          )}
                        </>
                      )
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
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => startArticleEdit(article)}
                    >
                      Edit
                    </button>
                    {activeTab === "published" && (
                      <button
                        className={`btn btn-sm ${article.featured ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => toggleFeaturedArticle(article)}
                      >
                        {article.featured ? "Lepas Sorotan" : "📌 Sorotan"}
                      </button>
                    )}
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
                          onClick={() => requestRevisionWithNote(article)}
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
                      <>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => requestRevisionWithNote(article)}
                        >
                          Catatan Revisi
                        </button>
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => updateStatus(article.id, "published")}
                        >
                          Terbitkan
                        </button>
                      </>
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
            Tinjau, terbitkan, serta isi notulensi atau ubah tanggal dan jam kegiatan komunitas.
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
                        {(ev.attendees || 0) > 0 && ` | 👥 ${ev.attendees} hadir`}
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

                  {/* Notulensi Display / Edit Form */}
                  {editingEventId === ev.id ? (
                    <div style={{ background: "var(--color-bg-elevated)", padding: "1rem", borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", gap: "0.8rem" }}>
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <div style={{ flex: 1, minWidth: "150px" }}>
                          <label className="form-label" style={{ fontSize: "0.8rem" }}>Tanggal Kegiatan</label>
                          <input
                            type="date"
                            className="form-input"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                          />
                        </div>
                        <div style={{ flex: 1, minWidth: "180px" }}>
                          <label className="form-label" style={{ fontSize: "0.8rem" }}>Waktu / Jam (Contoh: 08:00 - s.d. Selesai / 08:00 - s.d. Paham)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="misal: 08:00 - s.d. Selesai"
                            value={editTime}
                            onChange={(e) => setEditTime(e.target.value)}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: "0.8rem" }}>Notulensi / Catatan Hasil Kegiatan (Teks Bebas)</label>
                        <textarea
                          className="form-textarea"
                          rows={3}
                          placeholder="Tulis notulensi, poin hasil rapat, atau catatan kegiatan di sini..."
                          value={editNotulensi}
                          onChange={(e) => setEditNotulensi(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: "0.8rem" }}>
                          Tautkan Artikel Hasil Kajian / Liputan (Opsional)
                        </label>
                        <select
                          className="form-select"
                          value={editEventArticleSlug}
                          onChange={(e) => setEditEventArticleSlug(e.target.value)}
                        >
                          <option value="">-- Tidak ditautkan ke artikel --</option>
                          {publishedArticleOptions.map((art) => (
                            <option key={art.slug} value={art.slug}>
                              {art.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingEventId(null)}
                        >
                          Batal
                        </button>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveEventDetails(ev.id)}
                        >
                          Simpan Notulensi &amp; Jam
                        </button>
                      </div>
                    </div>
                  ) : (
                    (ev.notulensi || ev.articleSlug) && (
                      <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid var(--color-border)", padding: "0.8rem 1rem", borderRadius: "var(--radius-sm)", fontSize: "0.85rem" }}>
                        {ev.notulensi && (
                          <>
                            <strong style={{ color: "var(--color-primary-light)", display: "block", marginBottom: "0.3rem" }}>Notulensi / Catatan Kegiatan:</strong>
                            <p style={{ margin: 0, color: "var(--color-text-secondary)", whiteSpace: "pre-wrap" }}>{ev.notulensi}</p>
                          </>
                        )}
                        {ev.articleSlug && (
                          <div style={{ marginTop: ev.notulensi ? "0.5rem" : 0 }}>
                            <a
                              href={`/artikel/${ev.articleSlug}`}
                              style={{ color: "var(--color-primary-light)", fontWeight: 600, textDecoration: "underline" }}
                            >
                              📖 Tertaut ke Artikel Hasil Kajian ↗
                            </a>
                          </div>
                        )}
                      </div>
                    )
                  )}

                  <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", flexWrap: "wrap" }}>
                    {editingEventId !== ev.id && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingEventId(ev.id);
                          setEditNotulensi(ev.notulensi || "");
                          setEditDate(ev.date || "");
                          setEditTime(ev.time || "");
                          setEditEventArticleSlug(ev.articleSlug || "");
                        }}
                      >
                        {ev.notulensi || ev.articleSlug ? "Edit Notulensi, Jam & Artikel" : "+ Isi Notulensi / Tautkan Artikel"}
                      </button>
                    )}
                    {ev.status === "published" && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleToggleArchiveEvent(ev)}
                      >
                        {ev.archived ? "Kembalikan ke Mendatang" : "Arsipkan Kegiatan"}
                      </button>
                    )}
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
      ) : section === "comments" ? (
        /* SECTION: KOMENTAR TERLAPOR */
        <div className="admin-comments-panel">
          <h2>Moderasi Komentar Terlapor</h2>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            Daftar komentar yang dilaporkan pembaca sebagai spam atau pelanggaran.
          </p>

          {reportedComments.length === 0 ? (
            <div className="admin-empty">
              <p>Tidak ada komentar yang dilaporkan saat ini.</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              {reportedComments.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: "var(--color-bg-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "var(--radius-md)",
                    padding: "1.1rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.6rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.8rem", flexWrap: "wrap" }}>
                    <div>
                      <strong style={{ color: "var(--color-text)" }}>{c.author}</strong>
                      <span
                        style={{
                          marginLeft: "0.6rem",
                          background: "rgba(239, 68, 68, 0.15)",
                          color: "#f87171",
                          padding: "0.15rem 0.55rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                        }}
                      >
                        ⚠️ {c.reports} laporan
                      </span>
                    </div>
                    <a
                      href={`/artikel/${c.articleSlug}`}
                      style={{ fontSize: "0.8rem", color: "var(--color-primary-light)", textDecoration: "underline" }}
                    >
                      Lihat Artikel ↗
                    </a>
                  </div>

                  <p style={{ margin: 0, color: "var(--color-text-secondary)", fontSize: "0.92rem", whiteSpace: "pre-wrap" }}>
                    {c.body}
                  </p>

                  <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDismissCommentReport(c.id)}
                    >
                      Abaikan Laporan
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteReportedComment(c.id)}
                    >
                      Hapus Komentar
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

      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}
    </div>
  );
}
