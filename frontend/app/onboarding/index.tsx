import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Alert,
  Platform,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  useAudioRecorder,
  useAudioRecorderState,
  useAudioPlayer,
  requestRecordingPermissionsAsync,
  getRecordingPermissionsAsync,
  setAudioModeAsync,
  RecordingPresets,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { storage } from '@/src/utils/storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

type Step = 'welcome' | 'language' | 'name' | 'state' | 'occupation' | 'income' | 'complete';

const LANGUAGES = [
  { code: 'hindi', label: 'हिंदी', english: 'Hindi' },
  { code: 'bengali', label: 'বাংলা', english: 'Bengali' },
  { code: 'tamil', label: 'தமிழ்', english: 'Tamil' },
  { code: 'odia', label: 'ଓଡ଼ିଆ', english: 'Odia' },
  { code: 'bhojpuri', label: 'भोजपुरी', english: 'Bhojpuri' },
  { code: 'meitei', label: 'মৈতৈলোন্', english: 'Meitei' },
];

type PromptsType = {
  welcome: string;
  ask_name: string;
  ask_state: string;
  ask_occupation: string;
  ask_income: string;
  complete: string;
};

const STEP_INFO: Record<string, { en: string; key: keyof PromptsType }> = {
  name: { en: 'What is your name?', key: 'ask_name' },
  state: { en: 'Which state are you from?', key: 'ask_state' },
  occupation: { en: 'What work do you do?', key: 'ask_occupation' },
  income: { en: 'How much do you earn per month?', key: 'ask_income' },
};

