import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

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

export default function HomeScreen() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const [isUploading, setIsUploading] = useState(false);
  const [transcript, setTranscript] = useState<string>('');
  const [aiResponse, setAiResponse] = useState<string>('');
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [isContinuousMode, setIsContinuousMode] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('hindi');
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const player = useAudioPlayer(audioUri ? { uri: audioUri } : null);

  useEffect(() => {
    initAudio();
  }, []);

  const initAudio = async () => {
    try {
      // Set audio mode for recording
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });

      // Check permission
      const status = await getRecordingPermissionsAsync();
      if (status?.status === 'granted') {
        setHasPermission(true);
        return;
      }
      const response = await requestRecordingPermissionsAsync();
      setHasPermission(response.status === 'granted');
    } catch (error) {
      console.error('Init audio error:', error);
      setHasPermission(false);
    }
  };

  const requestPermission = async () => {
    try {
      const response = await requestRecordingPermissionsAsync();
      setHasPermission(response.status === 'granted');
    } catch (error) {
      console.error('Permission error:', error);
      setHasPermission(false);
    }
  };

  const startRecording = async () => {
    if (!hasPermission) {
      Alert.alert(
        'Permission Required',
        'Please grant microphone permission to use voice features.',
        [
          { text: 'Cancel' },
          { text: 'Grant Permission', onPress: requestPermission },
        ]
      );
      return;
    }

    try {
      triggerHaptic('medium');
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      console.error('Recording start error:', err);
      Alert.alert('Error', 'Could not start recording. Please try again.');
    }
  };

  const stopRecordingAndProcess = async () => {
    try {
      triggerHaptic('success');
      await recorder.stop();
      const recordingUri = recorder.uri;

      if (!recordingUri) {
        Alert.alert('Error', 'No recording available.');
        return;
      }

      setIsUploading(true);
      setTranscript('');
      setAiResponse('');
      setAudioUri(null);

      // Upload and process via FileSystem.uploadAsync (works on native)
      if (Platform.OS !== 'web') {
        const uploadResult = await FileSystem.uploadAsync(
          `${API_BASE_URL}/api/voice/interact`,
          recordingUri,
          {
            httpMethod: 'POST',
            uploadType: FileSystem.FileSystemUploadType.MULTIPART,
            fieldName: 'file',
            parameters: {
              language: selectedLanguage,
              user_id: 'demo-user',
              session_id: 'default-session',
            },
          }
        );

        if (uploadResult.status !== 200) {
          console.error('Upload failed:', uploadResult.status, uploadResult.body);
          let errMsg = 'Failed to process your voice. Please try again.';
          try {
            const errData = JSON.parse(uploadResult.body);
            if (errData.detail) errMsg = errData.detail;
          } catch {}
          Alert.alert('Voice Processing Error', errMsg);
          return;
        }

        const responseData = JSON.parse(uploadResult.body);
        setTranscript(responseData.transcript_text || '');
        setAiResponse(responseData.ai_response_text || '');

        // Save TTS audio
        if (responseData.tts?.audio_base64) {
          const fileUri = `${FileSystem.documentDirectory}response.mp3`;
          await FileSystem.writeAsStringAsync(fileUri, responseData.tts.audio_base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          setAudioUri(fileUri);
        }
      } else {
        // Web: Use fetch with FormData
        const response = await fetch(recordingUri);
        const blob = await response.blob();
        
        if (blob.size < 500) {
          Alert.alert('Recording too short', 'Please record for at least 1 second and speak clearly.');
          return;
        }
        
        const formData = new FormData();
        // Detect mime type for proper extension
        const mimeType = blob.type || 'audio/webm';
        const ext = mimeType.includes('mp4') || mimeType.includes('m4a') ? 'm4a' :
                    mimeType.includes('mpeg') || mimeType.includes('mp3') ? 'mp3' :
                    mimeType.includes('wav') ? 'wav' : 'webm';
        formData.append('file', blob, `recording.${ext}`);
        formData.append('language', selectedLanguage);
        formData.append('user_id', 'demo-user');
        formData.append('session_id', 'default-session');

        const apiResponse = await fetch(`${API_BASE_URL}/api/voice/interact`, {
          method: 'POST',
          body: formData,
        });

        if (!apiResponse.ok) {
          let errMsg = 'Failed to process your voice. Please try again.';
          try {
            const errData = await apiResponse.json();
            if (errData.detail) errMsg = errData.detail;
          } catch {}
          Alert.alert('Voice Processing Error', errMsg);
          return;
        }

        const responseData = await apiResponse.json();
        setTranscript(responseData.transcript_text || '');
        setAiResponse(responseData.ai_response_text || '');

        if (responseData.tts?.audio_base64) {
          const audioBlob = base64ToBlob(responseData.tts.audio_base64, 'audio/mpeg');
          const url = URL.createObjectURL(audioBlob);
          setAudioUri(url);
        }
      }
    } catch (err) {
      console.error('Processing error:', err);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setIsUploading(false);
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

  const playResponse = () => {
    if (audioUri && player) {
      try {
        player.play();
      } catch (e) {
        console.error('Play error:', e);
      }
    }
  };

  const stopPlayback = () => {
    if (player) {
      try {
        player.pause();
      } catch (e) {
        console.error('Pause error:', e);
      }
    }
  };

  const isRecording = recorderState?.isRecording || false;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle} testID="app-title">🏦 ArthaAI</Text>
        <Text style={styles.headerSubtitle}>Your Banking Companion</Text>
      </View>

      {/* Language Selector */}
      <View style={styles.languageContainer}>
        <Text style={styles.sectionTitle}>Select Language / भाषा चुनें</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.languageScroll}>
          {[
            { code: 'hindi', label: 'हिंदी' },
            { code: 'bengali', label: 'বাংলা' },
            { code: 'tamil', label: 'தமிழ்' },
            { code: 'odia', label: 'ଓଡ଼ିଆ' },
            { code: 'bhojpuri', label: 'भोजपुरी' },
            { code: 'meitei', label: 'মৈতৈলোন্' },
          ].map((lang) => (
            <TouchableOpacity
              key={lang.code}
              testID={`language-${lang.code}`}
              style={[
                styles.languageButton,
                selectedLanguage === lang.code && styles.languageButtonActive,
              ]}
              onPress={() => setSelectedLanguage(lang.code)}
            >
              <Text
                style={[
                  styles.languageButtonText,
                  selectedLanguage === lang.code && styles.languageButtonTextActive,
                ]}
              >
                {lang.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Voice Recording Section */}
      <View style={styles.voiceSection}>
        <View style={styles.microphoneContainer}>
          <TouchableOpacity
            testID="voice-record-button"
            style={[
              styles.micButton,
              isRecording && styles.micButtonRecording,
            ]}
            onPress={isRecording ? stopRecordingAndProcess : startRecording}
            disabled={isUploading}
          >
            {isUploading ? (
              <ActivityIndicator size="large" color="#ffffff" />
            ) : (
              <Ionicons
                name={isRecording ? 'stop' : 'mic'}
                size={48}
                color="#ffffff"
              />
            )}
          </TouchableOpacity>
          <Text style={styles.micStatus}>
            {isUploading
              ? 'Processing...'
              : isRecording
              ? 'Recording... Tap to stop'
              : 'Tap to speak'}
          </Text>
        </View>

        {/* Interaction Mode Toggle */}
        <TouchableOpacity
          testID="mode-toggle-button"
          style={styles.modeToggle}
          onPress={() => setIsContinuousMode(!isContinuousMode)}
        >
          <Ionicons
            name={isContinuousMode ? 'radio-button-on' : 'radio-button-off'}
            size={24}
            color="#10b981"
          />
          <Text style={styles.modeText}>
            {isContinuousMode ? 'Continuous Mode' : 'Push-to-Talk Mode'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Transcript Display */}
      {transcript ? (
        <View style={styles.messageContainer} testID="user-transcript">
          <View style={styles.messageHeader}>
            <Ionicons name="person-circle" size={24} color="#3b82f6" />
            <Text style={styles.messageLabel}>You said:</Text>
          </View>
          <Text style={styles.messageText}>{transcript}</Text>
        </View>
      ) : null}

      {/* AI Response Display */}
      {aiResponse ? (
        <View style={styles.messageContainer} testID="ai-response">
          <View style={styles.messageHeader}>
            <Ionicons name="chatbubbles" size={24} color="#10b981" />
            <Text style={styles.messageLabel}>ArthaAI says:</Text>
          </View>
          <Text style={styles.messageText}>{aiResponse}</Text>

          {/* Playback Controls */}
          {audioUri && (
            <View style={styles.playbackControls}>
              <TouchableOpacity
                testID="play-response-button"
                style={styles.playButton}
                onPress={playResponse}
              >
                <Ionicons name="play" size={24} color="#ffffff" />
                <Text style={styles.playButtonText}>Play Response</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="stop-playback-button"
                style={[styles.playButton, styles.stopButton]}
                onPress={stopPlayback}
              >
                <Ionicons name="stop" size={24} color="#ffffff" />
                <Text style={styles.playButtonText}>Stop</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : null}

      {/* Welcome Card if no transcript yet */}
      {!transcript && !aiResponse && (
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeTitle}>👋 Welcome to ArthaAI</Text>
          <Text style={styles.welcomeText}>
            Tap the microphone and ask me anything about banking, money transfers, savings, or scams.
            I&apos;ll respond in your language!
          </Text>
          <Text style={styles.welcomeExample}>
            Try asking: &quot;Paisa kaise bhejun apne ghar?&quot; or &quot;ATM kaise use karte hain?&quot;
          </Text>
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          <TouchableOpacity style={styles.actionButton} testID="action-send-money">
            <Ionicons name="cash" size={32} color="#10b981" />
            <Text style={styles.actionText}>Send Money</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} testID="action-check-scam">
            <Ionicons name="shield-checkmark" size={32} color="#f59e0b" />
            <Text style={styles.actionText}>Check Scam</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} testID="action-atm-guide">
            <Ionicons name="help-circle" size={32} color="#3b82f6" />
            <Text style={styles.actionText}>ATM Guide</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} testID="action-schemes">
            <Ionicons name="card" size={32} color="#8b5cf6" />
            <Text style={styles.actionText}>Schemes</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#6b7280',
  },
  languageContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  languageScroll: {
    flexDirection: 'row',
  },
  languageButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    marginRight: 8,
  },
  languageButtonActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  languageButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  languageButtonTextActive: {
    color: '#ffffff',
  },
  voiceSection: {
    alignItems: 'center',
    marginVertical: 32,
  },
  microphoneContainer: {
    alignItems: 'center',
  },
  micButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  micButtonRecording: {
    backgroundColor: '#ef4444',
  },
  micStatus: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  modeText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#1f2937',
  },
  messageContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  messageLabel: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  messageText: {
    fontSize: 16,
    color: '#1f2937',
    lineHeight: 24,
  },
  playbackControls: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  playButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 12,
    borderRadius: 8,
  },
  stopButton: {
    backgroundColor: '#ef4444',
  },
  playButtonText: {
    marginLeft: 8,
    color: '#ffffff',
    fontWeight: '600',
  },
  welcomeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#10b981',
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  welcomeText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 22,
    marginBottom: 12,
  },
  welcomeExample: {
    fontSize: 13,
    color: '#10b981',
    fontStyle: 'italic',
    fontWeight: '500',
  },
  quickActions: {
    marginTop: 24,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  actionText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
  },
});
