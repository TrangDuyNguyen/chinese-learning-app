// Audio and Speech Synthesis engine for Mandarin Chinese pronunciation
// Phase 4: Priority Edge Neural TTS (/api/tts + Storage cache + Client RAM cache) -> Web Speech fallback

import { auth } from '../firebase';
import { api } from '../services/api';

// 1. High-quality human native audio recordings hosted via fast jsDelivr CDN
// Sourced from davinfifield/mp3-chinese-pinyin-sound (1,632 standard syllables)
const CDN_AUDIO_BASE = 'https://cdn.jsdelivr.net/gh/davinfifield/mp3-chinese-pinyin-sound@master/mp3';

const INITIAL_AUDIO_MAP = {
  b: 'bo1', p: 'po1', m: 'mo1', f: 'fo1',
  d: 'de1', t: 'te4', n: 'ne4', l: 'le4',
  g: 'ge1', k: 'ke1', h: 'he1',
  j: 'ji1', q: 'qi1', x: 'xi1',
  zh: 'zhi1', ch: 'chi1', sh: 'shi1', r: 'ri4',
  z: 'zi1', c: 'ci1', s: 'si1',
  y: 'yi1', w: 'wu1',
};

const FINAL_AUDIO_MAP = {
  a: 'a1', o: 'wo1', e: 'e1', i: 'yi1', u: 'wu1', ü: 'yu1', v: 'yu1',
  ai: 'ai1', ei: 'ei1', ao: 'ao1', ou: 'ou1',
  ia: 'ya1', ie: 'ye1', iao: 'yao1', iu: 'you1', iou: 'you1',
  ua: 'wa1', uo: 'wo1', uai: 'wai1', ui: 'wei1', uei: 'wei1', üe: 'yue1',
  an: 'an1', en: 'en1', in: 'yin1', un: 'wen1', ün: 'yun1',
  uan: 'wan1', üan: 'yuan1', uen: 'wen1',
  ang: 'ang1', eng: 'weng1', ing: 'ying1', ong: 'hong1',
  iang: 'yang1', iong: 'yong1', uang: 'wang1', ueng: 'weng1',
};

const PINYIN_TONE_MAP = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4],
};

const HANZI_FALLBACK_MAP = {
  b: '玻', p: '坡', m: '摸', f: '佛',
  d: '得', t: '特', n: '讷', l: '勒',
  g: '哥', k: '科', h: '喝',
  j: '鸡', q: '七', x: '西',
  zh: '知', ch: '吃', sh: '诗', r: '日',
  z: '资', c: '疵', s: '思',
  a: '啊', o: '喔', e: '鹅', i: '衣', u: '乌', ü: '迂',
  ai: '哀', ei: '诶', ao: '熬', ou: '欧',
  ia: '鸭', ie: '椰', iao: '腰', iu: '优',
  ua: '蛙', uo: '窝', uai: '歪', ui: '微',
  üe: '约', an: '安', en: '恩', in: '因',
  ang: '昂', eng: '鞥', ing: '英', ong: '红',
};

let currentAudio = null;
let playbackToken = 0;

// Client-side TTS URL memory cache + in-flight request deduplication
const clientTtsCache = new Map();
const inflightTtsRequests = new Map();

// Global preferred speech speed ('normal' = 1.0x | 'slow' = 0.75x)
const SPEED_STORAGE_KEY = 'mandarin_speech_speed';
let preferredSpeed = (() => {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(SPEED_STORAGE_KEY) : null;
    return saved === 'slow' ? 'slow' : 'normal';
  } catch {
    return 'normal';
  }
})();
const speedListeners = new Set();

export function getSpeechSpeed() {
  return preferredSpeed;
}

export function setSpeechSpeed(speed) {
  const next = speed === 'slow' ? 'slow' : 'normal';
  preferredSpeed = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SPEED_STORAGE_KEY, next);
    }
  } catch {
    // ignore
  }
  speedListeners.forEach((fn) => fn(next));
}

