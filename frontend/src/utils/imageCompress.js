/**
 * Compresses large image files client-side before uploading to prevent
 * slow mobile connections or Multer size limits from dropping uploads.
 */
export async function compressImageFile(
  file,
  {
    maxDimension = 1920,
    quality = 0.85,
    skipBelowBytes = 1024 * 1024, // 1 MB
  } = {}
) {
  if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/')) {
    return file;
  }
  // Leave GIFs/SVGs or already-small files untouched
  if (file.type === 'image/gif' || file.type === 'image/svg+xml' || file.size <= skipBelowBytes) {
    return file;
  }

  let objectUrl = '';
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = objectUrl;
    });

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) return file;

    let targetW = origW;
    let targetH = origH;
    if (origW > maxDimension || origH > maxDimension) {
      if (origW >= origH) {
        targetW = maxDimension;
        targetH = Math.round((origH * maxDimension) / origW);
      } else {
        targetH = maxDimension;
        targetW = Math.round((origW * maxDimension) / origH);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const outType = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

    const blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), outType, quality)
    );
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
    const ext = outType === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${baseName}.${ext}`, {
      type: outType,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
