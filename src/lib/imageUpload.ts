export function compressImageToBase64(file: File, maxWidth = 1200): Promise<string> {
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
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

/** Upload ke catbox.moe. Melempar error jika gagal (tanpa fallback Base64). */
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
  } catch (err) {
    console.warn("Cloud image upload error:", err);
  }
  throw new Error("upload-failed");
}

export async function uploadImageFile(file: File, maxWidth = 1200): Promise<string> {
  const compressed = await compressImageToBase64(file, maxWidth);
  return uploadToCloudHost(compressed);
}
