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

export function renderMarkdownBlocks(text: string): React.ReactNode {
  if (!text) return null;
  const blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/);

  return blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return <hr key={idx} />;
    if (trimmed.startsWith("### ")) return <h3 key={idx}>{parseInlineMarkdown(trimmed.slice(4))}</h3>;
    if (trimmed.startsWith("## ")) return <h2 key={idx}>{parseInlineMarkdown(trimmed.slice(3))}</h2>;
    if (trimmed.startsWith("# ")) return <h2 key={idx}>{parseInlineMarkdown(trimmed.slice(2))}</h2>;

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
