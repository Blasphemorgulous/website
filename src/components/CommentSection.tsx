"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  writeBatch,
  doc,
  increment,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";

interface CommentItem {
  id: string;
  articleSlug: string;
  parentId?: string | null;
  author: string;
  authorUid?: string;
  body: string;
  upvotes?: number;
  downvotes?: number;
  reports?: number;
  createdAt: { seconds: number };
}

const COMMENT_COOLDOWN_MS = 15_000;

export function CommentSection({ articleSlug }: { articleSlug: string }) {
  const { profile } = useAuth();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states for new top-level comment
  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Reply target ID & state
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyAuthor, setReplyAuthor] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  // User votes & reports tracking from localStorage
  const [userVotes, setUserVotes] = useState<Record<string, "up" | "down">>({});
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});

  // Pre-fill name if logged in
  useEffect(() => {
    if (profile?.name) {
      if (!author) setAuthor(profile.name);
      if (!replyAuthor) setReplyAuthor(profile.name);
    }
  }, [profile]);

  // Load user comment votes & reports from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("comment_votes");
      if (saved) {
        setUserVotes(JSON.parse(saved));
      }
      const savedRep = localStorage.getItem("comment_reports");
      if (savedRep) {
        setReportedIds(JSON.parse(savedRep));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const checkCooldown = (): string | null => {
    try {
      const last = Number(localStorage.getItem("last_comment_ts") || "0");
      const diff = Date.now() - last;
      if (diff < COMMENT_COOLDOWN_MS) {
        const waitSec = Math.ceil((COMMENT_COOLDOWN_MS - diff) / 1000);
        return `Tunggu ${waitSec} detik sebelum mengirim komentar lagi.`;
      }
    } catch {}
    return null;
  };

  const stampCooldown = () => {
    try {
      localStorage.setItem("last_comment_ts", String(Date.now()));
    } catch {}
  };

  // Save votes to localStorage
  const saveVoteState = (commentId: string, voteType: "up" | "down" | null) => {
    setUserVotes((prev) => {
      const updated = { ...prev };
      if (voteType === null) {
        delete updated[commentId];
      } else {
        updated[commentId] = voteType;
      }
      try {
        localStorage.setItem("comment_votes", JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
  };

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
        const items = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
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

  // Submit top-level comment
  const handleSubmitTopComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !body.trim()) {
      setError("Mohon isi nama dan komentar.");
      return;
    }

    const waitMsg = checkCooldown();
    if (waitMsg) {
      setError(waitMsg);
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await addDoc(collection(db, "comments"), {
        articleSlug,
        parentId: null,
        author: author.trim(),
        authorUid: profile?.uid || "",
        body: body.trim(),
        upvotes: 0,
        downvotes: 0,
        createdAt: Timestamp.now(),
      });
      stampCooldown();
      setBody("");
    } catch (err) {
      console.error("Error posting comment:", err);
      setError("Gagal mengirim komentar. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit reply comment
  const handleSubmitReply = async (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!replyAuthor.trim() || !replyBody.trim()) return;

    const waitMsg = checkCooldown();
    if (waitMsg) {
      window.alert(waitMsg);
      return;
    }

    setReplySubmitting(true);

    try {
      await addDoc(collection(db, "comments"), {
        articleSlug,
        parentId,
        author: replyAuthor.trim(),
        authorUid: profile?.uid || "",
        body: replyBody.trim(),
        upvotes: 0,
        downvotes: 0,
        createdAt: Timestamp.now(),
      });
      stampCooldown();
      setReplyBody("");
      setReplyTargetId(null);
    } catch (err) {
      console.error("Error posting reply:", err);
    } finally {
      setReplySubmitting(false);
    }
  };

  // Upvote / Downvote handler for comment
  const handleVoteComment = async (commentId: string, type: "up" | "down") => {
    const currentVote = userVotes[commentId];
    const commentRef = doc(db, "comments", commentId);

    try {
      if (currentVote === type) {
        // Undo vote
        saveVoteState(commentId, null);
        await updateDoc(commentRef, {
          [type === "up" ? "upvotes" : "downvotes"]: increment(-1),
        });
      } else if (currentVote) {
        // Switch vote (e.g. from down to up)
        saveVoteState(commentId, type);
        await updateDoc(commentRef, {
          [type === "up" ? "upvotes" : "downvotes"]: increment(1),
          [currentVote === "up" ? "upvotes" : "downvotes"]: increment(-1),
        });
      } else {
        // New vote
        saveVoteState(commentId, type);
        await updateDoc(commentRef, {
          [type === "up" ? "upvotes" : "downvotes"]: increment(1),
        });
      }
    } catch (err) {
      console.error("Comment vote error:", err);
    }
  };

  const getDescendantIds = (id: string): string[] =>
    comments
      .filter((c) => c.parentId === id)
      .flatMap((c) => [c.id, ...getDescendantIds(c.id)]);

  // Hapus komentar: editor (beserta balasannya) atau pemilik komentar (jika belum ada balasan)
  const handleDeleteComment = async (comment: CommentItem) => {
    const descendants = getDescendantIds(comment.id);
    const isEditor = profile?.role === "editor";
    if (!isEditor && descendants.length > 0) {
      window.alert("Komentar ini sudah dibalas orang lain, jadi tidak bisa dihapus sendiri. Hubungi redaksi.");
      return;
    }
    const msg = descendants.length > 0
      ? `Hapus komentar ini beserta ${descendants.length} balasannya?`
      : "Hapus komentar ini?";
    if (!window.confirm(msg)) return;
    try {
      const batch = writeBatch(db);
      [comment.id, ...descendants].forEach((id) => batch.delete(doc(db, "comments", id)));
      await batch.commit();
    } catch (err) {
      console.error("Delete comment error:", err);
      window.alert("Gagal menghapus komentar.");
    }
  };

  // Laporkan komentar spam / tidak pantas
  const handleReportComment = async (commentId: string) => {
    if (reportedIds[commentId]) return;
    if (!window.confirm("Laporkan komentar ini ke Redaksi sebagai spam atau pelanggaran?")) return;
    try {
      await updateDoc(doc(db, "comments", commentId), {
        reports: increment(1),
      });
      const next = { ...reportedIds, [commentId]: true };
      setReportedIds(next);
      try {
        localStorage.setItem("comment_reports", JSON.stringify(next));
      } catch {}
    } catch (err) {
      console.error("Report comment error:", err);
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

  // Group comments into parent-child tree
  const topLevelComments = comments.filter((c) => !c.parentId);

  const getRepliesFor = (parentId: string) => {
    return comments
      .filter((c) => c.parentId === parentId)
      .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)); // Oldest replies first in tree
  };

  // Single Comment Node Component
  const renderCommentNode = (comment: CommentItem, isReply = false) => {
    const replies = getRepliesFor(comment.id);
    const score = (comment.upvotes || 0) - (comment.downvotes || 0);
    const userVote = userVotes[comment.id];
    const isReplying = replyTargetId === comment.id;

    return (
      <div
        key={comment.id}
        className={`comment-node ${isReply ? "comment-reply-node" : ""}`}
      >
        <div className="comment-main">
          {/* Vote Column */}
          <div className="comment-vote-col">
            <button
              className={`vote-btn vote-up ${userVote === "up" ? "active" : ""}`}
              onClick={() => handleVoteComment(comment.id, "up")}
              title="Upvote komentar"
            >
              ▲
            </button>
            <span
              className={`vote-score ${
                score > 0 ? "positive" : score < 0 ? "negative" : ""
              }`}
            >
              {score > 0 ? `+${score}` : score}
            </span>
            <button
              className={`vote-btn vote-down ${userVote === "down" ? "active" : ""}`}
              onClick={() => handleVoteComment(comment.id, "down")}
              title="Downvote komentar"
            >
              ▼
            </button>
          </div>

          {/* Content Column */}
          <div className="comment-body-col">
            <div className="comment-header">
              <div className="comment-author-info">
                <div className="comment-avatar">
                  {comment.author.charAt(0).toUpperCase() || "A"}
                </div>
                <span className="comment-author">{comment.author}</span>
              </div>
              <span className="comment-time">
                {formatRelativeTime(comment.createdAt)}
              </span>
            </div>

            <p className="comment-body-text">{comment.body}</p>

            {/* Actions Bar */}
            <div className="comment-actions">
              <button
                className="comment-action-btn"
                onClick={() => {
                  if (isReplying) {
                    setReplyTargetId(null);
                  } else {
                    setReplyTargetId(comment.id);
                  }
                }}
              >
                Balas
              </button>
              <button
                className="comment-action-btn"
                onClick={() => handleReportComment(comment.id)}
                disabled={!!reportedIds[comment.id]}
                title="Laporkan komentar ke Redaksi"
              >
                {reportedIds[comment.id] ? "Dilaporkan" : "Laporkan"}
              </button>
              {(profile?.role === "editor" ||
                (!!comment.authorUid && comment.authorUid === profile?.uid)) && (
                <button
                  className="comment-action-btn"
                  onClick={() => handleDeleteComment(comment)}
                >
                  Hapus
                </button>
              )}
              {profile?.role === "editor" && (comment.reports || 0) > 0 && (
                <span
                  style={{
                    fontSize: "0.75rem",
                    color: "#f87171",
                    fontWeight: 600,
                    marginLeft: "0.3rem",
                  }}
                >
                  ⚠️ {comment.reports} laporan
                </span>
              )}
            </div>

            {/* Inline Reply Form */}
            {isReplying && (
              <form
                onSubmit={(e) => handleSubmitReply(e, comment.id)}
                className="comment-reply-form animate-fade-in"
              >
                <div className="reply-header-label">
                  Membalas <strong>@{comment.author}</strong>
                </div>
                <div className="form-group">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nama kamu..."
                    value={replyAuthor}
                    onChange={(e) => setReplyAuthor(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <textarea
                    className="form-textarea"
                    placeholder={`Tulis balasan untuk ${comment.author}...`}
                    rows={2}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    required
                  />
                </div>
                <div className="reply-form-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setReplyTargetId(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={replySubmitting}
                  >
                    {replySubmitting ? "Mengirim..." : "Kirim Balasan"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Nested Child Replies List (Reddit Style Thread Line) */}
        {replies.length > 0 && (
          <div className="comment-thread-replies">
            {replies.map((reply) => renderCommentNode(reply, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="comment-section">
      <h3 className="comment-title">
        Diskusi &amp; Komentar ({comments.length})
      </h3>

      {/* Form Tambah Komentar Utama */}
      <form onSubmit={handleSubmitTopComment} className="comment-form">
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

        {error && <p className="comment-error">{error}</p>}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
          style={{ width: "fit-content" }}
        >
          {submitting ? "Mengirim..." : "Kirim Komentar"}
        </button>
      </form>

      {/* List Komentar (Reddit Style) */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "1.5rem" }}>
          <div className="spinner" style={{ width: 24, height: 24, margin: "0 auto" }} />
        </div>
      ) : comments.length === 0 ? (
        <div className="comment-empty">
          <p>Belum ada komentar. Jadilah yang pertama berkomentar!</p>
        </div>
      ) : (
        <div className="comment-tree-list">
          {topLevelComments.map((comment) => renderCommentNode(comment))}
        </div>
      )}
    </section>
  );
}
