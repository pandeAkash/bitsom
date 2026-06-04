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

export default function SchemesScreen() {
  const [occupation, setOccupation] = useState('');
  const [incomeRange, setIncomeRange] = useState('');
  const [state, setState] = useState('');
  const [schemes, setSchemes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const checkEligibility = async () => {
    if (!occupation || !incomeRange || !state) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/schemes/check?occupation=${occupation}&income_range=${incomeRange}&state=${state}`
      );
      const data = await response.json();
      setSchemes(data.eligible_schemes || []);
    } catch (error) {
      Alert.alert('Error', 'Failed to check eligibility');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🏖️ Government Schemes</Text>
        <Text style={styles.headerSubtitle}>Find schemes you're eligible for</Text>
      </View>

      {/* Eligibility Form */}
      <View style={styles.formContainer}>
        <Text style={styles.formTitle}>Check Your Eligibility</Text>
        
        <Text style={styles.label}>Occupation</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Construction, Security, Domestic"
          value={occupation}
          onChangeText={setOccupation}
        />

        <Text style={styles.label}>Monthly Income</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Below 15000, 15000-20000"
          value={incomeRange}
          onChangeText={setIncomeRange}
        />

        <Text style={styles.label}>Home State</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Bihar, Odisha, West Bengal"
          value={state}
          onChangeText={setState}
        />

        <TouchableOpacity
          style={styles.checkButton}
          onPress={checkEligibility}
          disabled={loading}
        >
          <Text style={styles.checkButtonText}>
            {loading ? 'Checking...' : 'Check Eligibility'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Eligible Schemes */}
      {schemes.length > 0 && (
        <View style={styles.schemesContainer}>
          <Text style={styles.schemesTitle}>
            ✅ You are eligible for {schemes.length} scheme(s)!
          </Text>
          {schemes.map((scheme, index) => (
            <View key={index} style={styles.schemeCard}>
              <Text style={styles.schemeName}>{scheme.name}</Text>
              <Text style={styles.schemeDescription}>{scheme.description}</Text>
              
              <View style={styles.benefitsContainer}>
                <Text style={styles.benefitsTitle}>Benefits:</Text>
                {scheme.benefits.map((benefit: string, i: number) => (
                  <Text key={i} style={styles.benefitItem}>• {benefit}</Text>
                ))}
              </View>

              <View style={styles.howToApply}>
                <Ionicons name="information-circle" size={20} color="#3b82f6" />
                <Text style={styles.howToApplyText}>{scheme.how_to_apply}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {schemes.length === 0 && !loading && occupation && (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No eligible schemes found. Try different criteria.</Text>
        </View>
      )}

      {/* Common Schemes Info */}
      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>📚 Popular Schemes</Text>
        <Text style={styles.infoText}>
          • <Text style={styles.bold}>PM Jan Dhan Yojana</Text>: Free bank account for everyone
        </Text>
        <Text style={styles.infoText}>
          • <Text style={styles.bold}>Ayushman Bharat</Text>: ₹5 lakh health insurance for low-income families
        </Text>
        <Text style={styles.infoText}>
          • <Text style={styles.bold}>e-Shram</Text>: National database for unorganized workers
        </Text>
        <Text style={styles.infoText}>
          • <Text style={styles.bold}>ESI</Text>: Health insurance for organized sector workers
        </Text>
      </View>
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
  formContainer: {
    padding: 16,
    backgroundColor: '#ffffff',
    margin: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  checkButton: {
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  checkButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  schemesContainer: {
    padding: 16,
  },
  schemesTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 16,
  },
  schemeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  schemeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  schemeDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  benefitsContainer: {
    marginBottom: 12,
  },
  benefitsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  benefitItem: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 8,
    marginVertical: 2,
  },
  howToApply: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  howToApplyText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    color: '#1f2937',
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  infoContainer: {
    padding: 16,
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
    lineHeight: 20,
  },
  bold: {
    fontWeight: '600',
    color: '#1f2937',
  },
});
