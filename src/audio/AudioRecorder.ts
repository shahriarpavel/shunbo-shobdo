/**
 * AudioRecorder.ts
 * ================
 * Handles microphone recording using @siteed/audio-studio.
 *
 * This module provides a high-level API for:
 * 1. Requesting microphone permissions
 * 2. Starting/stopping raw PCM audio streaming
 * 3. Computing metering (dB level) from the raw PCM buffer
 * 4. Maintaining a rolling buffer of audio for ML classification
 *
 * IMPORTANT DESIGN DECISIONS:
 * - We use @siteed/audio-studio to get raw PCM data (16kHz, mono, Float32).
 * - A 1-second rolling buffer is maintained for YAMNet input.
 * - Metering is computed manually from the PCM data for the energy gate.
 */

import { AudioStudioModule } from '@siteed/audio-studio';
import { type AudioDataEvent } from '@siteed/audio-studio';
import { Platform } from 'react-native';
import { AUDIO_CONFIG } from '../constants';
import * as base64 from 'base64-js';

export interface RecorderState {
  isRecording: boolean;
  hasPermission: boolean | null;
  currentMetering: number | undefined;
  error: string | null;
}

let isRecordingActive = false;
let permissionGranted: boolean | null = null;
let currentMeteringDb: number | undefined = -160;

// Rolling buffer for exactly 1 second of audio at 16kHz
const MAX_SAMPLES = AUDIO_CONFIG.MODEL_INPUT_LENGTH; // 15600
let audioBuffer = new Float32Array(MAX_SAMPLES);
let bufferIndex = 0;
let bufferFilled = false;

/**
 * Requests microphone permission from the user.
 */
export async function requestMicrophonePermission(): Promise<boolean> {
  try {
    const status = await AudioStudioModule.requestPermissionsAsync();
    permissionGranted = !!status.granted;
    return permissionGranted;
  } catch (error) {
    console.error('[AudioRecorder] Permission request failed:', error);
    permissionGranted = false;
    return false;
  }
}

export async function checkPermission(): Promise<boolean> {
  try {
    const status = await AudioStudioModule.getPermissionsAsync();
    permissionGranted = !!status.granted;
    return permissionGranted;
  } catch (error) {
    console.error('[AudioRecorder] Permission check failed:', error);
    return false;
  }
}

/**
 * Computes RMS decibels from a Float32 buffer of samples [-1, 1].
 */
function computeDecibels(samples: Float32Array): number {
  if (samples.length === 0) return -160;
  
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSquares += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSquares / samples.length);
  
  if (rms <= 0) return -160;
  // Convert RMS to decibels (0 dB is maximum)
  return 20 * Math.log10(rms);
}

/**
 * Adds new PCM data to the rolling buffer.
 */
function appendToBuffer(newData: Float32Array) {
  // If new data is larger than the entire buffer, just keep the end of it
  if (newData.length >= MAX_SAMPLES) {
    audioBuffer.set(newData.subarray(newData.length - MAX_SAMPLES));
    bufferIndex = 0;
    bufferFilled = true;
    return;
  }

  // If new data fits without wrapping
  if (bufferIndex + newData.length <= MAX_SAMPLES) {
    audioBuffer.set(newData, bufferIndex);
    bufferIndex += newData.length;
    if (bufferIndex >= MAX_SAMPLES) {
      bufferIndex = 0;
      bufferFilled = true;
    }
  } else {
    // New data wraps around the end of the buffer
    const spaceAtEnd = MAX_SAMPLES - bufferIndex;
    audioBuffer.set(newData.subarray(0, spaceAtEnd), bufferIndex);
    const remaining = newData.length - spaceAtEnd;
    audioBuffer.set(newData.subarray(spaceAtEnd), 0);
    bufferIndex = remaining;
    bufferFilled = true;
  }
}

/**
 * Handles incoming raw audio chunks.
 */
