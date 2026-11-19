"use client";

import React, { useEffect, useState } from "react";
import { getReadingTime, splitSources, cleanExcerpt } from "@/lib/utils";
import { CommentSection } from "@/components/CommentSection";
import { ArticleBody, extractHeadings, parseInlineMarkdown } from "@/components/ArticleBody";
import { QuoteCardModal } from "@/components/QuoteCardModal";
import { doc, updateDoc, increment } from "firebase/firestore";
import { db } from "@/lib/firebase";

const BOOKMARKS_KEY = "maharakyat_bookmarks";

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
  upvotes?: number;
  downvotes?: number;
  keywords?: string[];
}

const FONT_SCALES = [0.9, 1, 1.15, 1.3, 1.5];

export function ArticleContent({
  article,
  relatedArticles = [],
}: {
  article: ArticleData;
  relatedArticles?: ArticleData[];
}) {
  const [toastMessage, setToastMessage] = useState("");
  const [fontStep, setFontStep] = useState(1);
  const [readProgress, setReadProgress] = useState(0);
  const [showBackTop, setShowBackTop] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState("");
  const headings = extractHeadings(article.body);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("article_font_step"));
      if (Number.isInteger(saved) && saved >= 0 && saved < FONT_SCALES.length) setFontStep(saved);
    } catch {}
  }, []);

  // Reading progress bar & Back-to-top button listener
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setReadProgress(pct);
      setShowBackTop(scrollTop > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Load bookmark status
  useEffect(() => {
    if (!article?.slug) return;
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      const list: string[] = raw ? JSON.parse(raw) : [];
      setIsBookmarked(list.includes(article.slug));
    } catch {}
  }, [article?.slug]);

  const handleToggleBookmark = () => {
    if (!article?.slug) return;
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      const list: string[] = raw ? JSON.parse(raw) : [];
      let next: string[];
      if (list.includes(article.slug)) {
        next = list.filter((s) => s !== article.slug);
        setIsBookmarked(false);
        setToastMessage("Dihapus dari daftar bacaan tersimpan.");
      } else {
        next = [article.slug, ...list];
        setIsBookmarked(true);
        setToastMessage("Disimpan ke daftar bacaan!");
      }
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      setTimeout(() => setToastMessage(""), 3000);
    } catch {}
  };

  const handleOpenQuoteCard = () => {
    const sel = typeof window !== "undefined" ? window.getSelection()?.toString().trim() || "" : "";
    if (sel && sel.length >= 10) {
      setSelectedQuote(sel.slice(0, 400));
    } else {
      setSelectedQuote(cleanExcerpt(article.body || article.excerpt));
    }
    setQuoteModalOpen(true);
  };

  const changeFont = (delta: number) => {
    const next = Math.min(FONT_SCALES.length - 1, Math.max(0, fontStep + delta));
    setFontStep(next);
    try { localStorage.setItem("article_font_step", String(next)); } catch {}
  };
  const [upvotes, setUpvotes] = useState(article.upvotes || 0);
  const [downvotes, setDownvotes] = useState(article.downvotes || 0);
  const [userArticleVote, setUserArticleVote] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (article?.title) {
      document.title = `${article.title} — Maharakyat`;
    }
  }, [article]);

  useEffect(() => {
    if (article?.id) {
      try {
        const saved = localStorage.getItem(`article_vote_${article.id}`);
        if (saved === "up" || saved === "down") {
          setUserArticleVote(saved);
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, [article?.id]);

  const handleVoteArticle = async (type: "up" | "down") => {
    if (!article?.id) return;
    const articleRef = doc(db, "articles", article.id);

    try {
      if (userArticleVote === type) {
        // Undo vote
        setUserArticleVote(null);
        localStorage.removeItem(`article_vote_${article.id}`);
        if (type === "up") setUpvotes((v) => Math.max(0, v - 1));
        else setDownvotes((v) => Math.max(0, v - 1));

        await updateDoc(articleRef, {
          [type === "up" ? "upvotes" : "downvotes"]: increment(-1),
        });
      } else if (userArticleVote) {
        // Switch vote
        const prevVote = userArticleVote;
        setUserArticleVote(type);
        localStorage.setItem(`article_vote_${article.id}`, type);

        if (type === "up") {
          setUpvotes((v) => v + 1);
          setDownvotes((v) => Math.max(0, v - 1));
        } else {
          setDownvotes((v) => v + 1);
          setUpvotes((v) => Math.max(0, v - 1));
        }

        await updateDoc(articleRef, {
          [type === "up" ? "upvotes" : "downvotes"]: increment(1),
          [prevVote === "up" ? "upvotes" : "downvotes"]: increment(-1),
        });
      } else {
        // New vote
        setUserArticleVote(type);
        localStorage.setItem(`article_vote_${article.id}`, type);
        if (type === "up") setUpvotes((v) => v + 1);
        else setDownvotes((v) => v + 1);

        await updateDoc(articleRef, {
          [type === "up" ? "upvotes" : "downvotes"]: increment(1),
        });
      }
    } catch (err) {
      console.error("Article vote error:", err);
    }
  };

  const formatDate = (timestamp: { seconds: number }) => {
    if (!timestamp) return "";
    return new Date(timestamp.seconds * 1000).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const readTime = getReadingTime(article.body || article.excerpt);

  const currentUrl =
    typeof window !== "undefined"
      ? window.location.href
      : `https://maharakyat.web.app/artikel/${article.slug}`;

  const handleShareWA = () => {
    const text = encodeURIComponent(
      `*${article.title}*\n\nBaca artikel selengkapnya di Maharakyat:\n${currentUrl}`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const handleShareTwitter = () => {
    const text = encodeURIComponent(article.title);
    window.open(
      `https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(
        currentUrl
      )}`,
      "_blank"
    );
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentUrl);
      setToastMessage("Link artikel berhasil disalin!");
      setTimeout(() => setToastMessage(""), 3000);
    }
  };

  return (
    <>
      {/* Reading Progress Bar */}
      <div className="reading-progress-track" aria-hidden="true">
        <div className="reading-progress-bar" style={{ width: `${readProgress}%` }} />
      </div>

      <article
        className="article-detail animate-fade-in"
        style={{ ["--article-scale" as string]: FONT_SCALES[fontStep] }}
      >
      <div className="article-detail-header">
        <a
          href={`/kategori/${encodeURIComponent(article.category.toLowerCase())}`}
          className="article-detail-category"
        >
          {article.category}
        </a>
        <h1 className="article-detail-title">{article.title}</h1>
        <div className="article-detail-meta">
          <span className="meta-stack">
            <span className="meta-label">Penulis:</span>
            <a
              href={`/?penulis=${encodeURIComponent(article.author)}`}
              style={{ color: "var(--color-text)", fontWeight: 600, textDecoration: "underline" }}
              title={`Lihat semua tulisan oleh ${article.author}`}
            >
              {article.author}
            </a>
          </span>
          {article.editor && (
            <>
              <span className="divider" />
              <span className="meta-stack">
                <span className="meta-label">Editor:</span>
                <strong style={{ color: "var(--color-text)" }}>{article.editor}</strong>
              </span>
            </>
          )}
          <span className="divider" />
          <span style={{ whiteSpace: "nowrap" }}>{formatDate(article.publishedAt)}</span>
          <span className="divider" />
          <span style={{ whiteSpace: "nowrap" }}>{readTime} min baca</span>
          <span className="divider" />
          <span className="font-size-control" aria-label="Ukuran teks">
            <button type="button" onClick={() => changeFont(-1)} disabled={fontStep === 0} title="Perkecil teks">A-</button>
            {fontStep !== 1 && (
              <button
                type="button"
                onClick={() => changeFont(1 - fontStep)}
                title="Reset ukuran teks normal"
              >
                {Math.round(FONT_SCALES[fontStep] * 100)}%
              </button>
            )}
            <button type="button" onClick={() => changeFont(1)} disabled={fontStep === FONT_SCALES.length - 1} title="Perbesar teks">A+</button>
          </span>
        </div>
      </div>

      {article.coverImage && (
        <img
          src={article.coverImage}
          alt={article.title}
          className="article-detail-cover"
        />
      )}

      {headings.length >= 3 && (
        <nav className="article-toc" aria-label="Daftar isi">
          <strong>Daftar Isi</strong>
          <ul>
            {headings.map((h) => (
              <li key={h.id} className={h.level === 3 ? "toc-sub" : ""}>
                <a href={`#${h.id}`}>{h.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <ArticleBody text={article.body} />

      {article.keywords && article.keywords.length > 0 && (
        <div className="article-keywords">
          {article.keywords.map((kw) => (
            <a key={kw} href={`/?q=${encodeURIComponent(kw)}`} className="keyword-chip">
              #{kw}
            </a>
          ))}
        </div>
      )}

      {article.source && (() => {
        const items = splitSources(article.source);
        if (items.length === 0) return null;
        const renderSourceItem = (item: string) => {
          // Ubah URL telanjang menjadi link yang bisa diklik
          const parts = item.split(/(https?:\/\/[^\s]+)/g);
          return parts.map((part, i) =>
            /^https?:\/\//i.test(part) ? (
              <a
                key={i}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--color-primary-light)", textDecoration: "underline" }}
              >
                {part}
              </a>
            ) : (
              <React.Fragment key={i}>{parseInlineMarkdown(part)}</React.Fragment>
            )
          );
        };
        return (
          <div className="article-detail-source">
            <strong style={{ display: "block", marginBottom: items.length > 1 ? "0.5rem" : "0.25rem" }}>
              Sumber &amp; Referensi:
            </strong>
            <div className="article-source-list">
              {items.map((item, idx) =>
                item.trim() === "" ? (
                  <div key={idx} style={{ height: "0.5rem" }} />
                ) : (
                  <div key={idx} className="article-source-item">
                    {renderSourceItem(item)}
                  </div>
                )
              )}
            </div>
          </div>
        );
      })()}

      {/* Share & Vote Buttons */}
      <div className="share-section">
        <div className="share-buttons">
          <button
            className={`vote-btn vote-up ${userArticleVote === "up" ? "active" : ""}`}
            onClick={() => handleVoteArticle("up")}
            title="Upvote Artikel Ini"
          >
            ▲ Upvote{upvotes > 0 ? ` (${upvotes})` : ""}
          </button>
          <button
            className={`vote-btn vote-down ${userArticleVote === "down" ? "active" : ""}`}
            onClick={() => handleVoteArticle("down")}
            title="Downvote Artikel Ini"
          >
            ▼ Downvote{downvotes > 0 ? ` (${downvotes})` : ""}
          </button>

          <span style={{ margin: "0 0.3rem", opacity: 0.3 }}>|</span>

          <button
            className="share-btn share-wa"
            onClick={handleShareWA}
            title="Bagikan ke WhatsApp"
          >
            WhatsApp
          </button>
          <button
            className="share-btn share-twitter"
            onClick={handleShareTwitter}
            title="Bagikan ke X / Twitter"
          >
            Twitter
          </button>
          <button
            className="share-btn share-copy"
            onClick={handleCopyLink}
            title="Salin Tautan"
          >
            Salin Link
          </button>
          <button
            type="button"
            className="share-btn share-copy"
            onClick={handleOpenQuoteCard}
            title="Blok kalimat di artikel lalu klik ini untuk membuat poster kutipan"
          >
            🖼️ Kutipan
          </button>
          <button
            type="button"
            className={`share-btn share-copy ${isBookmarked ? "active" : ""}`}
            onClick={handleToggleBookmark}
            title="Simpan artikel ke daftar bacaan di perangkat ini"
            style={
              isBookmarked
                ? { borderColor: "var(--color-primary)", color: "var(--color-primary-light)" }
                : undefined
            }
          >
            {isBookmarked ? "🔖 Tersimpan" : "🔖 Simpan"}
          </button>
          <button
            type="button"
            className="share-btn share-copy"
            onClick={() => window.print()}
            title="Cetak atau Simpan Artikel sebagai PDF"
          >
            🖨️ Cetak / PDF
          </button>
        </div>
      </div>

      {/* Related Articles */}
      {relatedArticles.length > 0 && (
        <div className="related-articles-section">
          <h3 className="related-articles-title">Artikel Terkait</h3>
          <div className="related-articles-grid">
            {relatedArticles.map((rel) => (
              <a
                key={rel.id}
                href={`/artikel/${rel.slug}`}
                className="related-article-card"
              >
                {rel.coverImage && (
                  <img
                    src={rel.coverImage}
                    alt={rel.title}
                    className="related-article-cover"
                  />
                )}
                <div className="related-article-info">
                  <span className="related-article-category">
                    {rel.category}
                  </span>
                  <h4 className="related-article-card-title">{rel.title}</h4>
                  <span className="related-article-author">{rel.author}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Comment Section */}
      <CommentSection articleSlug={article.slug} />

      {toastMessage && (
        <div className="toast toast-success">{toastMessage}</div>
      )}
      </article>

      {/* Floating Back to Top Button */}
      {showBackTop && (
        <button
          type="button"
          className="back-to-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Kembali ke atas"
          aria-label="Kembali ke atas"
        >
          ↑
        </button>
      )}

      {/* Quote Card Generator Modal */}
      <QuoteCardModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        initialQuote={selectedQuote}
        articleTitle={article.title}
        author={article.author}
        editor={article.editor}
        category={article.category}
      />
    </>
  );
}
