import React from "react";
import { KategoriClientView } from "./KategoriClientView";

export function generateStaticParams() {
  return [
    { category: "opini" },
    { category: "analisis" },
    { category: "berita" },
    { category: "edukasi" },
    { category: "budaya" },
    { category: "politik" },
    { category: "sosial" },
    { category: "ekonomi" },
    { category: "teknologi" },
    { category: "lainnya" },
    { category: "default" },
  ];
}

export default function CategoryPage() {
  return <KategoriClientView />;
}
