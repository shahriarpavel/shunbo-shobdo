/**
 * labels.ts
 * =========
 * Maps YAMNet AudioSet class indices to Bangla labels and internal sound class names.
 *
 * YAMNet classifies audio into 521 classes from Google's AudioSet ontology.
 * We only care about a subset of these classes relevant to deaf users' safety.
 *
 * References:
 * - AudioSet class map: https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/yamnet_class_map.csv
 * - YAMNet model: https://tfhub.dev/google/yamnet/1
 *
 * NOTE: The exact indices below are based on the official yamnet_class_map.csv.
 * If you download a different version of YAMNet, verify these indices match.
 */

/**
 * Sound class identifiers used internally throughout the app.
 * These are stable string keys that don't change even if AudioSet indices shift.
 */
export type SoundClass =
  | 'fire_alarm'
  | 'smoke_detector'
  | 'baby_cry'
  | 'doorbell'
  | 'knock'
  | 'dog_bark'
  | 'siren'
  | 'civil_defense_siren'
  | 'pressure_cooker'   // Mapped to closest YAMNet class
  | 'water_overflow'    // Mapped to closest YAMNet class
  | 'unknown';

/**
 * Information about a detected sound class.
 */
export interface SoundClassInfo {
  /** Internal sound class key */
  soundClass: SoundClass;
  /** Bangla label to display to the user */
  banglaLabel: string;
  /** English label (for debugging / logs) */
  englishLabel: string;
  /** Priority level for alerts (higher = more urgent) */
  priority: number;
  /** Emoji icon for visual identification */
  icon: string;
}

/**
 * Mapping from YAMNet AudioSet class indices to our app's sound class info.
 *
 * AudioSet indices (from yamnet_class_map.csv):
 * - 400: Fire alarm
 * - 401: Fire engine, fire truck (siren)
 * - 402: Smoke detector, smoke alarm
 * - 20: Baby cry, infant cry
 * - 21: Baby laughter (not used)
 * - 310: Doorbell
 * - 311: Ding-dong
 * - 312: Knock
 * - 67: Dog
 * - 68: Bark
 * - 69: Howling
 * - 396: Siren
 * - 397: Civil defense siren
 * - 398: Ambulance (siren)
 * - 399: Police car (siren)
 * - 151: Whistling (mapped to pressure cooker)
 * - 76: Splash, splashing (mapped to water overflow)
 */
export const AUDIOSET_TO_SOUND_CLASS: Map<number, SoundClassInfo> = new Map([
  // ─── Fire Alarm ──────────────────────────────────────────────────────
  [400, {
    soundClass: 'fire_alarm',
    banglaLabel: 'আগুনের এলার্ম!',
    englishLabel: 'Fire Alarm',
    priority: 10, // Highest priority
    icon: '🔥',
  }],
  [401, {
    soundClass: 'fire_alarm',
    banglaLabel: 'আগুনের এলার্ম!',
    englishLabel: 'Fire Engine Siren',
    priority: 10,
    icon: '🚒',
  }],

  // ─── Smoke Detector ──────────────────────────────────────────────────
  [402, {
    soundClass: 'smoke_detector',
    banglaLabel: 'ধোঁয়ার এলার্ম!',
    englishLabel: 'Smoke Detector',
    priority: 10,
    icon: '💨',
  }],

  // ─── Baby Cry ────────────────────────────────────────────────────────
  [20, {
    soundClass: 'baby_cry',
    banglaLabel: 'বাচ্চা কাঁদছে',
    englishLabel: 'Baby Cry',
    priority: 8,
    icon: '👶',
  }],

  // ─── Doorbell / Knock ────────────────────────────────────────────────
  [310, {
    soundClass: 'doorbell',
    banglaLabel: 'দরজায় কেউ এসেছে',
    englishLabel: 'Doorbell',
    priority: 5,
    icon: '🚪',
  }],
  [311, {
    soundClass: 'doorbell',
    banglaLabel: 'দরজায় কেউ এসেছে',
    englishLabel: 'Ding-dong',
    priority: 5,
    icon: '🔔',
  }],
  [312, {
    soundClass: 'knock',
    banglaLabel: 'দরজায় কেউ এসেছে',
    englishLabel: 'Knock',
    priority: 5,
    icon: '✊',
  }],

  // ─── Dog Bark ────────────────────────────────────────────────────────
  [67, {
    soundClass: 'dog_bark',
    banglaLabel: 'কুকুর ঘেউ ঘেউ করছে',
    englishLabel: 'Dog',
    priority: 4,
    icon: '🐕',
  }],
  [68, {
    soundClass: 'dog_bark',
    banglaLabel: 'কুকুর ঘেউ ঘেউ করছে',
    englishLabel: 'Bark',
    priority: 4,
    icon: '🐕',
  }],
  [69, {
    soundClass: 'dog_bark',
    banglaLabel: 'কুকুর ঘেউ ঘেউ করছে',
    englishLabel: 'Howling',
    priority: 4,
    icon: '🐺',
  }],

  // ─── Siren ───────────────────────────────────────────────────────────
  [396, {
    soundClass: 'siren',
    banglaLabel: 'সাইরেন বাজছে',
    englishLabel: 'Siren',
    priority: 9,
    icon: '🚨',
  }],
  [397, {
    soundClass: 'civil_defense_siren',
    banglaLabel: 'সাইরেন বাজছে',
    englishLabel: 'Civil Defense Siren',
    priority: 9,
    icon: '🚨',
  }],
  [398, {
    soundClass: 'siren',
    banglaLabel: 'সাইরেন বাজছে',
    englishLabel: 'Ambulance Siren',
    priority: 9,
    icon: '🚑',
  }],
  [399, {
    soundClass: 'siren',
    banglaLabel: 'সাইরেন বাজছে',
    englishLabel: 'Police Car Siren',
    priority: 9,
    icon: '🚔',
  }],

  // ─── Pressure Cooker Whistle (approximation) ─────────────────────────
  // YAMNet doesn't have a specific "pressure cooker" class.
  // We map "Whistling" (index 151) as the closest match.
  [151, {
    soundClass: 'pressure_cooker',
    banglaLabel: 'প্রেশার কুকার বাজছে',
    englishLabel: 'Whistling (→ Pressure Cooker)',
    priority: 6,
    icon: '♨️',
  }],

  // ─── Water Overflow (approximation) ──────────────────────────────────
  // YAMNet doesn't have a specific "water tank overflow" class.
  // We map "Splash, splashing" (index 76) as the closest match.
  [76, {
    soundClass: 'water_overflow',
    banglaLabel: 'পানির ট্যাংক উপচে পড়ছে',
    englishLabel: 'Splash (→ Water Overflow)',
    priority: 6,
    icon: '💧',
  }],
]);

