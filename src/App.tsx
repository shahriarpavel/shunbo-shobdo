/**
 * App.tsx (src/App.tsx)
 * ====================
 * Main component for Shunbo-Shobdo (শুনবো শব্দ).
 *
 * This is the heart of the application — it integrates:
 * - Audio recording with metering (energy detection)
 * - ML classification (or demo simulation)
 * - Alert display with Bangla text and vibration
 * - A beautiful, accessible dark-theme UI
 *
 * ARCHITECTURE:
 * The app uses a simple state machine:
 *   STOPPED → (tap start) → LOADING_MODEL → LISTENING → (sound detected) → ALERT → LISTENING
 *                                                      → (tap stop) → STOPPED
 *
 * LIMITATIONS (Expo managed workflow):
 * - No background audio — app must be in foreground with screen on
 * - No raw PCM streaming in expo-av — using metering + demo mode for MVP
 * - Requires Development Build (not Expo Go) for TFJS/expo-gl
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  Dimensions,
  SafeAreaView,
  ScrollView,
  Platform,
} from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

// ─── Internal Modules ──────────────────────────────────────────────────
import { COLORS, AUDIO_CONFIG, ALERT_CONFIG, UI_CONFIG, BANGLA_TEXT, MODEL_CONFIG } from './constants';
import {
  requestMicrophonePermission,
  startRecording,
  stopRecording,
  getMetering,
  getAudioBuffer,
} from './audio/AudioRecorder';
import {
  shouldTriggerClassification,
  resetEnergyDetector,
  normalizeMeteringForUI,
  getMeteringColor,
} from './audio/energyDetector';
import { loadModel, getModelState, unloadModel, type ModelLoadingState } from './ml/modelLoader';
import { classifySound, resetClassifier } from './ml/classifier';
import { triggerAlert, cancelVibration, alertToHistoryEntry, type Alert, type AlertHistoryEntry } from './alerts/alertManager';

// ─── Types ─────────────────────────────────────────────────────────────
type AppState = 'stopped' | 'loading' | 'listening' | 'alert';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Main Component ────────────────────────────────────────────────────
export default function ShunboShobdoApp() {
  // ─── State ─────────────────────────────────────────────────────────
  const [appState, setAppState] = useState<AppState>('stopped');
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [currentMetering, setCurrentMetering] = useState<number>(-160);
  const [currentAlert, setCurrentAlert] = useState<Alert | null>(null);
  const [alertHistory, setAlertHistory] = useState<AlertHistoryEntry[]>([]);
  const [modelState, setModelState] = useState<ModelLoadingState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // ─── Refs ──────────────────────────────────────────────────────────
  const meteringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const alertTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const alertFadeAnim = useRef(new Animated.Value(0)).current;
  const meterWidthAnim = useRef(new Animated.Value(0)).current;

  // ─── Pulse Animation (while listening) ─────────────────────────────
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;

    if (appState === 'listening') {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }

    return () => {
      if (animation) animation.stop();
    };
  }, [appState, pulseAnim]);

  // ─── Alert Fade Animation ──────────────────────────────────────────
  const showAlertAnimation = useCallback(() => {
    alertFadeAnim.setValue(0);
    Animated.timing(alertFadeAnim, {
      toValue: 1,
      duration: ALERT_CONFIG.FADE_DURATION_MS,
      useNativeDriver: true,
    }).start();
  }, [alertFadeAnim]);

  const hideAlertAnimation = useCallback(() => {
    Animated.timing(alertFadeAnim, {
      toValue: 0,
      duration: ALERT_CONFIG.FADE_DURATION_MS,
      useNativeDriver: true,
    }).start(() => {
      setCurrentAlert(null);
      setAppState('listening');
    });
  }, [alertFadeAnim]);

  // ─── Handle Alert ──────────────────────────────────────────────────
  const handleAlert = useCallback(
    (alert: Alert) => {
      setCurrentAlert(alert);
      setAppState('alert');
      showAlertAnimation();

      // Add to history
      const historyEntry = alertToHistoryEntry(alert);
      setAlertHistory((prev) => [historyEntry, ...prev].slice(0, 20)); // Keep last 20

      // Auto-dismiss after display duration
      if (alertTimeoutRef.current) {
        clearTimeout(alertTimeoutRef.current);
      }
      alertTimeoutRef.current = setTimeout(() => {
        hideAlertAnimation();
      }, ALERT_CONFIG.DISPLAY_DURATION_MS);
    },
    [showAlertAnimation, hideAlertAnimation]
  );

  // ─── Metering Loop ────────────────────────────────────────────────
  const startMeteringLoop = useCallback(() => {
    if (meteringIntervalRef.current) {
      clearInterval(meteringIntervalRef.current);
    }

    meteringIntervalRef.current = setInterval(async () => {
      try {
        const metering = await getMetering();
        if (metering !== undefined) {
          setCurrentMetering(metering);

          // Update metering bar animation
          const normalized = normalizeMeteringForUI(metering);
          Animated.timing(meterWidthAnim, {
            toValue: normalized,
            duration: 200,
            useNativeDriver: false,
          }).start();

          // Check if we should trigger classification
          if (shouldTriggerClassification(metering)) {
            const buffer = getAudioBuffer();
            const result = await classifySound(metering, buffer);
            if (result) {
              const alert = triggerAlert(result.soundClassInfo, result.confidence, result.isDemo);
              handleAlert(alert);
            }
          }
        }
      } catch (error) {
        console.error('[App] Metering loop error:', error);
      }
    }, AUDIO_CONFIG.METERING_INTERVAL_MS);
  }, [handleAlert, meterWidthAnim]);

  // ─── Start Listening ──────────────────────────────────────────────
  const handleStart = useCallback(async () => {
    setErrorMessage(null);

    // Step 1: Request permission
    const granted = await requestMicrophonePermission();
    setHasPermission(granted);
    if (!granted) {
      setErrorMessage(BANGLA_TEXT.permissionDenied);
      return;
    }

    // Step 2: Load model (lazy)
    setAppState('loading');
    const modelLoaded = await loadModel();
    const mState = getModelState();
    setModelState(mState.state);

    if (!modelLoaded) {
      setErrorMessage('মডেল লোড করতে ব্যর্থ হয়েছে');
      setAppState('stopped');
      return;
    }

    // Step 3: Start recording
    const recordingStarted = await startRecording();
    if (!recordingStarted) {
      setErrorMessage('রেকর্ডিং শুরু করতে ব্যর্থ হয়েছে');
      setAppState('stopped');
      return;
    }

    // Step 4: Keep screen awake
    try {
      await activateKeepAwakeAsync('shunbo-shobdo-listening');
    } catch {
      // Non-critical — continue without keep awake
    }

    // Step 5: Start metering loop
    setAppState('listening');
    startMeteringLoop();
  }, [startMeteringLoop]);

  // ─── Stop Listening ───────────────────────────────────────────────
  const handleStop = useCallback(async () => {
    // Clear intervals and timeouts
    if (meteringIntervalRef.current) {
      clearInterval(meteringIntervalRef.current);
      meteringIntervalRef.current = null;
    }
    if (alertTimeoutRef.current) {
      clearTimeout(alertTimeoutRef.current);
      alertTimeoutRef.current = null;
    }

    // Stop recording
    await stopRecording();

    // Cancel any ongoing vibration
    cancelVibration();

    // Reset detectors
    resetEnergyDetector();
    resetClassifier();

    // Allow screen to sleep
    try {
      deactivateKeepAwake('shunbo-shobdo-listening');
    } catch {
      // Non-critical
    }

    // Reset state
    setAppState('stopped');
    setCurrentAlert(null);
    setCurrentMetering(-160);
    meterWidthAnim.setValue(0);
  }, [meterWidthAnim]);

  // ─── Cleanup on unmount ───────────────────────────────────────────
  useEffect(() => {
    return () => {
      handleStop();
      unloadModel();
    };
  }, [handleStop]);

  // ─── Render Helpers ───────────────────────────────────────────────
  const isListening = appState === 'listening' || appState === 'alert';
  const isLoading = appState === 'loading';
  const normalizedMeter = normalizeMeteringForUI(currentMetering);
  const meterColor = getMeteringColor(normalizedMeter, AUDIO_CONFIG.ENERGY_THRESHOLD_DB, currentMetering);

  const getStatusText = () => {
    switch (appState) {
      case 'stopped': return BANGLA_TEXT.statusStopped;
      case 'loading': return BANGLA_TEXT.statusLoading;
      case 'listening': return BANGLA_TEXT.statusListening;
      case 'alert': return BANGLA_TEXT.statusListening;
      default: return BANGLA_TEXT.statusStopped;
    }
  };

  // ─── Render ───────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bgPrimary} />

      {/* ─── Header ──────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.titleIcon}>🔊</Text>
        <Text style={styles.title}>{BANGLA_TEXT.appTitle}</Text>
        <Text style={styles.subtitle}>{BANGLA_TEXT.appSubtitle}</Text>
        {MODEL_CONFIG.USE_DEMO_MODE && (
          <View style={styles.demoBadge}>
            <Text style={styles.demoBadgeText}>{BANGLA_TEXT.demoMode}</Text>
          </View>
        )}
      </View>

      {/* ─── Status Area ─────────────────────────────────────────── */}
      <View style={styles.statusArea}>
        <Animated.View
          style={[
            styles.statusIndicator,
            {
              backgroundColor: isListening ? COLORS.accentGreen : COLORS.bgCard,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={[
            styles.statusDot,
            {
              backgroundColor: isListening ? '#FFFFFF' : COLORS.textSecondary,
            },
          ]} />
        </Animated.View>
        <Text style={styles.statusText}>{getStatusText()}</Text>

        {/* Metering Bar */}
        {isListening && (
          <View style={styles.meterContainer}>
            <View style={styles.meterBackground}>
              <Animated.View
                style={[
                  styles.meterFill,
                  {
                    backgroundColor: meterColor,
                    width: meterWidthAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>
            <Text style={styles.meterLabel}>
              {currentMetering > -160 ? `${Math.round(currentMetering)} dB` : '---'}
            </Text>
          </View>
        )}
      </View>

      {/* ─── Alert Display ───────────────────────────────────────── */}
      {currentAlert && (
        <Animated.View
          style={[
            styles.alertContainer,
            { opacity: alertFadeAnim },
          ]}
        >
          <View style={styles.alertContent}>
            <Text style={styles.alertIcon}>{currentAlert.icon}</Text>
            <Text style={styles.alertLabel}>{currentAlert.banglaLabel}</Text>
            {currentAlert.isDemo && (
              <Text style={styles.alertConfidence}>
                {'নিশ্চিততা: ' + Math.round(currentAlert.confidence * 100) + '%'}
              </Text>
            )}
          </View>
        </Animated.View>
      )}

      {/* ─── Error Display ───────────────────────────────────────── */}
      {errorMessage && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
        </View>
      )}

      {/* ─── Start/Stop Button ───────────────────────────────────── */}
      <View style={styles.buttonArea}>
        <TouchableOpacity
          id="main-action-button"
          style={[
            styles.mainButton,
            {
              backgroundColor: isListening
                ? COLORS.accentRed
                : isLoading
                ? COLORS.accentBlue
                : COLORS.accentGreen,
            },
          ]}
          onPress={isListening ? handleStop : handleStart}
          disabled={isLoading}
          activeOpacity={0.8}
        >
          <Text style={styles.mainButtonIcon}>
            {isListening ? '⏹' : isLoading ? '⏳' : '🎤'}
          </Text>
          <Text style={styles.mainButtonText}>
            {isListening
              ? BANGLA_TEXT.stopButton
              : isLoading
              ? BANGLA_TEXT.statusLoading
              : BANGLA_TEXT.startButton}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── Alert History ───────────────────────────────────────── */}
      {alertHistory.length > 0 && (
        <View style={styles.historySection}>
          <Text style={styles.historyTitle}>{BANGLA_TEXT.alertHistory}</Text>
          <ScrollView
            style={styles.historyScroll}
            showsVerticalScrollIndicator={false}
          >
            {alertHistory.map((entry) => (
              <View key={entry.id} style={styles.historyItem}>
                <Text style={styles.historyIcon}>{entry.icon}</Text>
                <View style={styles.historyTextContainer}>
                  <Text style={styles.historyLabel}>{entry.banglaLabel}</Text>
                  <Text style={styles.historyTime}>{entry.dateString}</Text>
                </View>
                <Text style={styles.historyConfidence}>
                  {Math.round(entry.confidence * 100)}%
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ─── Footer Info ─────────────────────────────────────────── */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          {'অফলাইনে কাজ করে • কোনো তথ্য পাঠায় না'}
        </Text>
        {Platform.OS === 'android' && (
          <Text style={styles.footerSubtext}>
            {'গোপনীয়তা সুরক্ষিত 🔒'}
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },

  // ─── Header ──────────────────────────────────────────────────────
  header: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  titleIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  title: {
    fontSize: UI_CONFIG.TITLE_FONT_SIZE,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  demoBadge: {
    marginTop: 8,
    backgroundColor: COLORS.accentAmber + '30',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.accentAmber + '60',
  },
  demoBadgeText: {
    color: COLORS.accentAmber,
    fontSize: 12,
    fontWeight: '600',
  },

  // ─── Status Area ─────────────────────────────────────────────────
  statusArea: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  statusIndicator: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: COLORS.accentGreen,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  statusDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  statusText: {
    fontSize: UI_CONFIG.STATUS_FONT_SIZE,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  // ─── Metering Bar ────────────────────────────────────────────────
  meterContainer: {
    width: '100%',
    marginTop: 16,
    alignItems: 'center',
  },
  meterBackground: {
    width: '80%',
    height: 8,
    backgroundColor: COLORS.bgCard,
    borderRadius: 4,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 4,
  },
  meterLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },

  // ─── Alert Display ───────────────────────────────────────────────
  alertContainer: {
    marginHorizontal: 20,
    marginVertical: 12,
    borderRadius: UI_CONFIG.CARD_RADIUS,
    overflow: 'hidden',
    shadowColor: COLORS.accentRed,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 12,
  },
  alertContent: {
    backgroundColor: COLORS.bgAlert,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderRadius: UI_CONFIG.CARD_RADIUS,
    borderWidth: 2,
    borderColor: '#FCA5A5',
  },
  alertIcon: {
    fontSize: 52,
    marginBottom: 12,
  },
  alertLabel: {
    fontSize: UI_CONFIG.ALERT_FONT_SIZE,
    fontWeight: '800',
    color: COLORS.textAlert,
    textAlign: 'center',
    lineHeight: UI_CONFIG.ALERT_FONT_SIZE * 1.4,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  alertConfidence: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 8,
  },

  // ─── Error Display ───────────────────────────────────────────────
  errorContainer: {
    marginHorizontal: 20,
    marginVertical: 8,
    backgroundColor: COLORS.accentRed + '20',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.accentRed + '40',
  },
  errorText: {
    color: COLORS.accentRed,
    fontSize: 15,
    textAlign: 'center',
    fontWeight: '500',
  },

  // ─── Main Button ─────────────────────────────────────────────────
  buttonArea: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  mainButton: {
    width: SCREEN_WIDTH * 0.65,
    paddingVertical: 20,
    borderRadius: UI_CONFIG.BUTTON_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  mainButtonIcon: {
    fontSize: 32,
    marginBottom: 6,
  },
  mainButtonText: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },

  // ─── Alert History ───────────────────────────────────────────────
  historySection: {
    flex: 1,
    marginHorizontal: 20,
    marginTop: 8,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  historyScroll: {
    flex: 1,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  historyIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  historyTextContainer: {
    flex: 1,
  },
  historyLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  historyTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  historyConfidence: {
    fontSize: 13,
    color: COLORS.accentBlue,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },

  // ─── Footer ──────────────────────────────────────────────────────
  footer: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  footerText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  footerSubtext: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    opacity: 0.7,
  },
});
