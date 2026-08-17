/**
 * modelLoader.ts
 * ==============
 * Handles lazy loading of the YAMNet TensorFlow.js model.
 *
 * The model is loaded ONLY when the user starts listening for the first time.
 * This reduces app startup time and memory usage when the feature isn't active.
 *
 * IMPORTANT: This module requires a Development Build (not Expo Go) because
 * @tensorflow/tfjs-react-native depends on expo-gl for GPU acceleration.
 *
 * Model source: https://tfhub.dev/google/yamnet/1
 * Converted to TFJS format using tensorflowjs_converter.
 */

import { MODEL_CONFIG } from '../constants';

// TensorFlow.js imports — these are only used when not in demo mode
// They are dynamically imported to avoid crashes when the model isn't available
let tf: typeof import('@tensorflow/tfjs') | null = null;
let tfReactNative: typeof import('@tensorflow/tfjs-react-native') | null = null;

/**
 * Model loading states for the UI to display.
 */
export type ModelLoadingState =
  | 'idle'          // Not started loading
  | 'loading'       // Currently loading
  | 'ready'         // Model loaded and ready for inference
  | 'error'         // Failed to load
  | 'demo';         // Running in demo mode (no real model)

/**
 * Cached model reference — only loaded once.
 */
let cachedModel: any | null = null;
let currentState: ModelLoadingState = 'idle';
let loadError: string | null = null;

/**
 * Gets the current model loading state.
 */
export function getModelState(): {
  state: ModelLoadingState;
  error: string | null;
} {
  return { state: currentState, error: loadError };
}

/**
 * Initializes TensorFlow.js with the React Native backend.
 *
 * This must be called before any TF operations.
 * Uses expo-gl for WebGL-accelerated tensor operations.
 */
async function initializeTFJS(): Promise<boolean> {
  try {
    // Dynamic imports to avoid crashing if packages aren't installed
    tf = await import('@tensorflow/tfjs');
    tfReactNative = await import('@tensorflow/tfjs-react-native');

    // Wait for TF.js to be ready with the React Native backend
    await tf.ready();

    console.log('[ModelLoader] TensorFlow.js initialized');
    console.log('[ModelLoader] Backend:', tf.getBackend());
    return true;
  } catch (error) {
    console.error('[ModelLoader] Failed to initialize TFJS:', error);
    return false;
  }
}

/**
 * Loads the YAMNet model from bundled assets.
 *
 * The model is loaded lazily — only on first call.
 * Subsequent calls return the cached model instantly.
 *
 * If USE_DEMO_MODE is true, this function skips model loading
 * and sets the state to 'demo' mode.
 *
 * @returns true if model is ready (or in demo mode), false on error
 */
export async function loadModel(): Promise<boolean> {
  // If demo mode, skip real model loading
  if (MODEL_CONFIG.USE_DEMO_MODE) {
    currentState = 'demo';
    console.log('[ModelLoader] Running in DEMO mode — no real model loaded');
    return true;
  }

  // Already loaded?
  if (cachedModel && currentState === 'ready') {
    return true;
  }

  // Already loading?
  if (currentState === 'loading') {
    return false;
  }

  currentState = 'loading';
  loadError = null;

  try {
    // Step 1: Initialize TF.js
    const tfReady = await initializeTFJS();
    if (!tfReady || !tf || !tfReactNative) {
      throw new Error('TensorFlow.js initialization failed');
    }

    // Step 2: Load the model from bundled assets
    const modelJSON = require('../../assets/model/model.json');
    const modelWeights = [
      require('../../assets/model/group1-shard1of4.bin'),
      require('../../assets/model/group1-shard2of4.bin'),
      require('../../assets/model/group1-shard3of4.bin'),
      require('../../assets/model/group1-shard4of4.bin'),
    ];
    
    console.log('[ModelLoader] Loading graph model...');
    cachedModel = await tf.loadGraphModel(
      tfReactNative.bundleResourceIO(modelJSON, modelWeights)
    );
    
    console.log('[ModelLoader] Model loaded successfully');
    currentState = 'ready';
    return true;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[ModelLoader] Model loading failed:', errorMessage);
    currentState = 'error';
    loadError = errorMessage;

    // Fall back to demo mode on error
    console.log('[ModelLoader] Falling back to demo mode');
    currentState = 'demo';
    return true; // Return true so the app can still run in demo mode
  }
}

/**
 * Runs inference on the loaded model with the given input tensor.
 *
 * @param inputData - Float32Array of normalized audio samples (length = MODEL_INPUT_LENGTH)
 * @returns Raw model output (scores tensor), or null if model not ready
 */
export async function runInference(
  inputData: Float32Array
): Promise<Float32Array | null> {
  if (currentState === 'demo' || !cachedModel || !tf) {
    return null;
  }

  try {
    // Create input tensor: YAMNet expects [1, 15600] (batch of 1, 0.975s audio)
    const inputTensor = tf.tensor2d(inputData, [1, inputData.length]);

    // Run inference
    const output = cachedModel.predict(inputTensor) as any;

    // Get the scores — YAMNet outputs [scores, embeddings, spectrogram]
    // We only need scores (shape: [num_frames, 521])
    let scoresTensor: any;
    if (Array.isArray(output)) {
      scoresTensor = output[0]; // First output is scores
    } else {
      scoresTensor = output;
    }

    // Average across frames to get a single [521] score vector
    const meanScores = scoresTensor.mean(0);
    const scoresArray = await meanScores.data();

    // Clean up tensors
    inputTensor.dispose();
    if (Array.isArray(output)) {
      output.forEach((t: any) => t.dispose());
    } else {
      output.dispose();
    }
    meanScores.dispose();

    return new Float32Array(scoresArray);
  } catch (error) {
    console.error('[ModelLoader] Inference failed:', error);
    return null;
  }
}

/**
 * Releases the loaded model from memory.
 * Call this when the app is going to the background or shutting down.
 */
export async function unloadModel(): Promise<void> {
  if (cachedModel) {
    try {
      cachedModel.dispose();
    } catch {
      // Ignore disposal errors
    }
    cachedModel = null;
  }
  currentState = 'idle';
  loadError = null;
}
