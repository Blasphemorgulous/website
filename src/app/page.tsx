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

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body?: string;
  author: string;
  category: string;
  coverImage: string;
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
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");

  useEffect(() => {
    const fetchArticles = async () => {
      try {
        const q = query(
          collection(db, "articles"),
          where("status", "==", "published"),
          orderBy("publishedAt", "desc")
        );
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Article[];
        setArticles(data);
      } catch (error) {
        console.error("Error fetching articles:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchArticles();
  }, []);

  const formatDate = (timestamp: { seconds: number }) => {
    if (!timestamp) return "";
    return new Date(timestamp.seconds * 1000).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const filteredArticles = articles.filter((article) => {
    const matchesCategory =
      activeCategory === "Semua" || article.category === activeCategory;
    const matchesSearch =
      searchQuery.trim() === "" ||
      article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.author.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <>
      <section className="page-hero">
        <h1>Suara Rakyat, Tulisan Kolektif</h1>
        <p>
          Artikel, opini, dan analisis dari kontributor Maharakyat — ditulis
          oleh rakyat, untuk rakyat.
        </p>
      </section>

      {/* Filter & Search Bar */}
      <div className="filter-container">
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            className="search-input"
            placeholder="Cari judul, kata kunci, atau penulis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
          <div className="empty-state-icon">🔍</div>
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
                      ⏱️ {readTime} min baca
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
    </>
  );
}
