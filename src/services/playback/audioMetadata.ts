import type { AudioFileMetadata } from '../../types/music.ts';

/**
 * Pure binary parsers for reading real audio stream metadata from local files
 * without ever fabricating sample rate, bit depth, bitrate, or Hi-Res labels.
 */

const LOSSLESS_CODECS = new Set(['FLAC', 'WAV', 'ALAC', 'AIFF', 'PCM']);

export function deriveQualityLabel(meta: {
  codec?: string;
  sampleRate?: number;
  bitDepth?: number;
  bitrateKbps?: number;
}): { qualityLabel?: string; isHiRes: boolean } {
  const codec = meta.codec?.toUpperCase();
  if (!codec) return { isHiRes: false };

  const isLossless = LOSSLESS_CODECS.has(codec);
  if (isLossless) {
    // Only claim Hi-Res Lossless when verified metadata exceeds CD quality (16-bit / 48 kHz)
    const verifiedBitDepth = typeof meta.bitDepth === 'number' && meta.bitDepth >= 24;
    const verifiedSampleRate = typeof meta.sampleRate === 'number' && meta.sampleRate > 48_000;
    if (verifiedBitDepth || verifiedSampleRate) {
      return { qualityLabel: 'Hi-Res Lossless', isHiRes: true };
    }
    if (typeof meta.bitDepth === 'number' && typeof meta.sampleRate === 'number') {
      return { qualityLabel: 'Lossless', isHiRes: false };
    }
    return { isHiRes: false };
  }

  if (typeof meta.bitrateKbps === 'number' && meta.bitrateKbps > 0) {
    return { qualityLabel: `${Math.round(meta.bitrateKbps)} kbps`, isHiRes: false };
  }

  return { isHiRes: false };
}

export function parseFlacStreamInfo(
  bytes: Uint8Array,
  fileSizeBytes?: number,
): AudioFileMetadata | null {
  // Minimum FLAC header: "fLaC" (4) + block header (4) + STREAMINFO (34) = 42 bytes
  if (bytes.byteLength < 42) return null;
  if (bytes[0] !== 0x66 || bytes[1] !== 0x4c || bytes[2] !== 0x61 || bytes[3] !== 0x43) {
    return null;
  }

  const blockType = bytes[4] & 0x7f;
  const blockLength = (bytes[5] << 16) | (bytes[6] << 8) | bytes[7];
  if (blockType !== 0 || blockLength < 34) return null;

  // STREAMINFO begins at offset 8; sample rate (20 bits), channels (3 bits), bit depth (5 bits),
  // total samples (36 bits) start at offset 8 + 10 = 18.
  const o = 18;
  const sampleRate = (bytes[o] << 12) | (bytes[o + 1] << 4) | (bytes[o + 2] >> 4);
  const channels = ((bytes[o + 2] >> 1) & 0x07) + 1;
  const bitDepth = (((bytes[o + 2] & 0x01) << 4) | (bytes[o + 3] >> 4)) + 1;

  const totalSamplesHigh = bytes[o + 3] & 0x0f;
  const totalSamplesLow =
    bytes[o + 4] * 0x1000000 + bytes[o + 5] * 0x10000 + bytes[o + 6] * 0x100 + bytes[o + 7];
  const totalSamples = totalSamplesHigh * 0x100000000 + totalSamplesLow;

  if (sampleRate <= 0 || bitDepth <= 0) return null;

  const durationSeconds = totalSamples > 0 ? totalSamples / sampleRate : undefined;
  const bitrateKbps =
    fileSizeBytes && durationSeconds && durationSeconds > 0
      ? Math.round((fileSizeBytes * 8) / durationSeconds / 1000)
      : undefined;

  const { qualityLabel, isHiRes } = deriveQualityLabel({
    codec: 'FLAC',
    sampleRate,
    bitDepth,
    bitrateKbps,
  });

  return {
    codec: 'FLAC',
    sampleRate,
    bitDepth,
    channels,
    bitrateKbps,
    durationSeconds,
    qualityLabel,
    isHiRes,
    verified: true,
  };
}

