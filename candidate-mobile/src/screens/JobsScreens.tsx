import React, { useEffect, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Badge, Button, Card, EmptyState, Input, LoadingView, Screen } from '../components/ui';
import { apiClient } from '../services/api';
import { colors, spacing } from '../theme';

export function JobsScreen({ navigation }: { navigation: any }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<any[]>([]);

  const fetchJobs = async (search?: string) => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/jobs', { params: search ? { q: search } : undefined });
      setJobs(data?.data ?? data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  return (
    <Screen>
      <View style={styles.searchBar}>
        <Input
          placeholder="Search jobs, skills, or locations..."
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => fetchJobs(query)}
        />
        <Button title="Search" onPress={() => fetchJobs(query)} />
      </View>

      {loading ? (
        <LoadingView message="Fetching jobs..." />
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState title="No jobs found" description="Try adjusting your search keywords." />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => navigation.navigate('JobDetails', { jobId: item._id ?? item.id, job: item })}
            >
              <Card style={styles.card}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.meta}>
                  {item.company?.name ?? item.companyName ?? 'Employer'} · {item.location ?? 'India'}
                </Text>
                <View style={styles.badges}>
                  <Badge label={item.jobType ?? 'Full-Time'} tone="info" />
                  {item.category ? <Badge label={item.category} tone="neutral" /> : null}
                  {item.isHot ? <Badge label="Hot Job" tone="warning" /> : null}
                </View>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
    </Screen>
  );
}

export function JobDetailsScreen({ route }: { route: any }) {
  const { jobId, job: initialJob } = route.params ?? {};
  const [job, setJob] = useState<any>(initialJob ?? null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (jobId) {
      apiClient.get(`/jobs/${jobId}`).then((res) => setJob(res.data?.data ?? res.data)).catch(() => {});
    }
  }, [jobId]);

  const handleApply = async () => {
    setApplying(true);
    try {
      await apiClient.post('/applications', { jobId });
      Alert.alert('Success', 'Application submitted successfully.');
    } catch (err: any) {
      Alert.alert('Could not apply', err?.response?.data?.message ?? 'Please try again.');
    } finally {
      setApplying(false);
    }
  };

  if (!job) return <LoadingView message="Loading job details..." />;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <Card style={styles.card}>
          <Text style={styles.detailTitle}>{job.title}</Text>
          <Text style={styles.meta}>
            {job.company?.name ?? job.companyName ?? 'Employer'} · {job.location ?? 'India'}
          </Text>
          <View style={styles.badges}>
            <Badge label={job.jobType ?? 'Full-Time'} tone="info" />
            {job.workMode ? <Badge label={job.workMode} tone="neutral" /> : null}
            {job.isHot ? <Badge label="Hot Job" tone="warning" /> : null}
          </View>
        </Card>
        <Card style={styles.card}>
          <Text style={styles.sectionHeading}>Description</Text>
          <Text style={styles.body}>{job.description ?? 'No description provided.'}</Text>
        </Card>
        <Button title="Apply Now" onPress={handleApply} loading={applying} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBar: { padding: spacing.lg, gap: spacing.xs, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  list: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.xs },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  detailTitle: { fontSize: 22, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  sectionHeading: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
});
