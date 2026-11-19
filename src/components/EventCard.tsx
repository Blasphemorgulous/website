"use client";

import React from "react";
import { EventItem } from "./EventModal";

interface EventCardProps {
  event: EventItem;
  onClick: (event: EventItem) => void;
}

export function EventCard({ event, onClick }: EventCardProps) {
  const formattedDate = (() => {
    try {
      const [y, m, d] = event.date.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return event.date;
    }
  })();

  return (
    <div className="event-card animate-fade-in" onClick={() => onClick(event)}>
      {event.coverImage ? (
        <div className="event-card-cover-wrapper">
          <img
            src={event.coverImage}
            alt={event.title}
            className="event-card-cover"
          />
          {event.partnerName && (
            <span className="event-card-partner-badge">
              {event.partnerName}
            </span>
          )}
        </div>
      ) : (
        <div className="event-card-cover-placeholder">
          {event.partnerName && (
            <span className="event-card-partner-badge">
              {event.partnerName}
            </span>
          )}
        </div>
      )}

      <div className="event-card-body">
        <div className="event-card-date-bar">
          <span className="event-date-chip">{formattedDate}</span>
          <span className="event-time-chip">{event.time}</span>
          {event.notulensi && (
            <span
              className="event-time-chip"
              style={{ background: "rgba(34, 197, 94, 0.15)", color: "#4ade80", fontWeight: 600 }}
            >
              📝 Ada Notulensi
            </span>
          )}
          {event.articleSlug && (
            <span
              className="event-time-chip"
              style={{ background: "rgba(178, 34, 34, 0.2)", color: "var(--color-primary-light)", fontWeight: 600 }}
            >
              📖 Ada Artikel Kajian
            </span>
          )}
          {(event.attendees || 0) > 0 && (
            <span className="event-time-chip" title="Jumlah konfirmasi hadir">
              👥 {event.attendees} hadir
            </span>
          )}
        </div>

        <h3 className="event-card-title">{event.title}</h3>

        <p className="event-card-location">{event.location}</p>

        <div className="event-card-footer">
          <span className="btn-detail-link">Detail Kegiatan &amp; Kalender ↗</span>
        </div>
      </div>
    </div>
  );
}
