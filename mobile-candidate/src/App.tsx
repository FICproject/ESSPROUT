import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

const API_URL = 'http://localhost:5000/api/v1';

interface JobItem {
  _id: string;
  title: string;
  location: string;
  jobType: string;
}

export default function CandidateMobileApp() {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/jobs?limit=10`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) setJobs(res.data);
      })
      .catch(() => setError('Unable to reach ESSPROUT API'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.badge}>ESSPROUT CANDIDATE</Text>
        <Text style={styles.title}>Find Your Dream Job.{'\n'}Build Your Future.</Text>
        <Text style={styles.subtitle}>
          Search Normal &amp; Hot Jobs, track applications, and apply for free.
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Live Published Jobs</Text>
          {loading ? (
            <Text style={styles.cardItem}>Loading jobs...</Text>
          ) : error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : jobs.length === 0 ? (
            <Text style={styles.cardItem}>No published jobs available right now.</Text>
          ) : (
            jobs.map((j) => (
              <Text key={j._id} style={styles.cardItem}>
                • {j.title} ({j.location} • {j.jobType})
              </Text>
            ))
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
  title: { fontSize: 28, fontWeight: '700', color: '#151515', lineHeight: 34 },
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
