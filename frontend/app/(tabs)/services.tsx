import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

type Service = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  color: string;
};

const SERVICES: Service[] = [
  {
    id: 'send-money',
    icon: 'cash-outline',
    title: 'Send Money',
    subtitle: 'Compare & save on transfer fees',
    color: '#10b981',
  },
  {
    id: 'check-balance',
    icon: 'wallet-outline',
    title: 'Check Balance',
    subtitle: 'Learn how to check account balance',
    color: '#3b82f6',
  },
  {
    id: 'atm-guide',
    icon: 'card-outline',
    title: 'ATM Tutorial',
    subtitle: 'Step-by-step ATM usage guide',
    color: '#8b5cf6',
  },
  {
    id: 'open-account',
    icon: 'add-circle-outline',
    title: 'Open Bank Account',
    subtitle: 'How to open a new bank account',
    color: '#f59e0b',
  },
  {
    id: 'check-scam',
    icon: 'shield-checkmark-outline',
    title: 'Check for Scams',
    subtitle: 'Identify fraud & stay safe',
    color: '#ef4444',
  },
  {
    id: 'schemes',
    icon: 'document-text-outline',
    title: 'Govt Schemes',
    subtitle: 'Check scheme eligibility',
    color: '#06b6d4',
  },
];

export default function ServicesScreen() {
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [destination, setDestination] = useState('');
  const [remittanceResult, setRemittanceResult] = useState<any>(null);
  const [scamDescription, setScamDescription] = useState('');
  const [scamResult, setScamResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleServicePress = (serviceId: string) => {
    setSelectedService(serviceId);
    setRemittanceResult(null);
    setScamResult(null);
  };

  const compareRemittance = async () => {
    if (!amount || !destination) {
      Alert.alert('Error', 'Please enter amount and destination');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/remittance/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(amount),
          destination_state: destination,
        }),
      });
      const data = await response.json();
      setRemittanceResult(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to compare remittance options');
    } finally {
      setLoading(false);
    }
  };

  const checkScam = async () => {
    if (!scamDescription) {
      Alert.alert('Error', 'Please describe what you received');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/scams/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: scamDescription }),
      });
      const data = await response.json();
      setScamResult(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to check scam');
    } finally {
      setLoading(false);
    }
  };

  const renderServiceDetail = () => {
    if (selectedService === 'send-money') {
      return (
        <View style={styles.detailContainer}>
          <Text style={styles.detailTitle}>💸 Send Money - Compare Options</Text>
          <TextInput
            style={styles.input}
            placeholder="Amount (₹)"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={styles.input}
            placeholder="Destination State (e.g., Bihar)"
            value={destination}
            onChangeText={setDestination}
          />
          <TouchableOpacity
            style={styles.compareButton}
            onPress={compareRemittance}
            disabled={loading}
          >
            <Text style={styles.compareButtonText}>
              {loading ? 'Comparing...' : 'Compare Options'}
            </Text>
          </TouchableOpacity>

          {remittanceResult && (
            <View style={styles.resultContainer}>
              <Text style={styles.resultTitle}>💰 Best Options:</Text>
              {remittanceResult.comparisons?.slice(0, 3).map((comp: any, index: number) => (
                <View key={index} style={styles.comparisonCard}>
                  <View style={styles.comparisonHeader}>
                    <Text style={styles.comparisonMethod}>{comp.method}</Text>
                    {index === 0 && <Text style={styles.bestBadge}>✨ BEST</Text>}
                  </View>
                  <Text style={styles.comparisonDetail}>Fee: ₹{comp.fee.toFixed(2)}</Text>
                  <Text style={styles.comparisonDetail}>Time: {comp.time}</Text>
                  <Text style={styles.comparisonDetail}>Safety: {comp.safety}</Text>
                  <Text style={styles.savingsText}>
                    💵 Save ₹{comp.savings_vs_agent.toFixed(2)} vs Agent
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      );
    }

    if (selectedService === 'check-scam') {
      return (
        <View style={styles.detailContainer}>
          <Text style={styles.detailTitle}>🛡️ Check for Scams</Text>
          <TextInput
            style={[styles.input, { height: 100 }]}
            placeholder="Describe the SMS, call, or offer you received..."
            multiline
            value={scamDescription}
            onChangeText={setScamDescription}
          />
          <TouchableOpacity
            style={styles.compareButton}
            onPress={checkScam}
            disabled={loading}
          >
            <Text style={styles.compareButtonText}>
              {loading ? 'Checking...' : 'Check for Scam'}
            </Text>
          </TouchableOpacity>

          {scamResult && (
            <View style={[
              styles.resultContainer,
              scamResult.is_likely_scam ? styles.scamWarning : styles.scamSafe
            ]}>
              <Text style={styles.scamTitle}>
                {scamResult.is_likely_scam ? '⚠️ LIKELY SCAM!' : '✅ Probably Safe'}
              </Text>
              {scamResult.scam_type && (
                <Text style={styles.scamType}>Type: {scamResult.scam_type}</Text>
              )}
              <Text style={styles.scamWarningText}>{scamResult.warning}</Text>
              <Text style={styles.scamAdvice}>💡 {scamResult.advice}</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={styles.detailContainer}>
        <Text style={styles.detailTitle}>Coming Soon</Text>
        <Text style={styles.detailText}>
          This feature is under development. Use the voice assistant for guidance.
        </Text>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Banking Services</Text>
        <Text style={styles.headerSubtitle}>Select a service to learn more</Text>
      </View>

      {!selectedService ? (
        <View style={styles.servicesGrid}>
          {SERVICES.map((service) => (
            <TouchableOpacity
              key={service.id}
              style={styles.serviceCard}
              onPress={() => handleServicePress(service.id)}
            >
              <View style={[styles.iconContainer, { backgroundColor: service.color }]}>
                <Ionicons name={service.icon} size={40} color="#ffffff" />
              </View>
              <Text style={styles.serviceTitle}>{service.title}</Text>
              <Text style={styles.serviceSubtitle}>{service.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => setSelectedService(null)}
          >
            <Ionicons name="arrow-back" size={24} color="#10b981" />
            <Text style={styles.backButtonText}>Back to Services</Text>
          </TouchableOpacity>
          {renderServiceDetail()}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    padding: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
  },
  serviceCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    marginHorizontal: '1%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  serviceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 4,
  },
  serviceSubtitle: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  backButtonText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#10b981',
  },
  detailContainer: {
    padding: 16,
  },
  detailTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  detailText: {
    fontSize: 16,
    color: '#6b7280',
    lineHeight: 24,
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  compareButton: {
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 20,
  },
  compareButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  comparisonCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  comparisonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  comparisonMethod: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  bestBadge: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#10b981',
  },
  comparisonDetail: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  savingsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
    marginTop: 8,
  },
  scamWarning: {
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
    borderWidth: 2,
  },
  scamSafe: {
    backgroundColor: '#f0fdf4',
    borderColor: '#10b981',
    borderWidth: 2,
  },
  scamTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  scamType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ef4444',
    marginBottom: 8,
  },
  scamWarningText: {
    fontSize: 15,
    color: '#1f2937',
    lineHeight: 22,
    marginBottom: 12,
  },
  scamAdvice: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
});
