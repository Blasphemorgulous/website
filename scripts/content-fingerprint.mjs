// Menghitung "sidik jari" konten yang sudah terbit (artikel + kegiatan).
// Dipakai GitHub Actions untuk memutuskan perlu build+deploy ulang atau tidak,
// supaya meta tag OG (thumbnail) tiap artikel/kegiatan baru ikut ter-generate.
import { createHash } from "node:crypto";

const PROJECT = "maharakyat-53d82";
const URL = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`;

async function fetchPublished(collectionId, fields) {
  const res = await fetch(URL, {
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
        select: { fields: fields.map((fieldPath) => ({ fieldPath })) },
        orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }],
      },
    }),
  });
  if (!res.ok) throw new Error(`Firestore ${collectionId}: ${res.status} ${await res.text()}`);
  const rows = await res.json();
  return rows.filter((r) => r.document).map((r) => r.document);
}

const articles = await fetchPublished("articles", ["slug", "title", "coverImage", "excerpt"]);
const events = await fetchPublished("events", ["title", "date", "time", "location", "coverImage", "description"]);

const hash = createHash("sha256")
  .update(JSON.stringify({ articles, events }))
  .digest("hex")
  .slice(0, 16);

console.log(hash);