const triggerHaptic = (style: 'light' | 'medium' | 'success' = 'light') => {
  if (Platform.OS === 'web') return;
  try {
    if (style === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (style === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {}
};

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('welcome');
  const [selectedLanguage, setSelectedLanguage] = useState('hindi');
  const [prompts, setPrompts] = useState<PromptsType | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    home_state: '',
    occupation: '',
    income_range: '',
  });
  const [textInput, setTextInput] = useState('');
  const [useVoice, setUseVoice] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const player = useAudioPlayer(audioUri ? { uri: audioUri } : null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    (async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
        const status = await getRecordingPermissionsAsync();
        setHasPermission(status?.status === 'granted');
      } catch {
        setHasPermission(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (recorderState?.isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [recorderState?.isRecording, pulseAnim]);

  const loadPrompts = async (lang: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/onboarding/prompts/${lang}`);
      const data = await response.json();
      setPrompts(data.prompts);
      return data.prompts;
    } catch {
      return null;
    }
  };

  const base64ToBlob = (base64: string, mimeType: string): Blob => {
    const byteCharacters = atob(base64);
    const byteArrays = [];
    for (let i = 0; i < byteCharacters.length; i += 512) {
      const slice = byteCharacters.slice(i, i + 512);
      const byteNumbers = new Array(slice.length);
      for (let j = 0; j < slice.length; j++) {
        byteNumbers[j] = slice.charCodeAt(j);
      }
      byteArrays.push(new Uint8Array(byteNumbers));
    }
    return new Blob(byteArrays, { type: mimeType });
  };

  const playPrompt = async (text: string) => {
    try {
      const fd = new FormData();
      fd.append('text', text);
      fd.append('language', selectedLanguage);
      const response = await fetch(`${API_BASE_URL}/api/voice/synthesize`, {
        method: 'POST',
        body: fd as any,
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!data.audio_base64) return;

      if (Platform.OS === 'web') {
        const blob = base64ToBlob(data.audio_base64, 'audio/mpeg');
        const url = URL.createObjectURL(blob);
        setAudioUri(url);
      } else {
        const fileUri = `${FileSystem.documentDirectory}prompt.mp3`;
        await FileSystem.writeAsStringAsync(fileUri, data.audio_base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        setAudioUri(fileUri);
      }
      setTimeout(() => {
        try { player.play(); } catch {}
      }, 400);
    } catch (e) {
      console.error('Play prompt error:', e);
    }
  };

  const handleLanguageSelect = async (lang: string) => {
    triggerHaptic('light');
    setSelectedLanguage(lang);
    const loaded = await loadPrompts(lang);
    if (loaded) {
      setStep('name');
      setTimeout(() => playPrompt(loaded.welcome + ' ' + loaded.ask_name), 400);
    }
  };

  const startRecording = async () => {
    if (!hasPermission) {
      const response = await requestRecordingPermissionsAsync();
      const granted = response.status === 'granted';
      setHasPermission(granted);
      if (!granted) {
        Alert.alert('Permission Required', 'Use text input instead.');
        setUseVoice(false);
        return;
      }
    }
    try {
      triggerHaptic('medium');
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert('Error', 'Could not start recording. Use text input instead.');
    }
  };

  const stopRecordingAndProcess = async () => {
    try {
      triggerHaptic('success');
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) return;

      setIsProcessing(true);
      let transcribedText = '';

      if (Platform.OS !== 'web') {
        const result = await FileSystem.uploadAsync(
          `${API_BASE_URL}/api/voice/transcribe`,
          uri,
          {
            httpMethod: 'POST',
            uploadType: FileSystem.FileSystemUploadType.MULTIPART,
            fieldName: 'file',
            parameters: { language: selectedLanguage },
          }
        );
        if (result.status === 200) {
          const data = JSON.parse(result.body);
          transcribedText = data.text || '';
        } else {
          console.error('Transcribe failed:', result.status, result.body);
          let errMsg = 'Voice recognition failed. Please try text input.';
          try {
            const errData = JSON.parse(result.body);
            if (errData.detail) errMsg = errData.detail;
          } catch {}
          Alert.alert('Voice Error', errMsg);
          return;
        }
      } else {
        const audioResp = await fetch(uri);
        const blob = await audioResp.blob();
        if (blob.size < 500) {
          Alert.alert('Recording too short', 'Please speak for at least 1 second.');
          return;
        }
        const mimeType = blob.type || 'audio/webm';
        const ext = mimeType.includes('mp4') || mimeType.includes('m4a') ? 'm4a' :
                    mimeType.includes('mpeg') || mimeType.includes('mp3') ? 'mp3' :
                    mimeType.includes('wav') ? 'wav' : 'webm';
        const fd = new FormData();
        fd.append('file', blob, `recording.${ext}`);
        fd.append('language', selectedLanguage);
        const apiResp = await fetch(`${API_BASE_URL}/api/voice/transcribe`, {
          method: 'POST',
          body: fd as any,
        });
        if (apiResp.ok) {
          const data = await apiResp.json();
          transcribedText = data.text || '';
        } else {
          let errMsg = 'Voice recognition failed. Please try text input.';
          try {
            const errData = await apiResp.json();
            if (errData.detail) errMsg = errData.detail;
          } catch {}
          Alert.alert('Voice Error', errMsg);
          return;
        }
      }

      if (transcribedText.trim()) {
        await processAnswer(transcribedText.trim());
      } else {
        Alert.alert('Could not understand', 'Please try again or type your answer.');
      }
    } catch (e) {
      console.error('Process error:', e);
      Alert.alert('Error', 'Something went wrong.');
    } finally {
      setIsProcessing(false);
    }
  };

  const processAnswer = async (answer: string) => {
    const updated = { ...formData };
    setTextInput('');

    if (step === 'name') {
      updated.name = answer;
      setFormData(updated);
      setStep('state');
      if (prompts) setTimeout(() => playPrompt(prompts.ask_state), 500);
    } else if (step === 'state') {
      updated.home_state = answer;
      setFormData(updated);
      setStep('occupation');
      if (prompts) setTimeout(() => playPrompt(prompts.ask_occupation), 500);
    } else if (step === 'occupation') {
      updated.occupation = answer;
      setFormData(updated);
      setStep('income');
      if (prompts) setTimeout(() => playPrompt(prompts.ask_income), 500);
    } else if (step === 'income') {
      updated.income_range = answer;
      setFormData(updated);
      await saveProfile(updated);
    }
  };

  const saveProfile = async (data: typeof formData) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, preferred_language: selectedLanguage }),
      });
      if (response.ok) {
        const result = await response.json();
        await storage.setItem('user_profile', JSON.stringify({
          id: result.id,
          ...data,
          preferred_language: selectedLanguage,
        }));
        setStep('complete');
        triggerHaptic('success');
        if (prompts) setTimeout(() => playPrompt(prompts.complete), 500);
      }
    } catch (e) {
      console.error('Save profile error:', e);
      Alert.alert('Error', 'Failed to create profile.');
    }
  };

  const skipOnboarding = async () => {
    await storage.setItem('user_profile', JSON.stringify({
      id: 'guest-user',
      name: 'Guest',
      home_state: 'Unknown',
      occupation: 'Other',
      income_range: 'Not specified',
      preferred_language: 'hindi',
    }));
    router.replace('/(tabs)');
  };

  const replayPrompt = () => {
    if (!prompts) return;
    const info = STEP_INFO[step];
    if (info) playPrompt(prompts[info.key]);
  };

  // Welcome
  if (step === 'welcome') {
    return (
      <View style={styles.container}>
        <View style={styles.welcomeContainer}>
          <Text style={styles.welcomeEmoji}>🏦</Text>
          <Text style={styles.welcomeTitle} testID="onboarding-title">Welcome to ArthaAI</Text>
          <Text style={styles.welcomeSubtitle}>Your voice-first banking guide</Text>
          <Text style={styles.welcomeDescription}>
            • Get banking help in your language{'\n'}
            • Compare money transfer costs{'\n'}
            • Stay safe from scams{'\n'}
            • Track your wages
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            testID="start-onboarding-button"
            onPress={() => { triggerHaptic('light'); setStep('language'); }}
          >
            <Text style={styles.primaryButtonText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={20} color="#ffffff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={skipOnboarding} testID="skip-onboarding-button">
            <Text style={styles.skipText}>Skip for now</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Language Selection
  if (step === 'language') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.stepTitle}>Choose Your Language</Text>
          <Text style={styles.stepSubtitle}>अपनी भाषा चुनें / আপনার ভাষা চয়ন করুন</Text>
        </View>
        <View style={styles.languageGrid}>
          {LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang.code}
              testID={`lang-${lang.code}`}
              style={styles.languageCard}
              onPress={() => handleLanguageSelect(lang.code)}
            >
              <Text style={styles.languageNative}>{lang.label}</Text>
              <Text style={styles.languageEnglish}>{lang.english}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    );
  }

  // Complete
  if (step === 'complete') {
    return (
      <View style={styles.container}>
        <View style={styles.welcomeContainer}>
          <Text style={styles.welcomeEmoji}>✅</Text>
          <Text style={styles.welcomeTitle}>All Set!</Text>
          <Text style={styles.welcomeSubtitle}>Hello {formData.name}!</Text>
          <Text style={styles.welcomeDescription}>
            Your profile is ready. You can now use ArthaAI for all your banking needs.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            testID="finish-onboarding-button"
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.primaryButtonText}>Start Using ArthaAI</Text>
            <Ionicons name="arrow-forward" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Question Steps
  const info = STEP_INFO[step];
  const promptText = prompts && info ? prompts[info.key] : '';
  const stepNum = ['name', 'state', 'occupation', 'income'].indexOf(step) + 1;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.header}>
        <Text style={styles.stepIndicator}>Step {stepNum} of 4</Text>
        <Text style={styles.stepTitle}>{info?.en}</Text>
        {promptText ? (
          <View style={styles.promptCard}>
            <Text style={styles.promptText}>{promptText}</Text>
            <TouchableOpacity onPress={replayPrompt} style={styles.replayButton} testID="replay-prompt-button">
              <Ionicons name="volume-high" size={20} color="#10b981" />
              <Text style={styles.replayText}>Replay Voice</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <View style={styles.inputSection}>
        <View style={styles.toggleRow}>
          <TouchableOpacity
            testID="voice-mode-button"
            style={[styles.toggleButton, useVoice && styles.toggleButtonActive]}
            onPress={() => setUseVoice(true)}
          >
            <Ionicons name="mic" size={20} color={useVoice ? '#ffffff' : '#6b7280'} />
            <Text style={[styles.toggleText, useVoice && styles.toggleTextActive]}>Voice</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="text-mode-button"
            style={[styles.toggleButton, !useVoice && styles.toggleButtonActive]}
            onPress={() => setUseVoice(false)}
          >
            <Ionicons name="keypad" size={20} color={!useVoice ? '#ffffff' : '#6b7280'} />
            <Text style={[styles.toggleText, !useVoice && styles.toggleTextActive]}>Type</Text>
          </TouchableOpacity>
        </View>

        {useVoice ? (
          <View style={styles.voiceInputArea}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <TouchableOpacity
                testID="onboarding-record-button"
                style={[styles.recordButton, recorderState?.isRecording && styles.recordButtonActive]}
                onPress={recorderState?.isRecording ? stopRecordingAndProcess : startRecording}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <ActivityIndicator size="large" color="#ffffff" />
                ) : (
                  <Ionicons
                    name={recorderState?.isRecording ? 'stop' : 'mic'}
                    size={48}
                    color="#ffffff"
                  />
                )}
              </TouchableOpacity>
            </Animated.View>
            <Text style={styles.voiceHint}>
              {isProcessing
                ? 'Processing your voice...'
                : recorderState?.isRecording
                ? 'Listening... Tap to stop'
                : 'Tap and speak your answer'}
            </Text>
          </View>
        ) : (
          <View style={styles.textInputArea}>
            <TextInput
              testID="onboarding-text-input"
              style={styles.textInput}
              value={textInput}
              onChangeText={setTextInput}
              placeholder="Type your answer here..."
              placeholderTextColor="#9ca3af"
              autoFocus
              onSubmitEditing={() => textInput.trim() && processAnswer(textInput.trim())}
              returnKeyType="next"
            />
            <TouchableOpacity
              testID="onboarding-submit-button"
              style={[styles.submitButton, !textInput.trim() && styles.submitButtonDisabled]}
              onPress={() => textInput.trim() && processAnswer(textInput.trim())}
              disabled={!textInput.trim()}
            >
              <Text style={styles.submitButtonText}>Next</Text>
              <Ionicons name="arrow-forward" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.summaryCard}>
        {formData.name ? <Text style={styles.summaryItem}>👤 Name: {formData.name}</Text> : null}
        {formData.home_state ? <Text style={styles.summaryItem}>🏠 State: {formData.home_state}</Text> : null}
        {formData.occupation ? <Text style={styles.summaryItem}>💼 Work: {formData.occupation}</Text> : null}
        {formData.income_range ? <Text style={styles.summaryItem}>💵 Income: {formData.income_range}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  welcomeContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, paddingTop: 80,
  },
  welcomeEmoji: { fontSize: 80, marginBottom: 16 },
  welcomeTitle: { fontSize: 32, fontWeight: 'bold', color: '#1f2937', marginBottom: 8, textAlign: 'center' },
  welcomeSubtitle: { fontSize: 18, color: '#10b981', marginBottom: 24, textAlign: 'center', fontWeight: '600' },
  welcomeDescription: { fontSize: 16, color: '#6b7280', lineHeight: 28, marginBottom: 32, textAlign: 'left' },
  primaryButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#10b981', paddingHorizontal: 32, paddingVertical: 16,
    borderRadius: 12, marginBottom: 16, minWidth: 240, gap: 8,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  skipText: { color: '#6b7280', fontSize: 14, textDecorationLine: 'underline' },
  header: { marginBottom: 24 },
  stepIndicator: { fontSize: 12, color: '#10b981', fontWeight: '600', marginBottom: 8, textTransform: 'uppercase' },
  stepTitle: { fontSize: 24, fontWeight: 'bold', color: '#1f2937', marginBottom: 8 },
  stepSubtitle: { fontSize: 16, color: '#6b7280' },
  promptCard: {
    backgroundColor: '#ecfdf5', borderRadius: 12, padding: 16, marginTop: 16,
    borderLeftWidth: 4, borderLeftColor: '#10b981',
  },
  promptText: { fontSize: 16, color: '#065f46', lineHeight: 24, marginBottom: 12 },
  replayButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6 },
  replayText: { color: '#10b981', fontSize: 14, fontWeight: '600' },
  languageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  languageCard: {
    width: '48%', backgroundColor: '#ffffff', borderRadius: 12, padding: 24,
    alignItems: 'center', borderWidth: 2, borderColor: '#e5e7eb',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  languageNative: { fontSize: 24, fontWeight: 'bold', color: '#1f2937', marginBottom: 4 },
  languageEnglish: { fontSize: 14, color: '#6b7280' },
  inputSection: { backgroundColor: '#ffffff', borderRadius: 16, padding: 20, marginBottom: 16 },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  toggleButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, borderRadius: 8, backgroundColor: '#f3f4f6', gap: 6,
  },
  toggleButtonActive: { backgroundColor: '#10b981' },
  toggleText: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  toggleTextActive: { color: '#ffffff' },
  voiceInputArea: { alignItems: 'center', paddingVertical: 24 },
  recordButton: {
    width: 120, height: 120, borderRadius: 60, backgroundColor: '#10b981',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#10b981', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 8, elevation: 8,
  },
  recordButtonActive: { backgroundColor: '#ef4444', shadowColor: '#ef4444' },
  voiceHint: { marginTop: 16, fontSize: 14, color: '#6b7280', textAlign: 'center' },
  textInputArea: { gap: 12 },
  textInput: {
    backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#d1d5db',
    borderRadius: 8, padding: 16, fontSize: 16, color: '#1f2937',
  },
  submitButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#10b981', paddingVertical: 14, borderRadius: 8, gap: 8,
  },
  submitButtonDisabled: { backgroundColor: '#d1d5db' },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  summaryCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, gap: 8 },
  summaryItem: { fontSize: 14, color: '#1f2937' },
});
