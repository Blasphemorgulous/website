import type { Metadata } from "next";
import "./globals.css";
import { ClientLayout } from "./ClientLayout";

export const metadata: Metadata = {
  title: "Maharakyat — Platform Publikasi Kolektif",
  description:
    "Kanal publikasi resmi Maharakyat. Baca artikel, opini, dan analisis dari kontributor kolektif — ditulis oleh rakyat, untuk rakyat.",
  metadataBase: new URL("https://maharakyat.web.app"),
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
    <html lang="id" data-scroll-behavior="smooth">
      <body>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
