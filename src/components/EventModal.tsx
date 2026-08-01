"use client";

import React, { useEffect, useState } from "react";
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
  partnerLogo?: string;
  author: string;
  createdAt?: { seconds: number };
}

interface EventModalProps {
  event: EventItem | null;
  onClose: () => void;
}

export function EventModal({ event, onClose }: EventModalProps) {
  const [toastMessage, setToastMessage] = useState("");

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
      ? `${window.location.origin}/?event=${event.id}`
      : "https://maharakyat.web.app";

  const handleShareWA = () => {
    const text = encodeURIComponent(
      `*Jadwal Kegiatan: ${event.title}*\n\n📅 ${formattedDateString}\n⏰ ${event.time}\n📍 ${event.location}\n\nLihat detail kegiatan di Maharakyat:\n${currentUrl}`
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
            {/* Header Meta */}
            <div className="event-modal-header-meta">
              {event.partnerName && (
                <span className="event-partner-tag">
                  🤝 {event.partnerName}
                </span>
              )}
              <span className="event-date-badge">
                📅 {formattedDateString}
              </span>
            </div>

            <h2 className="event-modal-title">{event.title}</h2>

            {/* Event Time & Location Bar */}
            <div className="event-modal-info-box">
              <div className="event-info-item">
                <span className="event-info-icon">⏰</span>
                <div>
                  <strong>Waktu:</strong>
                  <p>{event.time}</p>
                </div>
              </div>

              <div className="event-info-item">
                <span className="event-info-icon">📍</span>
                <div>
                  <strong>Lokasi Tempat:</strong>
                  <p>{event.location}</p>
                  {event.gmapsUrl && (
                    <a
                      href={event.gmapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gmaps-link-btn"
                    >
                      🗺️ Buka di Google Maps ↗
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Event Description */}
            <div className="event-modal-description">
              <h3>Keterangan Kegiatan</h3>
              <p>{event.description}</p>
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
                  📅 Google Calendar
                </a>
                <button
                  className="btn btn-calendar-ical"
                  onClick={() => downloadIcsFile(calendarData)}
                >
                  📥 Simpan ke HP (.ics)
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
              <p className="toast-inline">✅ {toastMessage}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
