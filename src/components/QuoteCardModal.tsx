"use client";

import React, { useEffect, useRef, useState } from "react";

interface QuoteCardModalProps {
  open: boolean;
  onClose: () => void;
  initialQuote: string;
  articleTitle: string;
  author: string;
  editor?: string;
  category: string;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
      const testLine = currentLine + " " + words[i];
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }
  return lines;
}

export function QuoteCardModal({
  open,
  onClose,
  initialQuote,
  articleTitle,
  author,
  editor,
  category,
}: QuoteCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [quoteText, setQuoteText] = useState(initialQuote);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuoteText(initialQuote);
    }
  }, [open, initialQuote]);

  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = "/logo-white.png";
    img.onload = () => setLogoImg(img);
  }, []);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // 1. Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#0b0b0f");
    bgGrad.addColorStop(0.55, "#131016");
    bgGrad.addColorStop(1, "#1e1013");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle crimson radial glow
    const glow = ctx.createRadialGradient(W * 0.82, H * 0.18, 20, W * 0.82, H * 0.18, 520);
    glow.addColorStop(0, "rgba(178, 34, 34, 0.24)");
    glow.addColorStop(1, "rgba(178, 34, 34, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Top crimson bar
    ctx.fillStyle = "#b22222";
    ctx.fillRect(0, 0, W, 14);

    // Outer subtle border frame
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    const PAD = 96;
    const contentWidth = W - PAD * 2;

    // 2. Header: Logo + Brand + Category pill
    let headerX = PAD;
    if (logoImg) {
      ctx.save();
      ctx.globalAlpha = 0.04;
      ctx.drawImage(logoImg, W / 2 - 260, H / 2 - 260, 520, 520);
      ctx.restore();

      ctx.drawImage(logoImg, PAD, 92, 54, 54);
      headerX = PAD + 70;
    }

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    ctx.fillText("MAHARAKYAT", headerX, 122);

    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.font = "500 18px system-ui, -apple-system, sans-serif";
    ctx.fillText("Platform Publikasi Kolektif", headerX, 147);

    // Category pill on top right
    const catLabel = (category || "OPINI").toUpperCase();
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    const catW = ctx.measureText(catLabel).width + 44;
    ctx.fillStyle = "rgba(178, 34, 34, 0.25)";
    ctx.strokeStyle = "#b22222";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W - PAD - catW, 98, catW, 44, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff8080";
    ctx.fillText(catLabel, W - PAD - catW + 22, 127);

    // 3. Opening quotation mark
    ctx.fillStyle = "rgba(178, 34, 34, 0.45)";
    ctx.font = "800 150px Georgia, serif";
    ctx.fillText("“", PAD - 12, 310);

    // 4. Quote text (dynamic size based on length)
    const cleanQuote = (quoteText || "").trim() || "Tulis atau pilih kutipan dari artikel...";
    const len = cleanQuote.length;
    const fontSize = len < 140 ? 44 : len < 240 ? 38 : len < 340 ? 33 : 29;
    const lineHeight = Math.round(fontSize * 1.48);

    ctx.fillStyle = "#f5f5f7";
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const quoteLines = wrapText(ctx, cleanQuote, contentWidth).slice(0, 12);

    let y = 330;
    for (const line of quoteLines) {
      ctx.fillText(line, PAD, y);
      y += lineHeight;
    }

    // 5. Article Title & Author / Editor section near bottom
    const footerBaseY = H - 255;

    // Crimson accent bar before title
    ctx.fillStyle = "#b22222";
    ctx.fillRect(PAD, footerBaseY - 40, 72, 6);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    const titleLines = wrapText(ctx, articleTitle, contentWidth).slice(0, 2);
    let ty = footerBaseY;
    for (const tLine of titleLines) {
      ctx.fillText(tLine, PAD, ty);
      ty += 38;
    }

    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = "500 22px system-ui, -apple-system, sans-serif";
    const metaLine = editor
      ? `Penulis: ${author}   •   Editor: ${editor}`
      : `Penulis: ${author}`;
    ctx.fillText(metaLine, PAD, ty + 14);

    // 6. Bottom Footer Slogan & URL
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD, H - 115);
    ctx.lineTo(W - PAD, H - 115);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.font = "italic 18px Georgia, serif";
    ctx.fillText(
      "\"Semurni-murni iman, setinggi-tinggi ilmu, sepandai-pandai siasat.\"",
      PAD,
      H - 80
    );

    ctx.fillStyle = "#ff8080";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    const siteLabel = "maharakyat.web.app";
    const siteW = ctx.measureText(siteLabel).width;
    ctx.fillText(siteLabel, W - PAD - siteW, H - 80);
  }, [open, quoteText, articleTitle, author, editor, category, logoImg]);

  if (!open) return null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `kutipan-maharakyat-${Date.now().toString(36)}.png`;
    link.click();
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "kutipan-maharakyat.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: articleTitle,
            text: `"${quoteText}" — ${author} (Maharakyat)`,
          });
          return;
        } catch {
          // user cancelled or unsupported
        }
      }
      handleDownload();
    }, "image/png");
  };

  return (
    <div className="event-modal-backdrop" onClick={onClose}>
      <div
        className="event-modal-container animate-fade-in"
        style={{ maxWidth: "560px", padding: "1.4rem" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="event-modal-close" onClick={onClose} title="Tutup">
          ✕
        </button>

        <h3 style={{ margin: "0 0 0.35rem", fontSize: "1.15rem" }}>
          🖼️ Kartu Kutipan Artikel
        </h3>
        <p style={{ margin: "0 0 0.9rem", fontSize: "0.83rem", color: "var(--color-text-secondary)" }}>
          Sesuaikan kalimat kutipan di bawah, lalu unduh gambarnya untuk dibagikan ke Instagram Story atau Status WhatsApp.
        </p>

        <div className="form-group" style={{ marginBottom: "0.9rem" }}>
          <textarea
            className="form-textarea"
            rows={3}
            maxLength={420}
            style={{ minHeight: "82px", fontSize: "0.88rem" }}
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Ketik atau tempel kalimat kutipan..."
          />
          <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", float: "right", marginTop: "0.2rem" }}>
            {quoteText.length}/420 karakter
          </span>
        </div>

        <div style={{ textAlign: "center", marginBottom: "1rem" }}>
          <canvas
            ref={canvasRef}
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "auto",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
            }}
          />
        </div>

        <div style={{ display: "flex", gap: "0.6rem", justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Tutup
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleNativeShare}>
            📲 Bagikan
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload}>
            ⬇️ Unduh Gambar (.PNG)
          </button>
        </div>
      </div>
    </div>
  );
}
