/**
 * energyDetector.ts
 * =================
 * Implements energy-based gating for the classification pipeline.
 *
 * Purpose: The ML classifier is computationally expensive. We don't want to
 * run it continuously — that would drain battery on low-end phones. Instead,
 * we use the cheap metering data from expo-av to detect when there's a
 * sufficiently loud sound, and ONLY THEN trigger the classifier.
 *
 * This is the first stage of our two-stage pipeline:
 * 1. Energy detection (this module) — cheap, runs every 500ms
 * 2. ML classification (classifier.ts) — expensive, runs only when triggered
 */

import { AUDIO_CONFIG } from '../constants';

/**
 * State tracking for the energy detector.
 * Prevents rapid re-triggers with a debounce mechanism.
 */
let lastTriggerTime = 0;

/**
 * Determines whether the current metering level should trigger classification.
 *
 * expo-av's metering returns decibel values:
 * - Typical range: -160 (silence) to 0 (maximum)
 * - -30 dB is a moderate sound level (our default threshold)
 *
 * @param meteringDb - Current metering value in dB from expo-av recording status
 * @param thresholdDb - Optional custom threshold (default from AUDIO_CONFIG)
 * @returns true if classification should be triggered
 */
export function shouldTriggerClassification(
  meteringDb: number | undefined,
  thresholdDb: number = AUDIO_CONFIG.ENERGY_THRESHOLD_DB
): boolean {
  // If metering is undefined (not available), don't trigger
  if (meteringDb === undefined || meteringDb === null) {
    return false;
  }

  // Check if the metering level exceeds the threshold
  // Higher dB values (closer to 0) = louder sounds
  if (meteringDb < thresholdDb) {
    return false;
  }

  // Debounce: don't trigger again if we recently triggered
  const now = Date.now();
  if (now - lastTriggerTime < AUDIO_CONFIG.CLASSIFICATION_DEBOUNCE_MS) {
    return false;
  }

  // All checks passed — trigger classification
  lastTriggerTime = now;
  return true;
}

/**
 * Resets the energy detector state.
 * Call this when stopping the listener.
 */
export function resetEnergyDetector(): void {
  lastTriggerTime = 0;
}

/**
 * Maps a metering dB value to a normalized 0-1 range for UI visualization.
 *
 * expo-av metering range is approximately:
 * - -160 dB = complete silence
 * - 0 dB = maximum level
 *
 * We map this to 0.0 (silence) to 1.0 (max) for the metering bar.
 *
 * @param meteringDb - Raw metering value from expo-av
 * @returns Normalized value between 0 and 1
 */
export function normalizeMeteringForUI(meteringDb: number | undefined): number {
  if (meteringDb === undefined || meteringDb === null) {
    return 0;
  }

  // Clamp to reasonable range
  const minDb = -60; // Treat anything below -60 as silence
  const maxDb = 0;

  const clamped = Math.max(minDb, Math.min(maxDb, meteringDb));
  return (clamped - minDb) / (maxDb - minDb);
}

/**
 * Returns a color based on the normalized metering level.
 * Used for the metering bar visualization.
 *
 * @param normalizedLevel - Value between 0 and 1
 * @param thresholdDb - Current threshold in dB
 * @param currentDb - Current metering in dB
 * @returns Hex color string
 */
export function getMeteringColor(
  normalizedLevel: number,
  thresholdDb: number = AUDIO_CONFIG.ENERGY_THRESHOLD_DB,
  currentDb: number = -160
): string {
  // If above threshold, show red
  if (currentDb >= thresholdDb) {
    return '#EF4444'; // accentRed
  }

  // Otherwise, interpolate between green and amber
  if (normalizedLevel < 0.5) {
    return '#22C55E'; // accentGreen (quiet)
  }

  return '#F59E0B'; // accentAmber (moderate)
}
