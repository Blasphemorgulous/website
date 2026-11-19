import type { Metadata } from "next";
import "./globals.css";
import { ClientLayout } from "./ClientLayout";

export const metadata: Metadata = {
  title: "Maharakyat — Platform Publikasi Kolektif",
  description:
    "Kanal publikasi resmi Maharakyat. Baca artikel, opini, dan analisis dari kontributor kolektif — ditulis oleh rakyat, untuk rakyat.",
  metadataBase: new URL("https://maharakyat.web.app"),
  icons: {
    icon: [
      { url: "/logo-white.png" },
      { url: "/logo-white.png", type: "image/png" },
    ],
    shortcut: "/logo-white.png",
    apple: "/logo-white.png",
  },
  openGraph: {
    title: "Maharakyat — Platform Publikasi Kolektif",
    description:
      "Kanal publikasi resmi Maharakyat. Baca artikel, opini, dan analisis dari kontributor kolektif.",
    url: "https://maharakyat.web.app",
    siteName: "Maharakyat",
    images: [
      {
        url: "/og-banner.png",
        width: 1200,
        height: 630,
        alt: "Maharakyat Logo & Banner",
      },
    ],
    locale: "id_ID",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Maharakyat — Platform Publikasi Kolektif",
    description:
      "Kanal publikasi resmi Maharakyat. Baca artikel, opini, dan analisis dari kontributor kolektif.",
    images: ["/og-banner.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#b22222" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="icon" href="/logo-white.png" type="image/png" sizes="any" />
        <link rel="apple-touch-icon" href="/logo-white.png" />
        <link rel="alternate" type="application/rss+xml" title="Maharakyat RSS Feed" href="/feed.xml" />
      </head>
      <body>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