export function subscribeSpeechSpeed(listener) {
  speedListeners.add(listener);
  return () => speedListeners.delete(listener);
}

export function stopActiveAudio() {
  playbackToken += 1;
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Converts a pinyin string (e.g. 'mā', 'b', 'zh', 'nǐ', 'a') to a CDN mp3 filename
 */
export function getPinyinAudioFile(pinyin) {
  if (!pinyin) return null;
  const raw = pinyin.trim().toLowerCase();

  if (INITIAL_AUDIO_MAP[raw]) return INITIAL_AUDIO_MAP[raw];
  if (FINAL_AUDIO_MAP[raw]) return FINAL_AUDIO_MAP[raw];

  let cleaned = raw;
  let tone = 1;
  let hasTone = false;

  for (const [char, [replacement, t]] of Object.entries(PINYIN_TONE_MAP)) {
    if (cleaned.includes(char)) {
      cleaned = cleaned.replace(new RegExp(char, 'g'), replacement);
      tone = t;
      hasTone = true;
      break;
    }
  }

  if (cleaned.startsWith('v')) cleaned = 'yu' + cleaned.slice(1);
  if (cleaned === 'i') cleaned = 'yi';
  if (cleaned === 'u') cleaned = 'wu';

  return `${cleaned}${hasTone ? tone : 1}`;
}

/**
 * Plays standard native human audio for a pinyin initial, final, or syllable
 */
export function playPinyinAudio(pinyin, fallbackHanzi = null) {
  const filename = getPinyinAudioFile(pinyin);

  if (filename && typeof Audio !== 'undefined') {
    stopActiveAudio();
    const audioUrl = `${CDN_AUDIO_BASE}/${filename}.mp3`;
    const audio = new Audio(audioUrl);
    currentAudio = audio;

    return audio.play().catch((err) => {
      console.warn(`Could not play MP3 for "${pinyin}" (${audioUrl}), falling back to TTS:`, err);
      return speakChinese(fallbackHanzi || pinyin);
    });
  }

  return speakChinese(fallbackHanzi || pinyin);
}

/**
 * Extracts Chinese Hanzi characters (preserving Chinese punctuation for natural sentence prosody)
 */
export function extractChineseText(input) {
  if (!input) return '';
  const hanziMatches = input.match(/[\u4e00-\u9fff\u3002\uff1f\uff01\uff0c\u3001]+/g);
  if (hanziMatches && hanziMatches.length > 0) {
    return hanziMatches.join('');
  }
  return input.trim();
}

// Cached voices for Web Speech API fallback
let cachedVoices = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  cachedVoices = window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
}

export function speakWithWebSpeechFallback(speechText, rateMode = 'normal') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(speechText);
  utterance.lang = 'zh-CN';
  utterance.rate = rateMode === 'slow' ? 0.72 : 0.92;
  utterance.pitch = 1.0;

  if (cachedVoices.length === 0) {
    cachedVoices = window.speechSynthesis.getVoices();
  }

  const zhVoice = cachedVoices.find(
    (voice) =>
      voice.lang === 'zh-CN' ||
      voice.lang === 'cmn-Hans-CN' ||
      voice.lang === 'zh_CN' ||
      voice.name.includes('Xiaoxiao') ||
      voice.name.includes('Yunxi') ||
      voice.name.includes('Ting-Ting') ||
      voice.name.includes('Sin-Ji') ||
      voice.name.includes('Chinese')
  );
  if (zhVoice) {
    utterance.voice = zhVoice;
  }
  window.speechSynthesis.speak(utterance);
}

