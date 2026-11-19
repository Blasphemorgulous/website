"use client";

import React, { useEffect, useState } from "react";
import { collection, query, where, getDocs, limit, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArticleContent } from "./ArticleContent";

interface ArticleData {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  author: string;
  editor?: string;
  category: string;
  coverImage: string;
  source: string;
  publishedAt: { seconds: number };
}

export function ArticleClientView() {
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<ArticleData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let targetSlug = "";
    if (typeof window !== "undefined") {
      const fullPath = decodeURIComponent(window.location.pathname);
      const match = fullPath.match(/\/artikel\/([^/?#]+)/);
      if (match && match[1]) {
        targetSlug = match[1].replace(/\/$/, "").trim();
      }
    }

    if (!targetSlug) {
      setLoading(false);
      return;
    }

    const fetchArticleAndRelated = async () => {
      try {
        const q = query(
          collection(db, "articles"),
          where("slug", "==", targetSlug)
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const d = snapshot.docs[0];
          const currentArt = { id: d.id, ...d.data() } as ArticleData;
          setArticle(currentArt);

          // Fetch related articles in same category
          try {
            const relQuery = query(
              collection(db, "articles"),
              where("status", "==", "published"),
              where("category", "==", currentArt.category),
              limit(4)
            );
            const relSnap = await getDocs(relQuery);
            let relData = relSnap.docs
              .map((doc) => ({ id: doc.id, ...doc.data() }) as ArticleData)
              .filter((art) => art.slug !== currentArt.slug)
              .slice(0, 3);

            // Fallback if not enough articles in same category
            if (relData.length < 3) {
              const fallbackQuery = query(
                collection(db, "articles"),
                where("status", "==", "published"),
                limit(5)
              );
              const fallbackSnap = await getDocs(fallbackQuery);
              const fallbackData = fallbackSnap.docs
                .map((doc) => ({ id: doc.id, ...doc.data() }) as ArticleData)
                .filter((art) => art.slug !== currentArt.slug);

              // Merge without duplicates
              const existingSlugs = new Set(relData.map((a) => a.slug));
              for (const fbItem of fallbackData) {
                if (!existingSlugs.has(fbItem.slug) && relData.length < 3) {
                  relData.push(fbItem);
                  existingSlugs.add(fbItem.slug);
                }
              }
            }

            setRelatedArticles(relData);
          } catch (relErr) {
            console.warn("Related articles error:", relErr);
          }
        }
      } catch (err) {
        console.error("Error fetching article:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchArticleAndRelated();
  }, []);

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="empty-state" style={{ minHeight: "60vh" }}>
        <div className="empty-state-icon">🔍</div>
        <h3>Artikel Tidak Ditemukan</h3>
        <p>Artikel yang kamu cari tidak ada atau belum dipublikasikan.</p>
      </div>
    );
  }

  return <ArticleContent article={article} relatedArticles={relatedArticles} />;
}
