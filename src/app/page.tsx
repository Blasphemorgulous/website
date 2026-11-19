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
  category: string;
  coverImage: string;
  keywords?: string[];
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
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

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

        const upcomingEvents = eventData.filter((ev) => {
          if (!ev.date) return true;
          const timeStr = (ev.time || "").toLowerCase();
          const isSelesai = timeStr.includes("selesai") || timeStr.includes("s.d.") || timeStr.includes("paham");

          // If event time is open-ended ("s.d. selesai", "s.d. paham", etc.), keep visible until admin manually manages it
          if (isSelesai) return true;

          try {
            const [y, m, d] = ev.date.split("-").map(Number);
            if (!y || !m || !d) return true;
            const evDate = new Date(y, m - 1, d, 23, 59, 59);
            return evDate >= today;
          } catch {
            return true;
          }
        });

        upcomingEvents.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
        setEvents(upcomingEvents);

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

  const filteredArticles = articles.filter((article) => {
    const matchesCategory =
      activeCategory === "Semua" || article.category === activeCategory;
    const matchesSearch =
      searchLower === "" ||
      article.title.toLowerCase().includes(searchLower) ||
      article.excerpt.toLowerCase().includes(searchLower) ||
      article.author.toLowerCase().includes(searchLower) ||
      (article.keywords || []).some((kw) => kw.toLowerCase().includes(searchLower));
    return matchesCategory && matchesSearch;
  });

  const filteredEvents = searchLower === ""
    ? events
    : events.filter((ev) =>
        ev.title.toLowerCase().includes(searchLower) ||
        ev.location.toLowerCase().includes(searchLower) ||
        (ev.description || "").toLowerCase().includes(searchLower)
      );

  return (
    <>
      <section className="page-hero">
        <h1>Suara Rakyat, Tulisan &amp; Agenda Kolektif</h1>
        <p>
          Artikel, opini, analisis, serta jadwal kegiatan dari komunitas Maharakyat — ditulis oleh rakyat, untuk rakyat.
        </p>
      </section>

      {/* Agenda & Jadwal Kegiatan Mendatang Section */}
      <section className="agenda-section">
        <div className="agenda-header">
          <h2>Agenda &amp; Jadwal Kegiatan</h2>
          <span className="agenda-subtitle">
            Ketuk kegiatan untuk melihat detail, lokasi, dan simpan ke kalender HP
          </span>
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
      </div>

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