function handleAudioStream(event: AudioDataEvent) {
  let floatData: Float32Array;

  // On native platforms, the data is typically base64 encoded Int16 PCM.
  if (typeof event.data === 'string') {
    const uint8Array = base64.toByteArray(event.data);
    // Convert Int16 bytes to Float32 [-1, 1]
    const int16Array = new Int16Array(uint8Array.buffer, uint8Array.byteOffset, uint8Array.byteLength / 2);
    floatData = new Float32Array(int16Array.length);
    for (let i = 0; i < int16Array.length; i++) {
      floatData[i] = int16Array[i] / 32768.0;
    }
  } else if (event.data instanceof Float32Array) {
    floatData = event.data;
  } else if (event.data instanceof Int16Array) {
    floatData = new Float32Array(event.data.length);
    for (let i = 0; i < event.data.length; i++) {
      floatData[i] = event.data[i] / 32768.0;
    }
  } else {
    return; // Unsupported format
  }

  // Update real-time metering
  currentMeteringDb = computeDecibels(floatData);

  // Add to our rolling buffer for ML classification
  appendToBuffer(floatData);
}

/**
 * Starts audio recording and continuous PCM stream.
 */
export async function startRecording(): Promise<boolean> {
  try {
    if (!permissionGranted) {
      const granted = await requestMicrophonePermission();
      if (!granted) {
        console.warn('[AudioRecorder] Cannot start: permission denied');
        return false;
      }
    }

    if (isRecordingActive) {
      await stopRecording();
    }

    // Reset buffer
    bufferIndex = 0;
    bufferFilled = false;
    currentMeteringDb = -160;

    // We start the stream with 16kHz, mono, 16-bit PCM (standard for YAMNet)
    // We emit chunks frequently (e.g., every 100ms) for real-time metering.
    await AudioStudioModule.startRecording({
      sampleRate: AUDIO_CONFIG.SAMPLE_RATE as any,
      channels: 1,
      encoding: 'pcm_16bit',
      interval: 100, // Emit chunks every 100ms
      onAudioStream: handleAudioStream,
    });

    isRecordingActive = true;
    console.log('[AudioRecorder] Streaming started (16kHz PCM)');
    return true;
  } catch (error) {
    console.error('[AudioRecorder] Failed to start streaming:', error);
    isRecordingActive = false;
    return false;
  }
}

/**
 * Stops the audio stream.
 */
export async function stopRecording(): Promise<string | null> {
  if (!isRecordingActive) {
    return null;
  }

  try {
    const result = await AudioStudioModule.stopRecording();
    isRecordingActive = false;
    currentMeteringDb = -160;
    console.log('[AudioRecorder] Streaming stopped.');
    return result?.fileUri || null;
  } catch (error) {
    console.error('[AudioRecorder] Failed to stop streaming:', error);
    isRecordingActive = false;
    return null;
  }
}

/**
 * Gets the current metering (dB level) computed from the stream.
 */
export async function getMetering(): Promise<number | undefined> {
  if (!isRecordingActive) {
    return undefined;
  }
  return currentMeteringDb;
}

export function isRecording(): boolean {
  return isRecordingActive;
}

/**
 * Returns a copy of the current 1-second rolling audio buffer.
 * It orders the buffer chronologically so the oldest samples are first.
 */
export function getAudioBuffer(): Float32Array {
  const result = new Float32Array(MAX_SAMPLES);
  if (!bufferFilled) {
    // If not filled yet, just return what we have so far, padded with zeros
    result.set(audioBuffer.subarray(0, bufferIndex));
    return result;
  }

  // The oldest data starts at `bufferIndex` and wraps around to `0`
  const oldestPart = audioBuffer.subarray(bufferIndex, MAX_SAMPLES);
  const newestPart = audioBuffer.subarray(0, bufferIndex);
  
  result.set(oldestPart, 0);
  result.set(newestPart, oldestPart.length);
  return result;
}

