/**
 * alertManager.ts
 * ===============
 * Orchestrates alert delivery: combines vibration + visual notification data.
 *
 * This module does NOT directly manage UI state — instead, it returns
 * alert data that the UI layer (App.tsx) consumes to display alerts.
 * It DOES directly trigger vibration since that's a side-effect.
 *
 * Design: Separation of concerns — alertManager handles the "what" and "how"
 * of alerting, while the UI component handles the "where" (display).
 */

import { Vibration, Platform } from 'react-native';
import { type SoundClass, type SoundClassInfo } from '../ml/labels';
import { getVibrationPattern } from './vibrationPatterns';

/**
 * Represents an active alert to be displayed in the UI.
 */
export interface Alert {
  /** Unique identifier for this alert instance */
  id: string;
  /** The sound class that triggered this alert */
  soundClass: SoundClass;
  /** Bangla label to display */
  banglaLabel: string;
  /** English label (for debugging) */
  englishLabel: string;
  /** Classification confidence (0-1) */
  confidence: number;
  /** Emoji icon for the sound */
  icon: string;
  /** Priority level */
  priority: number;
  /** Timestamp when the alert was created */
  timestamp: number;
  /** Whether this alert was generated in demo mode */
  isDemo?: boolean;
}

/**
 * Alert history entry for optional storage.
 */
export interface AlertHistoryEntry extends Alert {
  /** ISO timestamp string */
  dateString: string;
}

/** Counter for generating unique alert IDs */
let alertCounter = 0;

/**
 * Triggers an alert for a detected sound.
 *
 * This function:
 * 1. Creates an Alert object with all display info
 * 2. Triggers the appropriate vibration pattern
 * 3. Returns the Alert for the UI to display
 *
 * @param soundClassInfo - The detected sound class information
 * @param confidence - Classification confidence score (0-1)
 * @param isDemo - Optional flag indicating if demo mode generated this alert
 * @returns Alert object for UI display
 */
export function triggerAlert(
  soundClassInfo: SoundClassInfo,
  confidence: number,
  isDemo?: boolean
): Alert {
  const alert: Alert = {
    id: `alert-${++alertCounter}-${Date.now()}`,
    soundClass: soundClassInfo.soundClass,
    banglaLabel: soundClassInfo.banglaLabel,
    englishLabel: soundClassInfo.englishLabel,
    confidence,
    icon: soundClassInfo.icon,
    priority: soundClassInfo.priority,
    timestamp: Date.now(),
    isDemo,
  };

  // Trigger vibration pattern
  triggerVibration(soundClassInfo.soundClass);

  return alert;
}

/**
 * Triggers the vibration pattern for a given sound class.
 *
 * On Android, Vibration.vibrate() accepts an array pattern.
 * On iOS, only a single vibration duration is supported (we use the first duration).
 */
function triggerVibration(soundClass: SoundClass): void {
  try {
    const pattern = getVibrationPattern(soundClass);

    if (Platform.OS === 'android') {
      // Android supports vibration patterns as arrays
      // The `false` argument means don't repeat
      Vibration.vibrate(pattern, false);
    } else {
      // iOS only supports a single vibration duration
      // Use the total vibration time as a single pulse
      const totalVibrationTime = pattern
        .filter((_, index) => index % 2 === 1) // odd indices = vibration durations
        .reduce((sum, duration) => sum + duration, 0);
      Vibration.vibrate(totalVibrationTime);
    }
  } catch (error) {
    console.warn('[AlertManager] Vibration failed:', error);
  }
}

/**
 * Cancels any ongoing vibration.
 * Call this when stopping the listener or dismissing alerts manually.
 */
export function cancelVibration(): void {
  try {
    Vibration.cancel();
  } catch (error) {
    console.warn('[AlertManager] Cancel vibration failed:', error);
  }
}

/**
 * Converts an Alert to an AlertHistoryEntry for storage.
 */
export function alertToHistoryEntry(alert: Alert): AlertHistoryEntry {
  return {
    ...alert,
    dateString: new Date(alert.timestamp).toLocaleString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }),
  };
}
