const CONVERTIBLE_TYPES = ["image/png", "image/jpeg", "image/avif"];
const WEBP_QUALITY = 0.85;

/**
 * Convertit un fichier image (png, jpeg, avif) en WebP côté navigateur.
 * Les fichiers déjà en WebP, les autres formats (gif animé, svg...) et
 * les échecs de conversion renvoient le fichier d'origine.
 */
export async function convertImageToWebp(file: File): Promise<File> {
  if (typeof window === "undefined" || !CONVERTIBLE_TYPES.includes(file.type)) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", WEBP_QUALITY)
    );
    if (!blob || blob.type !== "image/webp") return file;

    const baseName = file.name.replace(/\.[^./\\]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch (error) {
    console.warn("Conversion WebP impossible, fichier d'origine conservé:", error);
    return file;
  }
}

export async function convertImagesToWebp(files: File[]): Promise<File[]> {
  return Promise.all(files.map(convertImageToWebp));
}
