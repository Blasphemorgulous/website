export function compressImageToBase64(
  file: File,
  maxWidth = 1000,
  quality = 0.75
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = document.createElement("img");
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

/**
 * Mencoba upload ke catbox.moe; bila diblokir CORS browser atau gagal jaringan,
 * otomatis kembali memakai data URL hasil kompresi supaya upload di browser tidak pernah gagal.
 * Saat `npm run build` (GitHub Actions), script `generate-seo.mjs` otomatis mengekstrak
 * cover Base64 menjadi file statis `/og/article-<slug>.jpg` untuk thumbnail OpenGraph (WhatsApp/FB).
 */
export async function uploadToCloudHost(base64Data: string): Promise<string> {
  try {
    const res = await fetch(base64Data);
    const blob = await res.blob();
    const formData = new FormData();
    formData.append("reqtype", "fileupload");
    formData.append("fileToUpload", blob, `img-${Date.now()}.jpg`);

    const uploadRes = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      body: formData,
    });

    const url = await uploadRes.text();
    if (url && url.startsWith("https://files.catbox.moe/")) {
      return url.trim();
    }
  } catch {
    // Browser CORS / network fallback -> gunakan compressed base64
  }
  return base64Data;
}

export async function uploadImageFile(
  file: File,
  maxWidth = 800,
  quality = 0.72
): Promise<string> {
  const compressed = await compressImageToBase64(file, maxWidth, quality);
  return uploadToCloudHost(compressed);
}
