"use client";

import React, { useEffect, useState } from "react";
import { getReadingTime } from "@/lib/utils";
import { CommentSection } from "@/components/CommentSection";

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

function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Bold **text** or __text__
    const boldMatch = remaining.match(/^(\*\*|__)(.+?)\1/);
    if (boldMatch) {
      parts.push(<strong key={key++}>{boldMatch[2]}</strong>);
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic *text* or _text_
    const italicMatch = remaining.match(/^(\*|_)(.+?)\1/);
    if (italicMatch) {
      parts.push(<em key={key++}>{italicMatch[2]}</em>);
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Link [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      parts.push(
        <a
          key={key++}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "var(--color-primary-light)", textDecoration: "underline" }}
        >
          {linkMatch[1]}
        </a>
      );
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // Next special character
    const nextSpecial = remaining.search(/[\*_\[]/);
    if (nextSpecial === -1) {
      parts.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      parts.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      parts.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return parts;
}

export function ArticleContent({
  article,
  relatedArticles = [],
}: {
  article: ArticleData;
  relatedArticles?: ArticleData[];
}) {
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    if (article?.title) {
      document.title = `${article.title} — Maharakyat`;
    }
  }, [article]);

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

  const renderBody = (text: string) => {
    if (!text) return null;
    const blocks = text.split(/\n\s*\n/);

    return blocks.map((block, idx) => {
      const trimmed = block.trim();
      if (!trimmed) return null;

      if (trimmed.startsWith("## ")) {
        return <h2 key={idx}>{parseInlineMarkdown(trimmed.slice(3))}</h2>;
      }
      if (trimmed.startsWith("### ")) {
        return <h3 key={idx}>{parseInlineMarkdown(trimmed.slice(4))}</h3>;
      }
      if (trimmed.startsWith("# ")) {
        return <h2 key={idx}>{parseInlineMarkdown(trimmed.slice(2))}</h2>;
      }
      if (trimmed.startsWith("> ")) {
        return <blockquote key={idx}>{parseInlineMarkdown(trimmed.slice(2))}</blockquote>;
      }
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        const items = trimmed.split(/\n/).map((line) => line.replace(/^[-*]\s+/, ""));
        return (
          <ul key={idx} className="article-body-list">
            {items.map((item, i) => (
              <li key={i}>{parseInlineMarkdown(item)}</li>
            ))}
          </ul>
        );
      }

      return <p key={idx}>{parseInlineMarkdown(trimmed)}</p>;
    });
  };

  return (
    <article className="article-detail animate-fade-in">
      <div className="article-detail-header">
        <a
          href={`/kategori/${encodeURIComponent(article.category.toLowerCase())}`}
          className="article-detail-category"
        >
          {article.category}
        </a>
        <h1 className="article-detail-title">{article.title}</h1>
        <div className="article-detail-meta">
          <span>Penulis: {article.author}</span>
          <span className="divider" />
          <span>{formatDate(article.publishedAt)}</span>
          <span className="divider" />
          <span>{readTime} min baca</span>
        </div>
      </div>

      {article.coverImage && (
        <img
          src={article.coverImage}
          alt={article.title}
          className="article-detail-cover"
        />
      )}

      <div className="article-detail-body">{renderBody(article.body)}</div>

      {article.source && (
        <div className="article-detail-source">
          <strong>Sumber:</strong> {article.source}
        </div>
      )}

      {/* Share Buttons */}
      <div className="share-section">
        <span className="share-label">Bagikan artikel ini:</span>
        <div className="share-buttons">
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
  );
}
