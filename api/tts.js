import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { requireAuth, sendJson, parseJsonBody } from './_lib/authMiddleware.js';
import { synthesizeEdgeTts, EDGE_VOICES, EDGE_RATES } from './_lib/edgeTts.js';

const TMP_CACHE_DIR = path.join(os.tmpdir(), 'mandarin-tts-cache');

function buildFirebaseDownloadUrl(bucketName, objectPath, token) {
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(
    objectPath
  )}?alt=media&token=${encodeURIComponent(token)}`;
}

async function readTmpCache(hash) {
  try {
    const buf = await fs.readFile(path.join(TMP_CACHE_DIR, `${hash}.mp3`));
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

async function writeTmpCache(hash, buf) {
  try {
    await fs.mkdir(TMP_CACHE_DIR, { recursive: true });
    await fs.writeFile(path.join(TMP_CACHE_DIR, `${hash}.mp3`), buf);
  } catch {
    // ignore /tmp write errors
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const ctx = await requireAuth(req, res, { requireApproved: true });
  if (!ctx) return;

  let params = {};
  if (req.method === 'GET') {
    const url = new URL(req.url || '/api/tts', 'http://localhost');
    params = {
      text: url.searchParams.get('text') || '',
      voice: url.searchParams.get('voice') || 'female',
      rate: url.searchParams.get('rate') || 'normal',
    };
  } else {
    params = await parseJsonBody(req);
  }

  const text = String(params.text || '').trim();
  const voice = String(params.voice || 'female').trim().toLowerCase();
  const rate = String(params.rate || 'normal').trim().toLowerCase();

  if (!text) {
    return sendJson(res, 400, { error: 'Nội dung cần đọc (text) không được để trống.' });
  }
  if (Array.from(text).length > 120) {
    return sendJson(res, 400, { error: 'Nội dung tối đa 120 ký tự mỗi lần đọc.' });
  }
  if (!Object.prototype.hasOwnProperty.call(EDGE_VOICES, voice)) {
    return sendJson(res, 400, { error: 'Giọng đọc không hợp lệ (chỉ hỗ trợ female hoặc male).' });
  }
  if (!Object.prototype.hasOwnProperty.call(EDGE_RATES, rate)) {
    return sendJson(res, 400, { error: 'Tốc độ đọc không hợp lệ (chỉ hỗ trợ slow hoặc normal).' });
  }

  const hash = crypto.createHash('sha256').update(`${text}|${voice}|${rate}`).digest('hex');
  const objectPath = `tts-cache/${hash}.mp3`;
  // Deterministic token from hash so cached Storage objects always expose a stable CDN URL
  const downloadToken = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;

  const { storage, storageBucketName } = ctx;

  // 1. Check Firebase Storage cache first
  if (storage && storageBucketName) {
    try {
      const bucket = storage.bucket(storageBucketName);
      const file = bucket.file(objectPath);
      const [exists] = await file.exists();
      if (exists) {
        let token = downloadToken;
        try {
          const [meta] = await file.getMetadata();
          const existingTokens = meta?.metadata?.firebaseStorageDownloadTokens;
          if (existingTokens) {
            token = String(existingTokens).split(',')[0].trim();
          }
        } catch {
          // use deterministic token
        }
        return sendJson(res, 200, {
          url: buildFirebaseDownloadUrl(bucket.name, objectPath, token),
          cached: true,
          hash,
          voice,
          rate,
        });
      }
    } catch (storageCheckErr) {
      console.warn('Firebase Storage cache check skipped:', storageCheckErr.message);
    }
  }

  // 2. Check /tmp local serverless cache (covers Storage-disabled environments)
  const tmpCached = await readTmpCache(hash);
  if (tmpCached) {
    return sendJson(res, 200, {
      url: `data:audio/mpeg;base64,${tmpCached.toString('base64')}`,
      cached: true,
      storageFallback: true,
      hash,
      voice,
      rate,
    });
  }

  // 3. Synthesize MP3 via Edge Neural TTS
  let mp3Buffer;
  try {
    mp3Buffer = await synthesizeEdgeTts(text, { voice, rate });
  } catch (ttsErr) {
    console.error('Edge TTS synthesis error:', ttsErr);
    return sendJson(res, 502, {
      error: 'Dịch vụ phát âm Edge TTS tạm thời gián đoạn.',
      code: 'TTS_UPSTREAM_ERROR',
    });
  }

  // 4. Upload to Firebase Storage cache (with graceful /tmp fallback)
  if (storage && storageBucketName) {
    try {
      const bucket = storage.bucket(storageBucketName);
      const file = bucket.file(objectPath);
      await file.save(mp3Buffer, {
        resumable: false,
        contentType: 'audio/mpeg',
        metadata: {
          cacheControl: 'public, max-age=31536000, immutable',
          metadata: {
            firebaseStorageDownloadTokens: downloadToken,
          },
        },
      });
      return sendJson(res, 200, {
        url: buildFirebaseDownloadUrl(bucket.name, objectPath, downloadToken),
        cached: false,
        hash,
        voice,
        rate,
      });
    } catch (uploadErr) {
      console.warn('Firebase Storage upload fallback to /tmp:', uploadErr.message);
    }
  }

  await writeTmpCache(hash, mp3Buffer);
  return sendJson(res, 200, {
    url: `data:audio/mpeg;base64,${mp3Buffer.toString('base64')}`,
    cached: false,
    storageFallback: true,
    hash,
    voice,
    rate,
  });
}
