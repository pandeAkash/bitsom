import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

const API_BASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

export default function TrackScreen() {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [totalWages, setTotalWages] = useState<number | null>(null);
  const [wages, setWages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const addWageEntry = async () => {
    if (!amount) {
      Alert.alert('Error', 'Please enter wage amount');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/wages/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 'demo-user',
          amount: parseFloat(amount),
          notes: notes,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Wage entry added!');
        setAmount('');
        setNotes('');
        fetchWages();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to add wage entry');
    } finally {
      setLoading(false);
    }
  };

  const fetchWages = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/wages/demo-user?days=30`);
      const data = await response.json();
      setWages(data.wages || []);
      setTotalWages(data.total || 0);
    } catch (error) {
      console.error('Failed to fetch wages:', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchWages();
  }, []);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>💵 Wage Tracker</Text>
        <Text style={styles.headerSubtitle}>Track your daily earnings</Text>
      </View>

      {/* Add Wage Form */}
      <View style={styles.formContainer}>
        <Text style={styles.formTitle}>Add Today's Wage</Text>
        <TextInput
          style={styles.input}
          placeholder="Amount (₹)"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={[styles.input, { height: 80 }]}
          placeholder="Notes (optional)"
          multiline
          value={notes}
          onChangeText={setNotes}
        />
        <TouchableOpacity
          style={styles.addButton}
          onPress={addWageEntry}
          disabled={loading}
        >
          <Ionicons name="add-circle" size={24} color="#ffffff" />
          <Text style={styles.addButtonText}>
            {loading ? 'Adding...' : 'Add Wage'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Summary Card */}
      {totalWages !== null && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <Ionicons name="trending-up" size={32} color="#10b981" />
            <Text style={styles.summaryLabel}>Last 30 Days Total</Text>
          </View>
          <Text style={styles.summaryAmount}>₹{totalWages.toFixed(2)}</Text>
          <Text style={styles.summarySubtext}>
            {wages.length} wage entries • Avg: ₹{(totalWages / 30).toFixed(2)}/day
          </Text>
        </View>
      )}

      {/* Wage History */}
      <View style={styles.historyContainer}>
        <Text style={styles.historyTitle}>Recent Entries</Text>
        {wages.length === 0 ? (
          <Text style={styles.emptyText}>No wage entries yet. Add your first entry above!</Text>
        ) : (
          wages.map((wage, index) => (
            <View key={index} style={styles.wageCard}>
              <View style={styles.wageHeader}>
                <Ionicons name="cash" size={24} color="#10b981" />
                <View style={styles.wageDetails}>
                  <Text style={styles.wageAmount}>₹{wage.amount.toFixed(2)}</Text>
                  <Text style={styles.wageDate}>
                    {new Date(wage.date).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
              </View>
              {wage.notes && <Text style={styles.wageNotes}>{wage.notes}</Text>}
            </View>
          ))
        )}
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
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  addButton: {
    flexDirection: 'row',
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    marginLeft: 8,
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    marginLeft: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  summaryAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 4,
  },
  summarySubtext: {
    fontSize: 14,
    color: '#6b7280',
  },
  historyContainer: {
    padding: 16,
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 14,
    color: '#6b7280',
    paddingVertical: 32,
  },
  wageCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  wageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wageDetails: {
    marginLeft: 12,
    flex: 1,
  },
  wageAmount: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
  },
  wageDate: {
    fontSize: 14,
    color: '#6b7280',
  },
  wageNotes: {
    marginTop: 8,
    fontSize: 14,
    color: '#6b7280',
  },
});