function normalizeSpeechOptions(optionsOrRate) {
  if (typeof optionsOrRate === 'number') {
    return {
      rate: optionsOrRate < 0.8 ? 'slow' : 'normal',
      voice: 'female',
    };
  }
  if (typeof optionsOrRate === 'string') {
    return {
      rate: optionsOrRate === 'slow' ? 'slow' : 'normal',
      voice: 'female',
    };
  }
  if (optionsOrRate && typeof optionsOrRate === 'object') {
    return {
      rate: optionsOrRate.rate === 'slow' ? 'slow' : optionsOrRate.rate === 'normal' ? 'normal' : preferredSpeed,
      voice: optionsOrRate.voice === 'male' ? 'male' : 'female',
    };
  }
  return {
    rate: preferredSpeed,
    voice: 'female',
  };
}

async function resolveEdgeTtsUrl(speechText, voice, rate) {
  const cacheKey = `${speechText}|${voice}|${rate}`;
  if (clientTtsCache.has(cacheKey)) {
    return clientTtsCache.get(cacheKey);
  }
  if (inflightTtsRequests.has(cacheKey)) {
    return inflightTtsRequests.get(cacheKey);
  }

  const reqPromise = api
    .getTtsAudio({ text: speechText, voice, rate })
    .then((res) => {
      if (res?.url) {
        if (clientTtsCache.size > 300) {
          const oldestKey = clientTtsCache.keys().next().value;
          clientTtsCache.delete(oldestKey);
        }
        clientTtsCache.set(cacheKey, res.url);
        return res.url;
      }
      throw new Error('No audio URL returned from /api/tts');
    })
    .finally(() => {
      inflightTtsRequests.delete(cacheKey);
    });

  inflightTtsRequests.set(cacheKey, reqPromise);
  return reqPromise;
}

/**
 * Primary Chinese TTS player:
 * 1. Uses Edge Neural TTS (/api/tts + Storage cache + client RAM cache) when online & authenticated
 * 2. Automatically falls back to browser Web Speech API if offline or API unavailable
 */
export async function speakChinese(text, optionsOrRate = null) {
  const trimmed = text ? String(text).trim() : '';
  if (!trimmed) return;

  let speechText = trimmed;
  if (HANZI_FALLBACK_MAP[trimmed]) {
    speechText = HANZI_FALLBACK_MAP[trimmed];
  } else {
    const extracted = extractChineseText(trimmed);
    if (extracted) speechText = extracted;
  }
  if (!speechText) return;

  // Clip to 120 chars for /api/tts constraint
  const clipped = Array.from(speechText).slice(0, 120).join('');
  const { rate, voice } = normalizeSpeechOptions(optionsOrRate);

  stopActiveAudio();
  const myToken = playbackToken;

  const canTryCloudTts =
    typeof window !== 'undefined' &&
    typeof Audio !== 'undefined' &&
    navigator.onLine !== false &&
    Boolean(auth?.currentUser);

  if (canTryCloudTts) {
    try {
      const audioUrl = await resolveEdgeTtsUrl(clipped, voice, rate);
      if (myToken !== playbackToken) return; // Superseded by newer click
      const audio = new Audio(audioUrl);
      currentAudio = audio;
      await audio.play();
      return;
    } catch (err) {
      if (myToken !== playbackToken) return;
      console.warn('Edge TTS unavailable, falling back to browser speechSynthesis:', err?.message || err);
    }
  }

  speakWithWebSpeechFallback(speechText, rate);
}

/**
 * Universal sound player:
 * - Single Pinyin initial/final/syllable -> authentic recorded MP3
 * - Chinese word/sentence -> Edge Neural TTS with Web Speech fallback
 */
export function playSound(text, optionalPinyin = null) {
  if (!text && !optionalPinyin) return;

  const pinyinCandidate = optionalPinyin || (text && !/[\u4e00-\u9fff]/.test(text) ? text : null);
  if (pinyinCandidate) {
    const raw = pinyinCandidate.trim().toLowerCase();
    if (INITIAL_AUDIO_MAP[raw] || FINAL_AUDIO_MAP[raw] || /[āáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜ]/.test(raw)) {
      return playPinyinAudio(pinyinCandidate, extractChineseText(text));
    }
  }

  return speakChinese(text);
}
