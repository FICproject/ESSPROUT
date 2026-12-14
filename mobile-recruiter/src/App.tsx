import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function RecruiterMobileApp() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.badge}>ESSPROUT RECRUITER</Text>
        <Text style={styles.title}>Recruiter Operations</Text>
        <Text style={styles.subtitle}>
          Manage assigned vacancies, candidate follow-ups, screening stages, and interviews.
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recruiter Workspace</Text>
          <Text style={styles.cardItem}>• Assigned Vacancies</Text>
          <Text style={styles.cardItem}>• Candidate Search & Stage Updates</Text>
          <Text style={styles.cardItem}>• Follow-ups & Tasks</Text>
          <Text style={styles.cardItem}>• Interview Updates</Text>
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
});
