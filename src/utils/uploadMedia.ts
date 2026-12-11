export const MAX_VIDEO_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB (matches server Multer limit)
export const MAX_THUMBNAIL_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (matches server MAX_THUMBNAIL_SIZE_BYTES)

export const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.mkv'] as const;
export const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/ogg'
] as const;

export const ALLOWED_THUMBNAIL_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const ALLOWED_THUMBNAIL_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp'
] as const;

export interface FileLike {
  name: string;
  type: string;
  size: number;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export interface GeneratedVideoFrame {
  id: string;
  label: string;
  timestampSec: number;
  previewUrl: string;
  file: File;
}

export interface EffectiveThumbnail {
  source: 'custom' | 'generated' | 'preset';
  previewUrl: string;
  badgeLabel: string;
  uploadFile: File | null;
  presetUrl?: string;
}

function getLowerExtension(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  return dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';
}

export function validateVideoFile(file: FileLike | null | undefined): FileValidationResult {
  if (!file) {
    return { valid: false, error: 'No video file selected.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected video file is empty.' };
  }
  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    return { valid: false, error: 'Video file size must be 500MB or smaller.' };
  }

  const ext = getLowerExtension(file.name || '');
  const mime = (file.type || '').toLowerCase().trim();

  const hasValidExt = (ALLOWED_VIDEO_EXTENSIONS as readonly string[]).includes(ext);
  const hasValidMime =
    (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(mime) || mime.startsWith('video/');

  // Reject explicitly non-video MIME types (e.g., text/plain, image/png, application/pdf)
  if (mime && !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported video format. Please select an MP4, WebM, MOV, or MKV video.'
    };
  }

  if (!hasValidExt && !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported video format. Please select an MP4, WebM, MOV, or MKV video.'
    };
  }

  return { valid: true };
}

export function validateThumbnailFile(
  file: FileLike | null | undefined,
  maxBytes: number = MAX_THUMBNAIL_SIZE_BYTES
): FileValidationResult {
  if (!file) {
    return { valid: false, error: 'No image file selected.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected thumbnail image is empty.' };
  }
  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `Thumbnail image exceeds the ${limitMb}MB limit. Please choose a smaller image.`
    };
  }

  const ext = getLowerExtension(file.name || '');
  const mime = (file.type || '').toLowerCase().trim();

  const hasValidExt = (ALLOWED_THUMBNAIL_EXTENSIONS as readonly string[]).includes(ext);
  const hasValidMime = (ALLOWED_THUMBNAIL_MIME_TYPES as readonly string[]).includes(mime);

  // If browser reports a MIME type, require it to be JPEG, PNG, or WebP
  if (mime && !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported image format. Please choose a JPG, PNG, or WebP image.'
    };
  }

  // Require a valid extension as well (or valid MIME when extension is omitted by gallery picker)
  if (!hasValidExt && !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported image format. Please choose a JPG, PNG, or WebP image.'
    };
  }

  // If extension is present and explicitly mismatched (e.g. photo.gif), reject even if MIME was empty
  if (ext && !hasValidExt) {
    return {
      valid: false,
      error: 'Unsupported image extension. Supported formats: JPG, JPEG, PNG, WebP.'
    };
  }

  return { valid: true };
}

export function formatMediaDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSizeMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0.0 MB';
  }
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) {
    return '< 0.1 MB';
  }
  return `${mb.toFixed(1)} MB`;
}

export function resolveEffectiveThumbnail(params: {
  customFile: File | null;
  customPreviewUrl: string;
  generatedFrames: GeneratedVideoFrame[];
  selectedFrameId: string | null;
  presetThumbnailUrl: string;
  preferPreset?: boolean;
}): EffectiveThumbnail {
  const {
    customFile,
    customPreviewUrl,
    generatedFrames,
    selectedFrameId,
    presetThumbnailUrl,
    preferPreset = false
  } = params;

  if (customFile && customPreviewUrl) {
    return {
      source: 'custom',
      previewUrl: customPreviewUrl,
      badgeLabel: 'Custom Thumbnail',
      uploadFile: customFile
    };
  }

  if (!preferPreset && generatedFrames.length > 0) {
    const activeFrame =
      (selectedFrameId ? generatedFrames.find((f) => f.id === selectedFrameId) : undefined) ||
      generatedFrames[0];
    return {
      source: 'generated',
      previewUrl: activeFrame.previewUrl,
      badgeLabel: activeFrame.label,
      uploadFile: activeFrame.file
    };
  }

  return {
    source: 'preset',
    previewUrl: presetThumbnailUrl,
    badgeLabel: 'Preset Thumbnail',
    uploadFile: null,
    presetUrl: presetThumbnailUrl
  };
}

