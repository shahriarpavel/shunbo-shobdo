/**
 * classifier.ts
 * =============
 * Audio classification pipeline — the brain of Shunbo-Shobdo.
 *
 * This module takes raw audio data and returns a classified sound with
 * a Bangla label and confidence score.
 *
 * Pipeline:
 * 1. Receive audio data (from recording or demo)
 * 2. Preprocess: normalize, resample to 16kHz if needed, pad/trim
 * 3. Run ML inference via modelLoader
 * 4. Filter results to our target classes only
 * 5. Return top result with Bangla label
 *
 * In demo mode, the classifier simulates detection based on the
 * metering level, cycling through demo sound classes.
 */

import { AUDIO_CONFIG, MODEL_CONFIG } from '../constants';
import {
  getSoundClassInfo,
  TARGET_CLASS_INDICES,
  DEMO_SOUND_CLASSES,
  type SoundClassInfo,
} from './labels';
import { runInference, getModelState } from './modelLoader';

/**
 * Classification result returned by the classifier.
 */
export interface ClassificationResult {
  /** Sound class information (Bangla label, icon, etc.) */
  soundClassInfo: SoundClassInfo;
  /** Confidence score (0-1) */
  confidence: number;
  /** Whether this came from the real model or demo simulation */
  isDemo: boolean;
}

/** Demo mode: tracks which class to show next */
let demoClassIndex = 0;

/**
 * Classifies audio and returns the detected sound.
 *
 * In real mode: processes audio buffer through YAMNet and returns
 * the highest-confidence target class above the confidence threshold.
 *
 * In demo mode: simulates classification by cycling through known
 * sound classes with synthetic confidence scores.
 *
 * @param meteringDb - Current metering dB level (used in demo mode for confidence)
 * @returns Classification result, or null if no target class detected
 */
export async function classifySound(
  meteringDb: number,
  audioBuffer?: Float32Array
): Promise<ClassificationResult | null> {
  const modelState = getModelState();

  // ─── Demo Mode ───────────────────────────────────────────────────────
  if (modelState.state === 'demo' || MODEL_CONFIG.USE_DEMO_MODE) {
    return simulateClassification(meteringDb);
  }

  // ─── Real Classification Mode ────────────────────────────────────────
  if (!audioBuffer) {
    console.warn('[Classifier] Real mode active but no audio buffer provided');
    return null;
  }
  return performRealClassification(audioBuffer);
}

/**
 * Performs real ML classification on audio data.
 */
async function performRealClassification(
  audioInput: Float32Array
): Promise<ClassificationResult | null> {
  try {

    // Step 2: Run inference
    const scores = await runInference(audioInput);
    if (!scores) {
      return null;
    }

    // Step 3: Find the best matching target class
    let bestIndex = -1;
    let bestScore = -1;

    for (const targetIndex of TARGET_CLASS_INDICES) {
      if (targetIndex < scores.length && scores[targetIndex] > bestScore) {
        bestScore = scores[targetIndex];
        bestIndex = targetIndex;
      }
    }

    // Step 4: Check confidence threshold
    if (bestIndex === -1 || bestScore < AUDIO_CONFIG.CONFIDENCE_THRESHOLD) {
      return null;
    }

    // Step 5: Get sound class info
    const soundClassInfo = getSoundClassInfo(bestIndex);
    if (!soundClassInfo) {
      return null;
    }

    return {
      soundClassInfo,
      confidence: bestScore,
      isDemo: false,
    };
  } catch (error) {
    console.error('[Classifier] Real classification failed:', error);
    return null;
  }
}

/**
 * Simulates classification for demo mode.
 *
 * Uses the metering dB level to generate a synthetic confidence score,
 * and cycles through known sound classes to demonstrate the app's features.
 *
 * This allows testing the UI, vibration patterns, and overall flow
 * without requiring the actual ML model to be loaded.
 *
 * @param meteringDb - Current metering level in dB
 * @returns Simulated classification result
 */
function simulateClassification(
  meteringDb: number
): ClassificationResult {
  // Pick the next demo sound class (cycle through them)
  const soundClassInfo = DEMO_SOUND_CLASSES[demoClassIndex % DEMO_SOUND_CLASSES.length];
  demoClassIndex++;

  // Generate a synthetic confidence based on metering level
  // Louder sounds → higher confidence (more realistic simulation)
  // Metering range: roughly -60 (quiet) to 0 (loud)
  const normalizedMetering = Math.min(1, Math.max(0, (meteringDb + 60) / 60));
  const syntheticConfidence = 0.5 + (normalizedMetering * 0.45); // Range: 0.5 to 0.95

  return {
    soundClassInfo,
    confidence: Math.round(syntheticConfidence * 100) / 100,
    isDemo: true,
  };
}

/**
 * Resets the classifier state (e.g., demo class counter).
 * Call this when stopping the listener.
 */
export function resetClassifier(): void {
  demoClassIndex = 0;
}

/**
 * Audio preprocessing utilities for real classification.
 * These are used when converting raw PCM from recording to model input format.
 */
export const AudioPreprocessing = {
  /**
   * Normalizes Int16 PCM samples to Float32 in range [-1, 1].
   * YAMNet expects normalized float audio input.
   */
  normalizeInt16ToFloat32(pcmData: Int16Array): Float32Array {
    const float32 = new Float32Array(pcmData.length);
    for (let i = 0; i < pcmData.length; i++) {
      float32[i] = pcmData[i] / 32768.0;
    }
    return float32;
  },

  /**
   * Pads or trims audio to exactly the model's expected input length.
   *
   * @param audio - Normalized float audio samples
   * @param targetLength - Target number of samples (default: MODEL_INPUT_LENGTH)
   * @returns Audio buffer of exactly targetLength samples
   */
  padOrTrim(
    audio: Float32Array,
    targetLength: number = AUDIO_CONFIG.MODEL_INPUT_LENGTH
  ): Float32Array {
    if (audio.length === targetLength) {
      return audio;
    }

    const result = new Float32Array(targetLength);

    if (audio.length > targetLength) {
      // Trim: take the last targetLength samples (most recent audio)
      result.set(audio.slice(audio.length - targetLength));
    } else {
      // Pad: zero-pad at the beginning
      result.set(audio, targetLength - audio.length);
    }

    return result;
  },

  /**
   * Simple resampling from sourceRate to targetRate using linear interpolation.
   * For production, use a proper resampling library with anti-aliasing.
   *
   * @param audio - Input audio buffer
   * @param sourceRate - Source sample rate (e.g., 44100)
   * @param targetRate - Target sample rate (e.g., 16000)
   * @returns Resampled audio buffer
   */
  resample(
    audio: Float32Array,
    sourceRate: number,
    targetRate: number
  ): Float32Array {
    if (sourceRate === targetRate) {
      return audio;
    }

    const ratio = sourceRate / targetRate;
    const newLength = Math.round(audio.length / ratio);
    const result = new Float32Array(newLength);

    for (let i = 0; i < newLength; i++) {
      const srcIndex = i * ratio;
      const srcIndexFloor = Math.floor(srcIndex);
      const srcIndexCeil = Math.min(srcIndexFloor + 1, audio.length - 1);
      const fraction = srcIndex - srcIndexFloor;

      // Linear interpolation
      result[i] = audio[srcIndexFloor] * (1 - fraction) + audio[srcIndexCeil] * fraction;
    }

    return result;
  },
};
