// Menghasilkan public/robots.txt, public/sitemap.xml, dan public/feed.xml (RSS 2.0)
// secara otomatis dari konten terbit di Firestore setiap kali `npm run build` dijalankan.
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const PROJECT = "maharakyat-53d82";
const SITE_URL = "https://maharakyat.web.app";
const FIRESTORE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`;

const CATEGORIES = [
  "opini", "analisis", "berita", "edukasi", "budaya",
  "politik", "sosial", "ekonomi", "teknologi", "lainnya",
];

function escapeXml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function fetchPublished(collectionId) {
  try {
    const res = await fetch(FIRESTORE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: {
            fieldFilter: {
              field: { fieldPath: "status" },
              op: "EQUAL",
              value: { stringValue: "published" },
            },
          },
        },
      }),
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return rows.filter((r) => r.document).map((r) => r.document);
  } catch (err) {
    console.warn(`generate-seo: gagal mengambil ${collectionId}:`, err.message);
    return [];
  }
}

function getStr(fields, key) {
  return fields?.[key]?.stringValue || "";
}

function getIsoDate(fields, key) {
  const ts = fields?.[key]?.timestampValue;
  if (ts) return new Date(ts).toISOString();
  return new Date().toISOString();
}

const articleDocs = await fetchPublished("articles");
const eventDocs = await fetchPublished("events");

// Ekstrak coverImage Base64 ke file statis public/og/*.jpg agar WhatsApp/FB/Twitter
// selalu mendapat URL gambar https://maharakyat.web.app/og/... yang valid.
mkdirSync(resolve("public/og"), { recursive: true });

function saveBase64OgImage(dataUrl, filename) {
  const m = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(dataUrl || "");
  if (!m) return false;
  try {
    writeFileSync(resolve("public/og", filename), Buffer.from(m[1], "base64"));
    return true;
  } catch {
    return false;
  }
}

let ogCount = 0;

const articles = articleDocs
  .map((doc) => {
    const f = doc.fields || {};
    const slug = getStr(f, "slug");
    const coverImage = getStr(f, "coverImage");
    if (slug && coverImage.startsWith("data:image/")) {
      if (saveBase64OgImage(coverImage, `article-${slug}.jpg`)) ogCount++;
    }
    return {
      slug,
      title: getStr(f, "title"),
      excerpt: getStr(f, "excerpt"),
      author: getStr(f, "author"),
      category: getStr(f, "category"),
      publishedAt: getIsoDate(f, "publishedAt"),
    };
  })
  .filter((a) => a.slug)
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

const events = eventDocs.map((doc) => {
  const id = doc.name.split("/").pop();
  const f = doc.fields || {};
  const coverImage = getStr(f, "coverImage");
  if (id && coverImage.startsWith("data:image/")) {
    if (saveBase64OgImage(coverImage, `event-${id}.jpg`)) ogCount++;
  }
  return {
    id,
    createdAt: getIsoDate(f, "createdAt"),
  };
});

// 1. robots.txt
const robotsTxt = `User-agent: *
Allow: /
Disallow: /admin

Sitemap: ${SITE_URL}/sitemap.xml
`;
writeFileSync(resolve("public/robots.txt"), robotsTxt, "utf8");

// 2. sitemap.xml
const nowIso = new Date().toISOString();
const staticPaths = ["/", "/about", "/submit", ...CATEGORIES.map((c) => `/kategori/${c}`)];

const urlEntries = [
  ...staticPaths.map(
    (p) => `  <url>
    <loc>${SITE_URL}${p}</loc>
    <lastmod>${nowIso}</lastmod>
  </url>`
  ),
  ...articles.map(
    (a) => `  <url>
    <loc>${SITE_URL}/artikel/${escapeXml(a.slug)}</loc>
    <lastmod>${a.publishedAt}</lastmod>
  </url>`
  ),
  ...events.map(
    (e) => `  <url>
    <loc>${SITE_URL}/kegiatan/${escapeXml(e.id)}</loc>
    <lastmod>${e.createdAt}</lastmod>
  </url>`
  ),
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries.join("\n")}
</urlset>
`;
writeFileSync(resolve("public/sitemap.xml"), sitemapXml, "utf8");

// 3. feed.xml (RSS 2.0)
const rssItems = articles.slice(0, 50).map(
  (a) => `    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${SITE_URL}/artikel/${escapeXml(a.slug)}</link>
      <guid isPermaLink="true">${SITE_URL}/artikel/${escapeXml(a.slug)}</guid>
      <description>${escapeXml(a.excerpt)}</description>
      <author>${escapeXml(a.author)}</author>
      <category>${escapeXml(a.category)}</category>
      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
    </item>`
);

const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Maharakyat — Platform Publikasi Kolektif</title>
    <link>${SITE_URL}</link>
    <description>Kanal publikasi resmi Maharakyat. Baca artikel, opini, dan analisis dari kontributor kolektif — ditulis oleh rakyat, untuk rakyat.</description>
    <language>id-ID</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems.join("\n")}
  </channel>
</rss>
`;
writeFileSync(resolve("public/feed.xml"), feedXml, "utf8");

console.log(`SEO generated: ${articles.length} articles, ${events.length} events, ${ogCount} OG thumbnails extracted.`);
