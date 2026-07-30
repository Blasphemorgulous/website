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

export function KategoriClientView() {
  const [categoryName, setCategoryName] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let catParam = "";
    if (typeof window !== "undefined") {
      const fullPath = decodeURIComponent(window.location.pathname);
      const match = fullPath.match(/\/kategori\/([^/?#]+)/);
      if (match && match[1]) {
        catParam = match[1].replace(/\/$/, "").trim();
      }
    }

    if (!catParam) {
      setLoading(false);
      return;
    }

    // Capitalize first letter for display & querying
    const formattedCat =
      catParam.charAt(0).toUpperCase() + catParam.slice(1).toLowerCase();
    setCategoryName(formattedCat);

    const fetchCategoryArticles = async () => {
      try {
        const q = query(
          collection(db, "articles"),
          where("status", "==", "published"),
          orderBy("publishedAt", "desc")
        );
        const snapshot = await getDocs(q);
        const allArticles = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Article[];

        // Filter client side case-insensitively just in case
        const filtered = allArticles.filter(
          (a) => a.category.toLowerCase() === catParam.toLowerCase()
        );

        setArticles(filtered);
      } catch (err) {
        console.error("Error fetching category articles:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryArticles();
  }, []);

  const formatDate = (timestamp: { seconds: number }) => {
    if (!timestamp) return "";
    return new Date(timestamp.seconds * 1000).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  return (
    <>
      <section className="page-hero">
        <span className="hero-badge">Kategori</span>
        <h1>{categoryName || "Kategori"}</h1>
        <p>Kumpulan artikel dan tulisan dalam kategori {categoryName}.</p>
      </section>

      {loading ? (
        <div className="loading-page">
          <div className="spinner" />
        </div>
      ) : articles.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📂</div>
          <h3>Belum Ada Artikel</h3>
          <p>Belum ada artikel dalam kategori {categoryName}.</p>
          <a href="/" className="btn btn-primary" style={{ marginTop: "1rem" }}>
            Kembali ke Beranda
          </a>
        </div>
      ) : (
        <section className="articles-grid">
          {articles.map((article) => {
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
