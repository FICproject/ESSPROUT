import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Badge, Card, LoadingView, Screen, StatCard } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/api';
import { colors, spacing } from '../theme';

export function DashboardScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [jobs, setJobs] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);

  const load = async () => {
    try {
      const [jobsRes, appsRes] = await Promise.all([
        apiClient.get('/jobs', { params: { limit: 5 } }),
        apiClient.get('/applications/my').catch(() => ({ data: { data: [] } })),
      ]);
      setJobs(jobsRes.data?.data ?? jobsRes.data ?? []);
      setApplications(appsRes.data?.data ?? appsRes.data ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingView message="Loading your dashboard..." />;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <Text style={styles.greeting}>Hello, {user?.fullName || 'Candidate'}</Text>
        <Text style={styles.sub}>Track your applications and discover hot jobs</Text>

        <View style={styles.statsRow}>
          <StatCard label="Applications" value={applications.length} />
          <StatCard label="Open Jobs" value={jobs.length} />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recommended Jobs</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Jobs')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {jobs.map((job) => (
          <TouchableOpacity
            key={job._id ?? job.id}
            onPress={() => navigation.navigate('JobDetails', { jobId: job._id ?? job.id, job })}
          >
            <Card style={styles.jobCard}>
              <Text style={styles.jobTitle}>{job.title}</Text>
              <Text style={styles.jobMeta}>
                {job.company?.name ?? job.companyName ?? 'ESSPROUT Employer'} · {job.location ?? 'India'}
              </Text>
              <View style={styles.row}>
                <Badge label={job.jobType ?? 'Full-Time'} tone="info" />
                {job.isHot ? <Badge label="Hot Job" tone="warning" /> : null}
              </View>
            </Card>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  greeting: { fontSize: 22, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, color: colors.textMuted, marginBottom: spacing.xs },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  seeAll: { fontSize: 14, fontWeight: '600', color: colors.primary },
  jobCard: { gap: spacing.xs },
  jobTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  jobMeta: { fontSize: 13, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