export function parseWavHeader(
  bytes: Uint8Array,
  fileSizeBytes?: number,
): AudioFileMetadata | null {
  if (bytes.byteLength < 44) return null;
  const riff =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const wave =
    bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45;
  if (!riff || !wave) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let channels: number | undefined;
  let sampleRate: number | undefined;
  let bitDepth: number | undefined;
  let byteRate: number | undefined;
  let dataSize: number | undefined;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;

    if (chunkId === 'fmt ' && bodyStart + 16 <= bytes.byteLength) {
      channels = view.getUint16(bodyStart + 2, true);
      sampleRate = view.getUint32(bodyStart + 4, true);
      byteRate = view.getUint32(bodyStart + 8, true);
      bitDepth = view.getUint16(bodyStart + 14, true);
    } else if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (!sampleRate || !bitDepth || !channels) return null;

  const bitrateKbps = byteRate ? Math.round((byteRate * 8) / 1000) : undefined;
  const durationSeconds =
    byteRate && byteRate > 0 && (dataSize || fileSizeBytes)
      ? (dataSize ?? Math.max(0, (fileSizeBytes ?? 0) - 44)) / byteRate
      : undefined;

  const { qualityLabel, isHiRes } = deriveQualityLabel({
    codec: 'WAV',
    sampleRate,
    bitDepth,
    bitrateKbps,
  });

  return {
    codec: 'WAV',
    sampleRate,
    bitDepth,
    channels,
    bitrateKbps,
    durationSeconds,
    qualityLabel,
    isHiRes,
    verified: true,
  };
}

function inferCodecFromFileNameOrMime(fileName: string, mimeType: string): string | undefined {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'flac' || mimeType === 'audio/flac' || mimeType === 'audio/x-flac') return 'FLAC';
  if (ext === 'wav' || mimeType === 'audio/wav' || mimeType === 'audio/x-wav') return 'WAV';
  if (ext === 'mp3' || mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') return 'MP3';
  if (ext === 'm4a' || mimeType === 'audio/mp4' || mimeType === 'audio/x-m4a') return 'AAC/ALAC';
  if (ext === 'aac' || mimeType === 'audio/aac') return 'AAC';
  if (ext === 'ogg' || mimeType === 'audio/ogg') return 'OGG';
  if (ext === 'opus' || mimeType === 'audio/opus') return 'OPUS';
  if (ext === 'webm' || mimeType === 'audio/webm') return 'WEBM';
  return undefined;
}

export async function inspectLocalAudioFile(file: File): Promise<AudioFileMetadata> {
  try {
    const slice = file.slice(0, Math.min(file.size, 65_536));
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    const flac = parseFlacStreamInfo(bytes, file.size);
    if (flac) return flac;

    const wav = parseWavHeader(bytes, file.size);
    if (wav) return wav;
  } catch {
    // Fall back safely to container extension/MIME without guessing Hi-Res fields
  }

  return {
    codec: inferCodecFromFileNameOrMime(file.name, file.type),
    isHiRes: false,
    verified: false,
  };
}

export function formatAudioMetaSummary(meta?: AudioFileMetadata): string | null {
  if (!meta) return null;
  const parts: string[] = [];
  if (meta.codec) parts.push(meta.codec);
  if (meta.bitDepth) parts.push(`${meta.bitDepth}-bit`);
  if (meta.sampleRate) {
    const khz = meta.sampleRate / 1000;
    parts.push(`${Number.isInteger(khz) ? khz : khz.toFixed(1)} kHz`);
  }
  if (meta.bitrateKbps && !meta.bitDepth) {
    parts.push(`${meta.bitrateKbps} kbps`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export interface BrowserAudioCapabilities {
  flac: boolean;
  wav: boolean;
  mp3: boolean;
  aac: boolean;
  ogg: boolean;
  opus: boolean;
}

export function detectBrowserAudioCapabilities(): BrowserAudioCapabilities {
  if (typeof document === 'undefined') {
    return { flac: false, wav: false, mp3: false, aac: false, ogg: false, opus: false };
  }
  const el = document.createElement('audio');
  const can = (mime: string) => {
    const res = el.canPlayType(mime);
    return res === 'probably' || res === 'maybe';
  };
  return {
    flac: can('audio/flac') || can('audio/x-flac'),
    wav: can('audio/wav'),
    mp3: can('audio/mpeg'),
    aac: can('audio/mp4; codecs="mp4a.40.2"') || can('audio/aac'),
    ogg: can('audio/ogg; codecs="vorbis"'),
    opus: can('audio/ogg; codecs="opus"') || can('audio/webm; codecs="opus"'),
  };
}
