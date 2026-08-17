/**
 * vibrationPatterns.ts
 * ====================
 * Defines distinct vibration patterns for each sound class.
 *
 * Each pattern is an array of numbers for React Native's Vibration.vibrate():
 * - Even indices (0, 2, 4...): wait/pause duration in ms
 * - Odd indices (1, 3, 5...): vibration duration in ms
 *
 * Patterns are designed to be TACTILELY DISTINGUISHABLE from each other,
 * so deaf users can identify the sound type by feel alone.
 *
 * Pattern Design Rationale:
 * - Fire alarm / Smoke detector: Long, urgent, repeating — matches emergency
 * - Baby cry: Rapid short bursts — mimics the rhythm of crying
 * - Doorbell / Knock: Simple double-tap — intuitive "someone at the door"
 * - Dog bark: Medium double — steady, attention-getting
 * - Siren: Long sweeping — matches the cadence of a siren
 * - Pressure cooker: Quick short — rapid whistle pattern
 * - Water overflow: Continuous gentle — flowing water feel
 */

import { type SoundClass } from '../ml/labels';

/**
 * Vibration pattern type: array of [wait, vibrate, wait, vibrate, ...]
 * First element is always the initial wait (0 = start immediately).
 */
export type VibrationPattern = number[];

/**
 * Map of sound classes to their unique vibration patterns.
 */
export const VIBRATION_PATTERNS: Record<SoundClass, VibrationPattern> = {
  // 🔥 Fire Alarm — URGENT: three long, strong pulses
  // Pattern: vibrate 1s, pause 200ms, vibrate 1s, pause 200ms, vibrate 1s
  fire_alarm: [0, 1000, 200, 1000, 200, 1000],

  // 💨 Smoke Detector — Same urgency as fire alarm
  smoke_detector: [0, 1000, 200, 1000, 200, 1000],

  // 👶 Baby Cry — Rapid short bursts (like crying rhythm)
  // Pattern: 6 quick pulses
  baby_cry: [0, 300, 100, 300, 100, 300, 100, 300, 100, 300, 100, 300],

  // 🚪 Doorbell — Simple double-tap
  // Pattern: two short vibrations
  doorbell: [0, 200, 100, 200],

  // ✊ Knock — Three taps (knock knock knock)
  // Pattern: three evenly-spaced taps
  knock: [0, 150, 100, 150, 100, 150],

  // 🐕 Dog Bark — Medium double pulse
  // Pattern: two medium-length vibrations
  dog_bark: [0, 500, 150, 500],

  // 🚨 Siren — Long alternating pattern (mimics siren wail)
  // Pattern: long, short gap, long, short gap, long
  siren: [0, 800, 300, 800, 300, 800],

  // 🚨 Civil Defense Siren — Very long, continuous-feeling
  civil_defense_siren: [0, 1500, 200, 1500],

  // ♨️ Pressure Cooker Whistle — Quick short bursts
  // Pattern: two very quick pulses
  pressure_cooker: [0, 150, 100, 150],

  // 💧 Water Overflow — Gentle rolling pattern
  // Pattern: medium-short repeating
  water_overflow: [0, 200, 80, 200, 80, 200, 80, 200],

  // ❓ Unknown — Single short buzz
  unknown: [0, 100],
};

/**
 * Get the vibration pattern for a given sound class.
 * Falls back to 'unknown' pattern if the class is not found.
 */
export function getVibrationPattern(soundClass: SoundClass): VibrationPattern {
  return VIBRATION_PATTERNS[soundClass] ?? VIBRATION_PATTERNS.unknown;
}
