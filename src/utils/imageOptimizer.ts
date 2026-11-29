export const MAX_CLIENT_IMAGE_DIMENSION = 1440;
export const OPTIMIZE_SIZE_THRESHOLD_BYTES = 450 * 1024; // 450 KB
export const MAX_TOTAL_UPLOAD_BYTES = 24 * 1024 * 1024; // Hard cap
export const TARGET_BATCH_UPLOAD_BYTES = 4 * 1024 * 1024; // Keeps multi-side uploads fast across proxies

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_CLIENT_IMAGE_DIMENSION
): { width: number; height: number; scaled: boolean } {
  if (width <= 0 || height <= 0) {
    return { width: 0, height: 0, scaled: false };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width, height, scaled: false };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: true,
  };
}

export function shouldOptimizeImage(
  sizeBytes: number,
  width: number,
  height: number,
  thresholdBytes: number = OPTIMIZE_SIZE_THRESHOLD_BYTES,
  maxDimension: number = MAX_CLIENT_IMAGE_DIMENSION
): boolean {
  if (sizeBytes > thresholdBytes) return true;
  if (Math.max(width, height) > maxDimension) return true;
  return false;
}

/**
 * Ensures a File is backed by an in-memory buffer (preventing browser stale file-handle
 * errors like ERR_UPLOAD_FILE_CHANGED on FormData retries) and downscales oversized
 * photos before upload so multi-side inspections never hit proxy limits or timeouts.
 */
export async function optimizeImageForUpload(
  file: File,
  options: {
    maxDimension?: number;
    thresholdBytes?: number;
    jpegQuality?: number;
  } = {}
): Promise<File> {
  const maxDimension = options.maxDimension ?? MAX_CLIENT_IMAGE_DIMENSION;
  const thresholdBytes = options.thresholdBytes ?? OPTIMIZE_SIZE_THRESHOLD_BYTES;
  const jpegQuality = options.jpegQuality ?? 0.82;

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  // Always clone small files into an in-memory File so FormData retries are safe
  const cloneIntoMemory = async (): Promise<File> => {
    try {
      const buf = await file.arrayBuffer();
      return new File([buf], file.name, {
        type: file.type || 'image/jpeg',
        lastModified: file.lastModified || Date.now(),
      });
    } catch {
      return file;
    }
  };

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = url;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;

    if (!shouldOptimizeImage(file.size, natW, natH, thresholdBytes, maxDimension)) {
      return await cloneIntoMemory();
    }

    const { width, height } = computeScaledDimensions(natW, natH, maxDimension);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return await cloneIntoMemory();
    }

    // White background ensures transparent PNGs convert cleanly to crisp JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', jpegQuality)
    );
    if (!blob) {
      return await cloneIntoMemory();
    }

    // Only keep the re-encoded JPEG if we resized dimensions OR actually reduced size
    if (blob.size >= file.size && width === natW && height === natH) {
      return await cloneIntoMemory();
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'package-image';
    return new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } catch {
    return await cloneIntoMemory();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function optimizeImagesForUploadBatch(files: File[]): Promise<File[]> {
  const pass1 = await Promise.all(files.map((file) => optimizeImageForUpload(file)));
  const totalPass1 = pass1.reduce((acc, f) => acc + f.size, 0);
  if (totalPass1 <= TARGET_BATCH_UPLOAD_BYTES) {
    return pass1;
  }
  return Promise.all(
    pass1.map((file) =>
      optimizeImageForUpload(file, {
        maxDimension: 1120,
        thresholdBytes: 240 * 1024,
        jpegQuality: 0.72,
      })
    )
  );
}
