import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function CandidateMobileApp() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.badge}>ESSPROUT CANDIDATE</Text>
        <Text style={styles.title}>Find Your Dream Job.{'\n'}Build Your Future.</Text>
        <Text style={styles.subtitle}>
          Search Normal & Hot Jobs, track applications, and manage your 3-month free trial.
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quick Actions</Text>
          <Text style={styles.cardItem}>• Job Search & Location Filters</Text>
          <Text style={styles.cardItem}>• Saved & Applied Jobs</Text>
          <Text style={styles.cardItem}>• Resume Upload & Profile</Text>
          <Text style={styles.cardItem}>• Interview Updates & Notifications</Text>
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
});
