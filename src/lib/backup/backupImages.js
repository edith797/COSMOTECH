// Shrinks an image to a small JPEG so it does not bloat every PDF.
// Returns null when the image is missing, since a logo is optional.
async function loadImage(src, maxSize) {
  if (!src) return null;
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = src;
    await image.decode();

    const scale = Math.min(
      1,
      maxSize / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return {
      data: canvas.toDataURL("image/jpeg", 0.85),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

export async function loadBackupImages(settings) {
  const [settingsLogo, watermark, ...brands] = await Promise.all([
    loadImage(settings?.company_logo_url, 400),
    loadImage("/company-logo.webp", 400),
    ...[1, 2, 3, 4].map((n) => loadImage(`/logos/brand${n}.png`, 300)),
  ]);
  return {
    logo: settingsLogo || watermark,
    watermark,
    brands: brands.filter(Boolean),
  };
}
