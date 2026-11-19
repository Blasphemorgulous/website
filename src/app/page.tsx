"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getReadingTime, cleanExcerpt } from "@/lib/utils";
import { EventCard } from "@/components/EventCard";
import { EventModal, EventItem } from "@/components/EventModal";

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body?: string;
  author: string;
  editor?: string;
  featured?: boolean;
  category: string;
  coverImage: string;
  keywords?: string[];
  upvotes?: number;
  downvotes?: number;
  publishedAt: { seconds: number };
}

const CATEGORIES = [
  "Semua",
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

export default function HomePage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pastEvents, setPastEvents] = useState<EventItem[]>([]);
  const [eventTab, setEventTab] = useState<"upcoming" | "archive">("upcoming");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [sortMode, setSortMode] = useState<"terbaru" | "populer" | "tersimpan">("terbaru");
  const [activeAuthor, setActiveAuthor] = useState("");
  const [savedSlugs, setSavedSlugs] = useState<string[]>([]);

  // Pencarian dari link kata kunci (/?q=kata), filter eksak penulis (/?penulis=nama), & daftar bacaan tersimpan
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    const penulis = params.get("penulis");
    if (q) setSearchQuery(q);
    if (penulis) setActiveAuthor(penulis);
    try {
      const raw = localStorage.getItem("maharakyat_bookmarks");
      if (raw) setSavedSlugs(JSON.parse(raw));
    } catch {}
  }, []);

  // Fetch articles & events
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Articles
        const qArticles = query(
          collection(db, "articles"),
          where("status", "==", "published"),
          orderBy("publishedAt", "desc")
        );
        const snapArticles = await getDocs(qArticles);
        const articleData = snapArticles.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Article[];
        setArticles(articleData);

        // Events
        const qEvents = query(
          collection(db, "events"),
          where("status", "==", "published")
        );
        const snapEvents = await getDocs(qEvents);
        const eventData = snapEvents.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as EventItem[];

        // Filter out past events automatically (except those marked as "s.d. selesai" which admin manages manually)
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const isUpcomingEvent = (ev: EventItem) => {
          if (ev.archived) return false;
          if (!ev.date) return true;
          const timeStr = (ev.time || "").toLowerCase();
          const isSelesai = timeStr.includes("selesai") || timeStr.includes("s.d.") || timeStr.includes("paham");
          if (isSelesai) return true;
          try {
            const [y, m, d] = ev.date.split("-").map(Number);
            if (!y || !m || !d) return true;
            const evDate = new Date(y, m - 1, d, 23, 59, 59);
            return evDate >= today;
          } catch {
            return true;
          }
        };

        const upcomingEvents = eventData.filter(isUpcomingEvent);
        const archivedEvents = eventData.filter((ev) => !isUpcomingEvent(ev));

        upcomingEvents.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
        archivedEvents.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        setEvents(upcomingEvents);
        setPastEvents(archivedEvents);

        // Check URL query param for shared event ?event=ID
        if (typeof window !== "undefined") {
          const urlParams = new URLSearchParams(window.location.search);
          const eventId = urlParams.get("event");
          if (eventId) {
            const found = eventData.find((e) => e.id === eventId);
            if (found) setSelectedEvent(found);
          }
        }
      } catch (error) {
        console.error("Error fetching homepage data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const formatDate = (timestamp: { seconds: number }) => {
    if (!timestamp) return "";
    return new Date(timestamp.seconds * 1000).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const searchLower = searchQuery.trim().toLowerCase();

  const score = (a: Article) => (a.upvotes || 0) - (a.downvotes || 0);
  const isNew = (a: Article) =>
    !!a.publishedAt && Date.now() / 1000 - a.publishedAt.seconds < 3 * 24 * 3600;

  const filteredArticles = articles
    .filter((article) => {
    const matchesCategory =
      activeCategory === "Semua" || article.category === activeCategory;
    const matchesAuthor =
      !activeAuthor ||
      article.author.trim().toLowerCase() === activeAuthor.trim().toLowerCase();
    const matchesSaved =
      sortMode !== "tersimpan" || savedSlugs.includes(article.slug);
    const matchesSearch =
      searchLower === "" ||
      article.title.toLowerCase().includes(searchLower) ||
      article.excerpt.toLowerCase().includes(searchLower) ||
      article.author.toLowerCase().includes(searchLower) ||
      (article.keywords || []).some((kw) => kw.toLowerCase().includes(searchLower));
    return matchesCategory && matchesAuthor && matchesSaved && matchesSearch;
  })
    .sort((a, b) =>
      sortMode === "populer"
        ? score(b) - score(a) || (b.publishedAt?.seconds || 0) - (a.publishedAt?.seconds || 0)
        : (b.publishedAt?.seconds || 0) - (a.publishedAt?.seconds || 0)
    );

  const featuredArticle =
    !activeAuthor && !searchLower && activeCategory === "Semua" && sortMode !== "tersimpan"
      ? articles.find((a) => a.featured)
      : null;

  const activeEventsSource = eventTab === "upcoming" ? events : pastEvents;

  const filteredEvents = searchLower === ""
    ? activeEventsSource
    : activeEventsSource.filter((ev) =>
        ev.title.toLowerCase().includes(searchLower) ||
        ev.location.toLowerCase().includes(searchLower) ||
        (ev.description || "").toLowerCase().includes(searchLower) ||
        (ev.notulensi || "").toLowerCase().includes(searchLower)
      );

  return (
    <>
      <section className="page-hero">
        <h1>Suara Rakyat, Tulisan &amp; Agenda Kolektif</h1>
        <p>
          Artikel, opini, analisis, serta jadwal kegiatan dari komunitas Maharakyat — ditulis oleh rakyat, untuk rakyat.
        </p>
      </section>

      {/* Agenda & Jadwal Kegiatan Mendatang + Arsip Section */}
      <section className="agenda-section">
        <div className="agenda-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "0.8rem" }}>
          <div>
            <h2>Agenda &amp; Jadwal Kegiatan</h2>
            <span className="agenda-subtitle">
              {eventTab === "upcoming"
                ? "Ketuk kegiatan untuk melihat detail, lokasi, dan simpan ke kalender HP"
                : "Arsip kegiatan yang telah terlaksana beserta catatan notulensi"}
            </span>
          </div>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              type="button"
              className={`category-pill ${eventTab === "upcoming" ? "active" : ""}`}
              onClick={() => setEventTab("upcoming")}
            >
              Mendatang ({events.length})
            </button>
            <button
              type="button"
              className={`category-pill ${eventTab === "archive" ? "active" : ""}`}
              onClick={() => setEventTab("archive")}
            >
              Arsip &amp; Notulensi ({pastEvents.length})
            </button>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div
            style={{
              background: "var(--color-bg-card)",
              border: "1px dashed var(--color-border)",
              borderRadius: "var(--radius-lg)",
              padding: "1.8rem",
              textAlign: "center",
              color: "var(--color-text-secondary)",
            }}
          >
            <p style={{ margin: 0, fontSize: "0.95rem" }}>
              {searchLower
                ? "Tidak ada kegiatan yang cocok dengan pencarian."
                : eventTab === "archive"
                ? "Belum ada arsip kegiatan yang lewat."
                : (<>Belum ada jadwal kegiatan mendatang. Punya agenda komunitas?{" "}
                    <a
                      href="/submit"
                      style={{ color: "var(--color-primary-light)", fontWeight: 600, textDecoration: "underline" }}
                    >
                      Posting Jadwal Kegiatan Baru ↗
                    </a></>)}
            </p>
          </div>
        ) : (
          <div className="events-grid">
            {filteredEvents.map((eventItem) => (
              <EventCard
                key={eventItem.id}
                event={eventItem}
                onClick={(item) => setSelectedEvent(item)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Filter & Search Bar */}
      <div className="filter-container">
        <div className="search-box" style={{ position: "relative", width: "100%", maxWidth: "500px", margin: "0 auto var(--space-xl)" }}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              position: "absolute",
              left: "1.2rem",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--color-text-muted)",
              pointerEvents: "none",
            }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Cari artikel, kegiatan, kata kunci, atau penulis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: "3rem" }}
          />
          {searchQuery && (
            <button
              className="search-clear-btn"
              onClick={() => setSearchQuery("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="category-pills">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`category-pill ${
                activeCategory === cat ? "active" : ""
              }`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="sort-pills">
          <button
            className={`sort-pill ${sortMode === "terbaru" ? "active" : ""}`}
            onClick={() => setSortMode("terbaru")}
          >
            Terbaru
          </button>
          <button
            className={`sort-pill ${sortMode === "populer" ? "active" : ""}`}
            onClick={() => setSortMode("populer")}
          >
            Terpopuler
          </button>
          <button
            className={`sort-pill ${sortMode === "tersimpan" ? "active" : ""}`}
            onClick={() => setSortMode("tersimpan")}
          >
            🔖 Tersimpan{savedSlugs.length > 0 ? ` (${savedSlugs.length})` : ""}
          </button>
        </div>

        {activeAuthor && (
          <div
            style={{
              marginTop: "1rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.75rem",
              background: "var(--color-bg-card)",
              border: "1px solid var(--color-primary)",
              borderRadius: "var(--radius-md)",
              padding: "0.55rem 1rem",
              fontSize: "0.88rem",
            }}
          >
            <span>
              ✍️ Menampilkan tulisan oleh: <strong>{activeAuthor}</strong> ({filteredArticles.length} artikel)
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setActiveAuthor("");
                if (typeof window !== "undefined") {
                  window.history.replaceState({}, "", "/");
                }
              }}
            >
              Tampilkan Semua ✕
            </button>
          </div>
        )}
      </div>

      {/* Sorotan Redaksi (Featured Article) */}
      {!loading && featuredArticle && (
        <section className="featured-section">
          <a href={`/artikel/${featuredArticle.slug}`} className="featured-card">
            {featuredArticle.coverImage && (
              <img
                src={featuredArticle.coverImage}
                alt={featuredArticle.title}
                className="featured-card-cover"
              />
            )}
            <div className="featured-card-body">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.6rem" }}>
                <span className="badge-new" style={{ marginLeft: 0, padding: "0.15rem 0.6rem", fontSize: "0.72rem" }}>
                  📌 Sorotan Redaksi
                </span>
                <span className="article-card-category">{featuredArticle.category}</span>
              </div>
              <h2 style={{ fontSize: "1.45rem", margin: "0 0 0.6rem", color: "var(--color-text)", lineHeight: 1.3 }}>
                {featuredArticle.title}
              </h2>
              <p className="article-card-excerpt" style={{ marginBottom: "0.9rem" }}>
                {cleanExcerpt(featuredArticle.excerpt)}
              </p>
              <div className="article-card-meta">
                <span className="article-card-author">{featuredArticle.author}</span>
                <span>{formatDate(featuredArticle.publishedAt)}</span>
              </div>
            </div>
          </a>
        </section>
      )}

      {loading ? (
        <div className="loading-page">
          <div className="spinner" />
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="empty-state">
          <h3>Tidak Ada Artikel Ditemukan</h3>
          <p>
            {searchQuery || activeCategory !== "Semua"
              ? "Coba ubah kata kunci pencarian atau kategori filter."
              : "Artikel yang dipublikasikan akan muncul di sini."}
          </p>
        </div>
      ) : (
        <section className="articles-grid">
          {filteredArticles.map((article) => {
            const readTime = getReadingTime(article.body || article.excerpt);
            return (
              <a
                href={`/artikel/${article.slug}`}
                key={article.id}
                className="article-card"
              >
                {article.coverImage && (
                  <img
                    src={article.coverImage}
                    alt={article.title}
                    className="article-card-cover"
                  />
                )}
                <div className="article-card-body">
                  <div className="article-card-header-meta">
                    <span className="article-card-category">
                      {article.category}
                      {isNew(article) && <span className="badge-new">Baru</span>}
                    </span>
                    <span className="article-card-readtime">
                      {readTime} min baca
                    </span>
                  </div>
                  <h2 className="article-card-title">{article.title}</h2>
                  <p className="article-card-excerpt">{cleanExcerpt(article.excerpt)}</p>
                  <div className="article-card-meta">
                    <span className="article-card-author">
                      {article.author}
                    </span>
                    <span>{formatDate(article.publishedAt)}</span>
                  </div>
                </div>
              </a>
            );
          })}
        </section>
      )}

      {/* Instagram-style Event Detail Modal */}
      <EventModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </>
  );
}
