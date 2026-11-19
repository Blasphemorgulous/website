import React from "react";
import { collection, getDocs, query, where, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { KegiatanClientView } from "./KegiatanClientView";
import type { Metadata } from "next";

export async function generateStaticParams() {
  try {
    const q = query(
      collection(db, "events"),
      where("status", "==", "published")
    );
    const snapshot = await getDocs(q);
    const params = snapshot.docs.map((d) => ({
      id: d.id,
    }));
    return [{ id: "default" }, ...params];
  } catch (err) {
    console.warn("generateStaticParams events error:", err);
    return [{ id: "default" }];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const id = resolvedParams.id;
  const siteUrl = "https://maharakyat.web.app";
  const defaultBanner = `${siteUrl}/og-banner.png`;

  try {
    const docRef = doc(db, "events", id);
    const snapshot = await getDoc(docRef);

    if (snapshot.exists()) {
      const eventData = snapshot.data();
      const title = eventData.title ? `Jadwal Kegiatan: ${eventData.title}` : "Agenda & Jadwal Kegiatan Maharakyat";
      const description = `Tanggal: ${eventData.date || ""} | Jam: ${eventData.time || ""} | Lokasi: ${eventData.location || ""}. ${eventData.description || ""}`;
      const rawCover = typeof eventData.coverImage === "string" ? eventData.coverImage : "";
      const isHttpCover = /^https?:\/\//i.test(rawCover);
      const isBase64Cover = rawCover.startsWith("data:image/");
      const hasCover = isHttpCover || isBase64Cover;
      const coverImage = isHttpCover
        ? rawCover
        : isBase64Cover
        ? `${siteUrl}/og/event-${id}.jpg`
        : defaultBanner;
      const url = `${siteUrl}/kegiatan/${id}`;

      return {
        title: `${title} — Maharakyat`,
        description,
        openGraph: {
          title,
          description,
          url,
          siteName: "Maharakyat",
          images: [
            {
              url: coverImage,
              ...(hasCover ? {} : { width: 1200, height: 630 }),
              alt: title,
            },
          ],
          type: "article",
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: [coverImage],
        },
      };
    }
  } catch (err) {
    console.warn("Error fetching event metadata:", err);
  }

  return {
    title: "Jadwal Kegiatan Komunitas — Maharakyat",
    description: "Lihat agenda dan jadwal kegiatan komunitas dari Maharakyat.",
    openGraph: {
      title: "Jadwal Kegiatan Komunitas — Maharakyat",
      description: "Lihat agenda dan jadwal kegiatan komunitas dari Maharakyat.",
      images: [defaultBanner],
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  return <KegiatanClientView eventId={resolvedParams.id} />;
}