/**
 * Set of all AudioSet class indices we care about.
 * Used to quickly filter YAMNet's 521-class output to only our target classes.
 */
export const TARGET_CLASS_INDICES: Set<number> = new Set(AUDIOSET_TO_SOUND_CLASS.keys());

/**
 * Get sound class info for a given AudioSet index.
 * Returns undefined if the index is not one of our target classes.
 */
export function getSoundClassInfo(audiosetIndex: number): SoundClassInfo | undefined {
  return AUDIOSET_TO_SOUND_CLASS.get(audiosetIndex);
}

/**
 * Get all unique sound classes with their info (for UI display).
 * Returns one entry per unique soundClass key.
 */
export function getUniqueSoundClasses(): SoundClassInfo[] {
  const seen = new Set<SoundClass>();
  const result: SoundClassInfo[] = [];

  for (const info of AUDIOSET_TO_SOUND_CLASS.values()) {
    if (!seen.has(info.soundClass)) {
      seen.add(info.soundClass);
      result.push(info);
    }
  }

  return result.sort((a, b) => b.priority - a.priority);
}

/**
 * Demo mode: list of sound classes for simulation.
 * When real ML model is not loaded, the app can cycle through these
 * to demonstrate the UI and vibration patterns.
 */
export const DEMO_SOUND_CLASSES: SoundClassInfo[] = [
  {
    soundClass: 'fire_alarm',
    banglaLabel: 'আগুনের এলার্ম!',
    englishLabel: 'Fire Alarm',
    priority: 10,
    icon: '🔥',
  },
  {
    soundClass: 'baby_cry',
    banglaLabel: 'বাচ্চা কাঁদছে',
    englishLabel: 'Baby Cry',
    priority: 8,
    icon: '👶',
  },
  {
    soundClass: 'doorbell',
    banglaLabel: 'দরজায় কেউ এসেছে',
    englishLabel: 'Doorbell',
    priority: 5,
    icon: '🚪',
  },
  {
    soundClass: 'dog_bark',
    banglaLabel: 'কুকুর ঘেউ ঘেউ করছে',
    englishLabel: 'Dog Bark',
    priority: 4,
    icon: '🐕',
  },
  {
    soundClass: 'siren',
    banglaLabel: 'সাইরেন বাজছে',
    englishLabel: 'Siren',
    priority: 9,
    icon: '🚨',
  },
  {
    soundClass: 'pressure_cooker',
    banglaLabel: 'প্রেশার কুকার বাজছে',
    englishLabel: 'Pressure Cooker',
    priority: 6,
    icon: '♨️',
  },
  {
    soundClass: 'water_overflow',
    banglaLabel: 'পানির ট্যাংক উপচে পড়ছে',
    englishLabel: 'Water Overflow',
    priority: 6,
    icon: '💧',
  },
  {
    soundClass: 'smoke_detector',
    banglaLabel: 'ধোঁয়ার এলার্ম!',
    englishLabel: 'Smoke Detector',
    priority: 10,
    icon: '💨',
  },
];
