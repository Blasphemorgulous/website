"use client";

import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { EventModal, EventItem } from "@/components/EventModal";
import { useRouter } from "next/navigation";

export function KegiatanClientView({ eventId }: { eventId: string }) {
  const [eventData, setEventData] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const snap = await getDoc(doc(db, "events", eventId));
        if (snap.exists()) {
          setEventData({ id: snap.id, ...snap.data() } as EventItem);
        }
      } catch (err) {
        console.error("Error fetching event:", err);
      } finally {
        setLoading(false);
      }
    };
    if (eventId) fetchEvent();
  }, [eventId]);

  const handleClose = () => {
    router.push("/");
  };

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner" />
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="empty-state" style={{ padding: "4rem 1rem", textAlign: "center" }}>
        <h2>Kegiatan Tidak Ditemukan</h2>
        <p>Jadwal kegiatan ini mungkin sudah dihapus atau tidak tersedia.</p>
        <button className="btn btn-primary" onClick={() => router.push("/")} style={{ marginTop: "1rem" }}>
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  return (
    <EventModal event={eventData} onClose={handleClose} />
  );
}
