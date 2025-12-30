
export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  mimeType?: string; // 'image/jpeg' | 'image/png' | 'image/webp'
}

/**
 * Compresses an image file with smart resizing and format handling.
 * - Preserves PNG transparency automatically.
 * - Resizes within a bounding box (maxWidth x maxHeight).
 * - Handles FileReader and Image load errors gracefully.
 */
export const compressImage = (
  file: File, 
  optionsOrWidth: CompressionOptions | number = {} 
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    // 1. Strict File Validation
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error("Invalid file type: Not an image"));
      return;
    }

    // 2. Configuration Normalization
    let config: CompressionOptions = {
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 0.7,
      mimeType: 'image/jpeg'
    };

    // Support legacy signature: compressImage(file, maxWidth)
    if (typeof optionsOrWidth === 'number') {
      config.maxWidth = optionsOrWidth;
      config.maxHeight = optionsOrWidth; // Assume square box for single dimension
    } else {
      config = { ...config, ...optionsOrWidth };
    }

    // Smart Format Detection: Keep PNG if source is PNG (to preserve transparency)
    // unless explicitly overridden in options.
    if (file.type === 'image/png' && (!optionsOrWidth || (typeof optionsOrWidth === 'object' && !optionsOrWidth.mimeType))) {
        config.mimeType = 'image/png';
    }

    const reader = new FileReader();

    // 3. Error Handling: File Read
    reader.onerror = () => reject(new Error(`Failed to read file: ${reader.error?.message || 'Unknown error'}`));

    reader.onload = (event) => {
      const result = event.target?.result;
      
      // Type Safety Check
      if (!result || typeof result !== 'string') {
        reject(new Error("FileReader result is empty or invalid"));
        return;
      }

      const img = new Image();

      // 4. Error Handling: Image Load (e.g., corrupted data)
      img.onerror = () => reject(new Error("Failed to load image data"));

      img.onload = () => {
        try {
            // 5. Dimension Calculation (Aspect Ratio Preserved)
            let { width, height } = img;
            const maxWidth = config.maxWidth!;
            const maxHeight = config.maxHeight!;

            if (width > maxWidth || height > maxHeight) {
                const ratio = Math.min(maxWidth / width, maxHeight / height);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
            }

            // 6. Canvas Rendering
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error("Canvas context unavailable");

            // Quality Optimization
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            // Handle Transparency for JPEG target
            if (config.mimeType === 'image/jpeg') {
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, width, height);
            }

            ctx.drawImage(img, 0, 0, width, height);

            // 7. Blob Output
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("Image compression resulted in empty data"));
                    }
                },
                config.mimeType,
                config.quality
            );
        } catch (err: any) {
            reject(new Error(`Compression processing failed: ${err.message}`));
        }
      };

      img.src = result;
    };

    reader.readAsDataURL(file);
  });
};
