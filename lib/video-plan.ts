export const MAX_SECONDS = 90;
export const MAX_BYTES = 48 * 1024 * 1024; // igual al límite del almacén
const MAX_LONG_SIDE = 1920;
const TARGET_BITRATE = 7_000_000;
const AUDIO_BITRATE = 192_000;

type Source = { width: number; height: number; seconds: number; bytes: number; codec: string | null };

/**
 * Decide cómo optimizar un video.
 * Si ya está bien (H.264, hasta 1080p y peso razonable) se conserva la imagen intacta;
 * si no, se convierte a 1080p con la mejor calidad que quepa en el límite.
 */
export function planVideo(s: Source): { copy: true } | { copy: false; width: number; height: number; bitrate: number } {
  const long = Math.max(s.width, s.height);
  const sourceBitrate = (s.bytes * 8) / s.seconds;
  if (s.codec === "avc" && long <= MAX_LONG_SIDE && sourceBitrate <= TARGET_BITRATE * 1.2 && s.bytes <= MAX_BYTES * 0.97) {
    return { copy: true };
  }
  const scale = Math.min(1, MAX_LONG_SIDE / long);
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  const room = (MAX_BYTES * 8 * 0.88) / s.seconds - AUDIO_BITRATE;
  return { copy: false, width: even(s.width), height: even(s.height), bitrate: Math.round(Math.min(TARGET_BITRATE, room)) };
}