export function revokeGeneratedFrameUrls(frames: GeneratedVideoFrame[]): void {
  for (const frame of frames) {
    if (frame.previewUrl) {
      try {
        URL.revokeObjectURL(frame.previewUrl);
      } catch {}
    }
  }
}

export async function extractVideoFrameThumbnails(
  videoUrl: string,
  options?: { count?: number; signal?: AbortSignal }
): Promise<GeneratedVideoFrame[]> {
  if (typeof document === 'undefined' || !videoUrl) {
    return [];
  }

  const count = Math.max(1, Math.min(4, options?.count ?? 4));
  const signal = options?.signal;

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    let settled = false;
    const extracted: GeneratedVideoFrame[] = [];

    const cleanup = () => {
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {}
    };

    const finish = (frames: GeneratedVideoFrame[]) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(frames);
    };

    const timeoutId = window.setTimeout(() => {
      finish(extracted);
    }, 8000);

    if (signal) {
      if (signal.aborted) {
        window.clearTimeout(timeoutId);
        finish([]);
        return;
      }
      signal.addEventListener(
        'abort',
        () => {
          window.clearTimeout(timeoutId);
          revokeGeneratedFrameUrls(extracted);
          finish([]);
        },
        { once: true }
      );
    }

    video.onerror = () => {
      window.clearTimeout(timeoutId);
      finish([]);
    };

    video.onloadeddata = async () => {
      if (signal?.aborted) return;

      const width = video.videoWidth || 640;
      const height = video.videoHeight || 360;
      if (width <= 0 || height <= 0) {
        window.clearTimeout(timeoutId);
        finish([]);
        return;
      }

      const maxWidth = 640;
      const scale = width > maxWidth ? maxWidth / width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        window.clearTimeout(timeoutId);
        finish([]);
        return;
      }

      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const fractions = [0.1, 0.35, 0.62, 0.85].slice(0, count);
      const targets =
        duration > 0.3
          ? fractions.map((f) => Math.min(Math.max(0.05, duration * f), Math.max(0.05, duration - 0.05)))
          : [0];

      const captureCurrentFrame = (index: number, timestampSec: number): Promise<void> =>
        new Promise((res) => {
          try {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(
              (blob) => {
                if (blob && !signal?.aborted) {
                  const frameUrl = URL.createObjectURL(blob);
                  const frameFile = new File([blob], `generated_frame_${index + 1}.jpg`, {
                    type: 'image/jpeg'
                  });
                  extracted.push({
                    id: `frame_${index + 1}`,
                    label: `Generated Frame ${index + 1}`,
                    timestampSec,
                    previewUrl: frameUrl,
                    file: frameFile
                  });
                }
                res();
              },
              'image/jpeg',
              0.86
            );
          } catch {
            res();
          }
        });

      for (let i = 0; i < targets.length; i++) {
        if (signal?.aborted) break;
        const targetTime = targets[i];
        if (Math.abs(video.currentTime - targetTime) > 0.05) {
          await new Promise<void>((seekResolve) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              seekResolve();
            };
            video.addEventListener('seeked', onSeeked, { once: true });
            try {
              video.currentTime = targetTime;
            } catch {
              video.removeEventListener('seeked', onSeeked);
              seekResolve();
            }
          });
        }
        await captureCurrentFrame(i, targetTime);
      }

      window.clearTimeout(timeoutId);
      finish(extracted);
    };

    video.src = videoUrl;
  });
}
