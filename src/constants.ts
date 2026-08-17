/**
 * constants.ts
 * ============
 * Central configuration for Shunbo-Shobdo (শুনবো শব্দ).
 * All colors, thresholds, model paths, and timing constants live here.
 *
 * Design: Dark theme with HIGH CONTRAST for deaf/hard-of-hearing users.
 * Colors are chosen for maximum visibility and accessibility.
 */

// ─── Color Palette ─────────────────────────────────────────────────────
// Dark theme optimized for high contrast and accessibility
export const COLORS = {
  // Background layers
  bgPrimary: '#0A0E1A',        // Deep navy-black
  bgSecondary: '#111827',       // Slightly lighter background
  bgCard: '#1A2235',            // Card/surface background
  bgAlert: '#DC2626',           // Alert background — bright red

  // Text
  textPrimary: '#F9FAFB',       // Near-white for main text
  textSecondary: '#9CA3AF',     // Muted gray for secondary text
  textAlert: '#FFFFFF',         // Pure white on alert background
  textBangla: '#FFFFFF',        // Bangla alert text — pure white

  // Accent colors
  accentGreen: '#22C55E',       // Start button / active state
  accentRed: '#EF4444',         // Stop button / alert state
  accentBlue: '#3B82F6',        // Info / loading state
  accentAmber: '#F59E0B',       // Warning / medium urgency
  accentPurple: '#8B5CF6',      // Branding accent

  // Gradients (as arrays for LinearGradient)
  gradientPrimary: ['#1E3A5F', '#0A0E1A'] as const,
  gradientAlert: ['#DC2626', '#991B1B'] as const,
  gradientListening: ['#22C55E', '#16A34A'] as const,

  // Metering bar
  meterLow: '#22C55E',          // Green — quiet
  meterMedium: '#F59E0B',       // Amber — moderate
  meterHigh: '#EF4444',         // Red — loud (threshold exceeded)

  // Borders & shadows
  border: '#374151',            // Subtle border
  shadow: 'rgba(0, 0, 0, 0.5)',
} as const;

// ─── Audio Configuration ───────────────────────────────────────────────
export const AUDIO_CONFIG = {
  /** Target sample rate for YAMNet (Hz) */
  SAMPLE_RATE: 16000,

  /** Number of samples per 1-second chunk at 16kHz */
  SAMPLES_PER_SECOND: 16000,

  /** YAMNet expects 0.975s of audio = 15600 samples at 16kHz */
  MODEL_INPUT_LENGTH: 15600,

  /** Polling interval for metering (ms) */
  METERING_INTERVAL_MS: 500,

  /** Minimum dB level to trigger classification.
   *  expo-av metering returns values in dB (negative numbers).
   *  Typical range: -160 (silence) to 0 (max).
   *  -30 dB is a moderate sound level. */
  ENERGY_THRESHOLD_DB: -30,

  /** Debounce time after triggering classification (ms).
   *  Prevents rapid repeated triggers. */
  CLASSIFICATION_DEBOUNCE_MS: 2000,

  /** Minimum confidence to accept a classification result (0-1) */
  CONFIDENCE_THRESHOLD: 0.3,
} as const;

// ─── Alert Configuration ───────────────────────────────────────────────
export const ALERT_CONFIG = {
  /** How long an alert stays visible on screen (ms) */
  DISPLAY_DURATION_MS: 3000,

  /** Fade animation duration (ms) */
  FADE_DURATION_MS: 300,
} as const;

// ─── Model Configuration ───────────────────────────────────────────────
export const MODEL_CONFIG = {
  /** Path to the YAMNet TFJS model.json in assets */
  MODEL_JSON: 'model.json',

  /** Number of output classes in YAMNet */
  NUM_CLASSES: 521,

  /**
   * IMPORTANT: Demo mode allows testing the app UI and flow
   * without needing the actual 5MB YAMNet model bundled.
   *
   * If true:
   * - Will not load the heavy TFJS model
   * - Will use fake confidence scores
   * - Will cycle through random sounds for testing
   *
   * Set to `false` for production!
   */
  USE_DEMO_MODE: false,
} as const;

// ─── UI Configuration ──────────────────────────────────────────────────
export const UI_CONFIG = {
  /** Large button size for accessibility */
  BUTTON_SIZE: 80,

  /** Alert text font size — large for visibility */
  ALERT_FONT_SIZE: 36,

  /** Title font size */
  TITLE_FONT_SIZE: 32,

  /** Status text font size */
  STATUS_FONT_SIZE: 18,

  /** Border radius for cards */
  CARD_RADIUS: 16,

  /** Border radius for buttons */
  BUTTON_RADIUS: 40,
} as const;

// ─── Bangla Text Constants ─────────────────────────────────────────────
export const BANGLA_TEXT = {
  appTitle: 'শুনবো শব্দ',
  appSubtitle: 'AI শব্দ সনাক্তকারী',
  startButton: 'শুরু করুন',
  stopButton: 'বন্ধ করুন',
  statusListening: 'শব্দ শোনা হচ্ছে...',
  statusStopped: 'বন্ধ আছে',
  statusLoading: 'মডেল লোড হচ্ছে...',
  permissionDenied: 'মাইক্রোফোনের অনুমতি প্রয়োজন',
  permissionButton: 'অনুমতি দিন',
  noAlert: 'কোনো শব্দ সনাক্ত হয়নি',
  alertHistory: 'সাম্প্রতিক সতর্কতা',
  sensitivity: 'সংবেদনশীলতা',
  demoMode: 'ডেমো মোড',
  demoModeDesc: 'সিমুলেশন মোডে চলছে',
} as const;
