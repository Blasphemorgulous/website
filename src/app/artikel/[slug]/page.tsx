import React from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArticleClientView } from "./ArticleClientView";
import type { Metadata } from "next";

export async function generateStaticParams() {
  try {
    const q = query(
      collection(db, "articles"),
      where("status", "==", "published")
    );
    const snapshot = await getDocs(q);
    const params = snapshot.docs.map((doc) => ({
      slug: doc.data().slug as string,
    }));
    // ALWAYS include { slug: "default" } so out/artikel/default.html is generated for client-side routing & fallback rewrites
    return [{ slug: "default" }, ...params];
  } catch (err) {
    console.warn("generateStaticParams error:", err);
    return [{ slug: "default" }];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;
  const siteUrl = "https://maharakyat.web.app";
  const defaultBanner = `${siteUrl}/og-banner.png`;

  try {
    const q = query(
      collection(db, "articles"),
      where("slug", "==", slug)
    );
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const article = snapshot.docs[0].data();
      const title = article.title || "Maharakyat";
      const description =
        article.excerpt ||
        "Artikel, opini, dan analisis dari kontributor Maharakyat.";

      // Pakai thumbnail artikel: URL http(s) langsung, atau file /og/article-<slug>.jpg hasil ekstraksi Base64 saat build
      const rawCover = typeof article.coverImage === "string" ? article.coverImage : "";
      const isHttpCover = /^https?:\/\//i.test(rawCover);
      const isBase64Cover = rawCover.startsWith("data:image/");
      const hasCover = isHttpCover || isBase64Cover;
      const coverImage = isHttpCover
        ? rawCover
        : isBase64Cover
        ? `${siteUrl}/og/article-${slug}.jpg`
        : defaultBanner;
      const url = `${siteUrl}/artikel/${slug}`;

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
              secureUrl: coverImage,
              ...(hasCover ? {} : { width: 1200, height: 630, type: "image/png" }),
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
    console.warn("generateMetadata error:", err);
  }

  return {
    title: "Maharakyat — Platform Publikasi Kolektif",
    description: "Kanal publikasi resmi Maharakyat.",
    openGraph: {
      title: "Maharakyat — Platform Publikasi Kolektif",
      description: "Kanal publikasi resmi Maharakyat.",
      images: [{ url: defaultBanner, width: 1200, height: 630 }],
    },
  };
}

export default function Page() {
  return <ArticleClientView />;
}
