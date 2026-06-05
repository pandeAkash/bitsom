import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { storage } from '@/src/utils/storage';

type Profile = {
  id?: string;
  name: string;
  home_state: string;
  occupation: string;
  income_range: string;
  preferred_language: string;
};

const LANGUAGE_NAMES: Record<string, string> = {
  hindi: 'हिंदी (Hindi)',
  bengali: 'বাংলা (Bengali)',
  tamil: 'தமிழ் (Tamil)',
  odia: 'ଓଡ଼ିଆ (Odia)',
  bhojpuri: 'भोजपुरी (Bhojpuri)',
  meitei: 'মৈতৈলোন্ (Meitei)',
};

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const stored = await storage.getItem('user_profile', null);
      if (stored) {
        setProfile(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Load profile error:', e);
    }
  };

  const handleResetProfile = () => {
    Alert.alert(
      'Reset Profile?',
      'This will delete your current profile and you can set up a new one.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await storage.removeItem('user_profile');
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} testID="profile-screen">
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <Ionicons name="person-circle" size={100} color="#10b981" />
        </View>
        <Text style={styles.name} testID="profile-name">
          {profile?.name || 'Guest User'}
        </Text>
        <Text style={styles.subtitle}>
          {profile?.occupation || 'Welcome to ArthaAI'}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Profile Information</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="home" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Home State:</Text>
            <Text style={styles.infoValue}>{profile?.home_state || 'Not set'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="briefcase" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Occupation:</Text>
            <Text style={styles.infoValue}>{profile?.occupation || 'Not set'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="cash" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Income:</Text>
            <Text style={styles.infoValue}>{profile?.income_range || 'Not set'}</Text>
          </View>
          <View style={[styles.infoRow, styles.infoRowLast]}>
            <Ionicons name="language" size={20} color="#6b7280" />
            <Text style={styles.infoLabel}>Language:</Text>
            <Text style={styles.infoValue}>
              {LANGUAGE_NAMES[profile?.preferred_language || 'hindi']}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        <TouchableOpacity style={styles.settingItem} testID="setting-language">
          <Ionicons name="language" size={24} color="#10b981" />
          <Text style={styles.settingText}>Change Language</Text>
          <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingItem} testID="setting-notifications">
          <Ionicons name="notifications" size={24} color="#10b981" />
          <Text style={styles.settingText}>Notifications</Text>
          <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingItem} testID="setting-privacy">
          <Ionicons name="lock-closed" size={24} color="#10b981" />
          <Text style={styles.settingText}>Privacy & Security</Text>
          <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingItem} testID="setting-help">
          <Ionicons name="help-circle" size={24} color="#10b981" />
          <Text style={styles.settingText}>Help & Support</Text>
          <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About ArthaAI</Text>
        <View style={styles.aboutCard}>
          <Text style={styles.aboutText}>
            ArthaAI is your trusted banking companion, designed specifically for migrant workers. We help you with banking guidance, money transfers, savings, and protecting you from scams — all in your language.
          </Text>
          <Text style={styles.version}>Version 1.1.0</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.resetButton}
        onPress={handleResetProfile}
        testID="reset-profile-button"
      >
        <Ionicons name="refresh" size={24} color="#ef4444" />
        <Text style={styles.resetText}>Reset Profile / Re-onboard</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: {
    alignItems: 'center', padding: 32, backgroundColor: '#ffffff',
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
  },
  avatarContainer: { marginBottom: 16 },
  name: { fontSize: 24, fontWeight: 'bold', color: '#1f2937', marginBottom: 4 },
  subtitle: { fontSize: 16, color: '#6b7280' },
  section: { padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#1f2937', marginBottom: 12 },
  infoCard: {
    backgroundColor: '#ffffff', borderRadius: 12, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  infoRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  infoRowLast: { borderBottomWidth: 0 },
  infoLabel: { marginLeft: 12, fontSize: 14, color: '#6b7280', flex: 1 },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#1f2937' },
  settingItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff',
    padding: 16, borderRadius: 12, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1, shadowRadius: 2, elevation: 2,
  },
  settingText: { flex: 1, marginLeft: 12, fontSize: 16, color: '#1f2937' },
  aboutCard: {
    backgroundColor: '#ffffff', borderRadius: 12, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  aboutText: { fontSize: 14, color: '#6b7280', lineHeight: 22, marginBottom: 12 },
  version: { fontSize: 12, color: '#9ca3af' },
  resetButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#ffffff', marginHorizontal: 16, marginBottom: 32,
    padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#ef4444', gap: 8,
  },
  resetText: { fontSize: 16, fontWeight: '600', color: '#ef4444' },
});
