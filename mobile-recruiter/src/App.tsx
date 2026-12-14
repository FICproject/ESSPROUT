import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

const API_URL = 'http://localhost:5000/api/v1';

interface HealthStatus {
  status: string;
  service: string;
}

export default function RecruiterMobileApp() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL.replace('/api/v1', '')}/health`)
      .then((r) => r.json())
      .then((res) => setHealth(res))
      .catch(() => setError('Unable to reach ESSPROUT API'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.badge}>ESSPROUT RECRUITER</Text>
        <Text style={styles.title}>Recruiter Operations</Text>
        <Text style={styles.subtitle}>
          Manage assigned vacancies, candidate follow-ups, screening stages, and interviews.
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>API Connection Status</Text>
          {loading ? (
            <Text style={styles.cardItem}>Connecting to ESSPROUT API...</Text>
          ) : error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : (
            <Text style={styles.cardItem}>
              Service: {health?.service} ({health?.status}) — Sign in to load assigned vacancies.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 24 },
  badge: { fontSize: 12, fontWeight: '700', color: '#079B55', marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '700', color: '#151515' },
  subtitle: { fontSize: 14, color: '#5C6460', marginTop: 10, lineHeight: 20 },
  card: {
    marginTop: 24,
    padding: 18,
    borderRadius: 16,
    backgroundColor: '#F7F8F6',
    borderWidth: 1,
    borderColor: '#E2E6E3',
  },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#151515', marginBottom: 10 },
  cardItem: { fontSize: 14, color: '#151515', marginBottom: 6 },
  errorText: { fontSize: 14, color: '#DC2626', marginBottom: 6 },
});
