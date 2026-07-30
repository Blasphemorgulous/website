"use client";

import React, { useEffect, useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArticleContent } from "./ArticleContent";

interface ArticleData {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  author: string;
  category: string;
  coverImage: string;
  source: string;
  publishedAt: { seconds: number };
}

export function ArticleClientPage({ slug: initialSlug }: { slug?: string }) {
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let targetSlug = initialSlug || "";
    if (typeof window !== "undefined") {
      const parts = window.location.pathname.split("/").filter(Boolean);
      if (parts[0] === "artikel" && parts[1]) {
        targetSlug = parts[1];
      }
    }

    if (!targetSlug) {
      setLoading(false);
      return;
    }

    const fetchArticle = async () => {
      try {
        const q = query(
          collection(db, "articles"),
          where("slug", "==", targetSlug)
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const d = snapshot.docs[0];
          setArticle({ id: d.id, ...d.data() } as ArticleData);
        }
      } catch (err) {
        console.error("Error fetching article:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchArticle();
  }, [initialSlug]);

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

  return <ArticleContent article={article} />;
}
