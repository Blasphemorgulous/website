"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";

interface CommentItem {
  id: string;
  articleSlug: string;
  author: string;
  body: string;
  createdAt: { seconds: number };
}

export function CommentSection({ articleSlug }: { articleSlug: string }) {
  const { profile } = useAuth();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Pre-fill name if logged in
  useEffect(() => {
    if (profile?.name && !author) {
      setAuthor(profile.name);
    }
  }, [profile]);

  // Realtime comments listener
  useEffect(() => {
    if (!articleSlug) return;

    const q = query(
      collection(db, "comments"),
      where("articleSlug", "==", articleSlug)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as CommentItem[];

        // Sort client-side by createdAt descending (newest first)
        items.sort((a, b) => {
          const timeA = a.createdAt?.seconds || 0;
          const timeB = b.createdAt?.seconds || 0;
          return timeB - timeA;
        });

        setComments(items);
        setLoading(false);
      },
      (err) => {
        console.error("Comments onSnapshot error:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [articleSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !body.trim()) {
      setError("Mohon isi nama dan komentar.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await addDoc(collection(db, "comments"), {
        articleSlug,
        author: author.trim(),
        body: body.trim(),
        createdAt: Timestamp.now(),
      });
      setBody("");
    } catch (err) {
      console.error("Error posting comment:", err);
      setError("Gagal mengirim komentar. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  const formatRelativeTime = (timestamp?: { seconds: number }) => {
    if (!timestamp) return "baru saja";
    const now = Math.floor(Date.now() / 1000);
    const diff = now - timestamp.seconds;

    if (diff < 60) return "baru saja";
    if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)} hari lalu`;

    return new Date(timestamp.seconds * 1000).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <section className="comment-section">
      <h3 className="comment-title">
        💬 Komentar ({comments.length})
      </h3>

      {/* Form Tambah Komentar */}
      <form onSubmit={handleSubmit} className="comment-form">
        <div className="form-group">
          <input
            type="text"
            className="form-input"
            placeholder="Nama kamu..."
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <textarea
            className="form-textarea"
            placeholder="Tulis pendapat atau tanggapanmu..."
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        </div>

        {error && <p className="comment-error">⚠️ {error}</p>}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
          style={{ width: "fit-content" }}
        >
          {submitting ? "Mengirim..." : "Kirim Komentar"}
        </button>
      </form>

      {/* List Komentar */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "1.5rem" }}>
          <div className="spinner" style={{ width: 24, height: 24, margin: "0 auto" }} />
        </div>
      ) : comments.length === 0 ? (
        <div className="comment-empty">
          <p>Belum ada komentar. Jadilah yang pertama berkomentar!</p>
        </div>
      ) : (
        <div className="comment-list">
          {comments.map((item) => (
            <div key={item.id} className="comment-item">
              <div className="comment-avatar">
                {item.author.charAt(0).toUpperCase() || "A"}
              </div>
              <div className="comment-content">
                <div className="comment-header">
                  <span className="comment-author">{item.author}</span>
                  <span className="comment-time">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
                <p className="comment-body-text">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
