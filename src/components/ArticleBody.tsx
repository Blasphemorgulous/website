import React from "react";

function safeHref(url: string): string {
  const u = url.trim();
  return /^(https?:\/\/|mailto:|\/)/i.test(u) ? u : "#";
}

export function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Hard line break (tiptap emits two trailing spaces + \n, or plain \n)
    const brMatch = remaining.match(/^ {0,}\n/);
    if (brMatch) {
      parts.push(<br key={key++} />);
      remaining = remaining.slice(brMatch[0].length);
      continue;
    }

    // Bold **text** or __text__
    const boldMatch = remaining.match(/^(\*\*|__)(.+?)\1/);
    if (boldMatch) {
      parts.push(<strong key={key++}>{parseInlineMarkdown(boldMatch[2])}</strong>);
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic *text* or _text_
    const italicMatch = remaining.match(/^(\*|_)(.+?)\1/);
    if (italicMatch) {
      parts.push(<em key={key++}>{parseInlineMarkdown(italicMatch[2])}</em>);
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Link [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      parts.push(
        <a
          key={key++}
          href={safeHref(linkMatch[2])}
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

    // Escaped char (\* etc.)
    const escMatch = remaining.match(/^\\([\\`*_{}[\]()#+\-.!>~|])/);
    if (escMatch) {
      parts.push(escMatch[1]);
      remaining = remaining.slice(2);
      continue;
    }

    // Next special character
    const nextSpecial = remaining.search(/[*_[\\\n ]/);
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

export function headingId(text: string): string {
  return text
    .replace(/[*_`]|\[([^\]]+)\]\([^)]+\)/g, "$1")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function normalizeMarkdownBlocks(text: string): string[] {
  if (!text) return [];
  return text
    .replace(/\r\n/g, "\n")
    // Pastikan baris heading (#, ##, ###) selalu terpisah jadi blok sendiri
    // meskipun penulis hanya menekan 1x Enter sebelum/sesudah sub-judul
    .replace(/^(#{1,3}\s+[^\n]+)$/gm, "\n\n$1\n\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
}

export function extractHeadings(text: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  for (const t of normalizeMarkdownBlocks(text)) {
    const m = t.match(/^(#{1,3})\s+(.+)$/);
    if (!m || t.includes("\n")) continue;
    const level = m[1].length === 3 ? 3 : 2;
    const plain = m[2].replace(/\*\*|__|\*|_/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    let id = headingId(m[2]) || "bagian";
    const n = seen.get(id) || 0;
    seen.set(id, n + 1);
    if (n > 0) id = `${id}-${n}`;
    items.push({ id, text: plain, level });
  }
  return items;
}

export function renderMarkdownBlocks(text: string): React.ReactNode {
  if (!text) return null;
  const blocks = normalizeMarkdownBlocks(text);

  const headings = extractHeadings(text);
  let hIdx = 0;

  return blocks.map((trimmed, idx) => {
    if (!trimmed) return null;

    const img = trimmed.match(/^!\[([^\]]*)\]\(((?:https?:\/\/|data:image\/)[^)\s]+)\)$/);
    if (img) {
      return (
        <figure key={idx} className="article-body-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img[2]} alt={img[1]} loading="lazy" />
          {img[1] && <figcaption>{img[1]}</figcaption>}
        </figure>
      );
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return <hr key={idx} />;
    if (!trimmed.includes("\n") && /^#{1,3}\s/.test(trimmed)) {
      const h = headings[hIdx++];
      const level = trimmed.startsWith("###") ? 3 : 2;
      const content = parseInlineMarkdown(trimmed.replace(/^#{1,3}\s+/, ""));
      return level === 3
        ? <h3 key={idx} id={h?.id}>{content}</h3>
        : <h2 key={idx} id={h?.id}>{content}</h2>;
    }

    if (trimmed.startsWith(">")) {
      const inner = trimmed
        .split("\n")
        .map((l) => l.replace(/^>\s?/, ""))
        .join("\n");
      return <blockquote key={idx}>{parseInlineMarkdown(inner)}</blockquote>;
    }

    if (/^[-*]\s/.test(trimmed)) {
      const items = trimmed.split("\n").map((line) => line.replace(/^[-*]\s+/, ""));
      return (
        <ul key={idx} className="article-body-list">
          {items.map((item, i) => (
            <li key={i}>{parseInlineMarkdown(item)}</li>
          ))}
        </ul>
      );
    }

    if (/^\d+[.)]\s/.test(trimmed)) {
      const items = trimmed.split("\n").map((line) => line.replace(/^\d+[.)]\s+/, ""));
      return (
        <ol key={idx} className="article-body-list">
          {items.map((item, i) => (
            <li key={i}>{parseInlineMarkdown(item)}</li>
          ))}
        </ol>
      );
    }

    return <p key={idx}>{parseInlineMarkdown(trimmed)}</p>;
  });
}

export function ArticleBody({ text }: { text: string }) {
  return <div className="article-detail-body">{renderMarkdownBlocks(text)}</div>;
}
