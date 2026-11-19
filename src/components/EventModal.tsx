"use client";

import React, { useEffect, useState } from "react";
import { doc, updateDoc, increment } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  CalendarEventData,
  getGoogleCalendarUrl,
  downloadIcsFile,
} from "@/lib/calendar";

export interface EventItem {
  id: string;
  title: string;
  description: string;
  date: string; // e.g. "2026-08-15"
  time: string; // e.g. "14:00 - 17:00 WIB"
  location: string;
  gmapsUrl?: string;
  coverImage?: string;
  partnerName?: string;
  partnerNames?: string[];
  partnerLogo?: string;
  notulensi?: string;
  templateFormat?: "standard" | "location_first";
  archived?: boolean;
  attendees?: number;
  articleSlug?: string;
  author: string;
  createdAt?: { seconds: number };
}

interface EventModalProps {
  event: EventItem | null;
  onClose: () => void;
}

export function EventModal({ event, onClose }: EventModalProps) {
  const [toastMessage, setToastMessage] = useState("");
  const [attendeesCount, setAttendeesCount] = useState(0);
  const [hasRsvped, setHasRsvped] = useState(false);

  useEffect(() => {
    if (!event) return;
    setAttendeesCount(event.attendees || 0);
    try {
      const raw = localStorage.getItem("event_rsvps");
      const map = raw ? JSON.parse(raw) : {};
      setHasRsvped(!!map[event.id]);
    } catch {
      setHasRsvped(false);
    }
  }, [event]);

  const handleToggleRsvp = async () => {
    if (!event) return;
    const next = !hasRsvped;
    setHasRsvped(next);
    setAttendeesCount((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      const raw = localStorage.getItem("event_rsvps");
      const map = raw ? JSON.parse(raw) : {};
      if (next) map[event.id] = true;
      else delete map[event.id];
      localStorage.setItem("event_rsvps", JSON.stringify(map));
    } catch {}

    try {
      await updateDoc(doc(db, "events", event.id), {
        attendees: increment(next ? 1 : -1),
      });
      setToastMessage(next ? "Kehadiran kamu tercatat! Sampai jumpa di lokasi." : "Konfirmasi kehadiran dibatalkan.");
      setTimeout(() => setToastMessage(""), 3000);
    } catch (err) {
      console.error("RSVP error:", err);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!event) return null;

  // Helper date parser for Calendar
  const getEventDates = (): { startDate: Date; endDate: Date } => {
    try {
      const [year, month, day] = event.date.split("-").map(Number);
      const startDate = new Date(year, month - 1, day, 14, 0, 0);
      const endDate = new Date(year, month - 1, day, 17, 0, 0);

      if (event.time) {
        const timeMatch = event.time.match(/(\d{1,2})[:.](\d{2})/);
        if (timeMatch) {
          const h = Number(timeMatch[1]);
          const m = Number(timeMatch[2]);
          startDate.setHours(h, m, 0);
          endDate.setHours(h + 3, m, 0);
        }
      }
      return { startDate, endDate };
    } catch {
      const now = new Date();
      return { startDate: now, endDate: new Date(now.getTime() + 7200000) };
    }
  };

  const { startDate, endDate } = getEventDates();

  const calendarData: CalendarEventData = {
    title: event.title,
    description: event.description,
    location: event.location,
    gmapsUrl: event.gmapsUrl,
    startDate,
    endDate,
  };

  const formattedDateString = (() => {
    try {
      const [y, m, d] = event.date.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return event.date;
    }
  })();

  const currentUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/kegiatan/${event.id}`
      : `https://maharakyat.web.app/kegiatan/${event.id}`;

  const handleShareWA = () => {
    const text = encodeURIComponent(
      `*Jadwal Kegiatan: ${event.title}*\n\nTanggal: ${formattedDateString}\nWaktu: ${event.time}\nLokasi: ${event.location}\n\nLihat detail kegiatan di Maharakyat:\n${currentUrl}`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentUrl);
      setToastMessage("Link kegiatan berhasil disalin!");
      setTimeout(() => setToastMessage(""), 3000);
    }
  };

  return (
    <div className="event-modal-backdrop" onClick={onClose}>
      <div
        className="event-modal-container animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="event-modal-close" onClick={onClose} title="Tutup Modal">
          ✕
        </button>

        <div className="event-modal-layout">
          {/* Cover Poster (Instagram Style) */}
          {event.coverImage && (
            <div className="event-modal-cover-wrapper">
              <img
                src={event.coverImage}
                alt={event.title}
                className="event-modal-cover"
              />
            </div>
          )}

          {/* Details Content */}
          <div className="event-modal-content">
            {/* Badges / Partners & Date */}
            <div className="event-modal-badges">
              {(event.partnerNames?.length
                ? event.partnerNames
                : event.partnerName
                ? event.partnerName.split(",").map((s) => s.trim()).filter(Boolean)
                : []
              ).map((partner, idx) => (
                <span key={idx} className="event-partner-badge">
                  🤝 {partner}
                </span>
              ))}
              <span className="event-date-badge">
                {formattedDateString}
              </span>
            </div>

            <h2 className="event-modal-title">{event.title}</h2>

            {/* Info Kegiatan: urutan mengikuti template yang dipilih pengirim */}
            <div className="event-modal-info-box">
              {(event.templateFormat === "location_first"
                ? (["location", "date", "time"] as const)
                : (["date", "time", "location"] as const)
              ).map((row) => (
                <div className="event-info-item" key={row}>
                  <div>
                    {row === "date" && (
                      <>
                        <strong>Tanggal:</strong>
                        <p>{formattedDateString}</p>
                      </>
                    )}
                    {row === "time" && (
                      <>
                        <strong>Waktu:</strong>
                        <p>{event.time}</p>
                      </>
                    )}
                    {row === "location" && (
                      <>
                        <strong>Lokasi Tempat:</strong>
                        <p>{event.location}</p>
                        {event.gmapsUrl && (
                          <a
                            href={event.gmapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="gmaps-link-btn"
                          >
                            Buka di Google Maps ?
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {/* Event Description */}
            <div className="event-modal-description">
              <h3>Keterangan Kegiatan</h3>
              <p>{event.description}</p>
            </div>

            {/* Event Notulensi / Catatan Kegiatan (If added by Admin) */}
            {event.notulensi && (
              <div className="event-modal-notulensi" style={{ marginTop: "1rem", background: "rgba(255, 255, 255, 0.03)", padding: "1rem", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
                <h3 style={{ color: "var(--color-primary-light)", fontSize: "0.95rem", marginBottom: "0.4rem", fontWeight: 700 }}>Notulensi / Catatan Hasil Kegiatan</h3>
                <p style={{ whiteSpace: "pre-wrap", color: "var(--color-text-secondary)", fontSize: "0.88rem", lineHeight: "1.6", margin: 0 }}>{event.notulensi}</p>
              </div>
            )}

            {/* Tautan Artikel Hasil Kajian / Liputan */}
            {event.articleSlug && (
              <div style={{ marginTop: "1rem" }}>
                <a
                  href={`/artikel/${event.articleSlug}`}
                  className="btn btn-primary btn-full"
                  style={{ display: "inline-flex", justifyContent: "center", alignItems: "center", gap: "0.4rem", textDecoration: "none" }}
                >
                  📖 Baca Artikel Hasil Kajian / Liputan ↗
                </a>
              </div>
            )}

            {/* RSVP / Konfirmasi Kehadiran */}
            <div style={{ marginTop: "1rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.8rem", flexWrap: "wrap", background: "var(--color-bg-elevated)", padding: "0.85rem 1rem", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
              <div>
                <strong style={{ fontSize: "0.9rem", color: "var(--color-text)", display: "block" }}>
                  Konfirmasi Kehadiran (RSVP)
                </strong>
                <span style={{ fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>
                  {attendeesCount > 0 ? `👥 ${attendeesCount} orang menyatakan ikut hadir` : "Jadilah yang pertama konfirmasi hadir"}
                </span>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${hasRsvped ? "btn-secondary" : "btn-primary"}`}
                onClick={handleToggleRsvp}
              >
                {hasRsvped ? "✓ Ikut Hadir (Batalkan)" : "✋ Saya Ikut Hadir"}
              </button>
            </div>

            {/* Add to Calendar Section */}
            <div className="calendar-actions-section">
              <span className="calendar-section-title">Tambahkan ke Kalender Kamu:</span>
              <div className="calendar-btn-group">
                <a
                  href={getGoogleCalendarUrl(calendarData)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-calendar-google"
                >
                  Google Calendar
                </a>
                <button
                  className="btn btn-calendar-ical"
                  onClick={() => downloadIcsFile(calendarData)}
                >
                  Simpan ke HP (.ics)
                </button>
              </div>
            </div>

            {/* Share Footer */}
            <div className="event-modal-footer">
              <button className="share-btn share-wa" onClick={handleShareWA}>
                WhatsApp
              </button>
              <button className="share-btn share-copy" onClick={handleCopyLink}>
                Salin Link
              </button>
            </div>
            {toastMessage && (
              <p className="toast-inline">{toastMessage}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
