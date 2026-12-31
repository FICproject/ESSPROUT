import React, { useEffect, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, EmptyState, Input, LoadingView, Screen, StatCard } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/api';
import { colors, spacing } from '../theme';

export function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Validation', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      Alert.alert('Login failed', err?.response?.data?.message ?? 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.authContainer}>
          <View style={styles.brand}>
            <Text style={styles.brandName}>ESSPROUT</Text>
            <Text style={styles.sub}>Employer & HR Portal</Text>
          </View>
          <Card>
            <Text style={styles.heading}>Employer Sign In</Text>
            <Input label="Work Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="hr@company.com" />
            <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Enter password" />
            <Button title="Sign In" onPress={handleLogin} loading={loading} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function DashboardScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [jobs, setJobs] = useState<any[]>([]);

  const load = async () => {
    try {
      const res = await apiClient.get('/jobs', { params: { limit: 10 } });
      setJobs(res.data?.data ?? res.data ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingView message="Loading employer dashboard..." />;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <Text style={styles.heading}>{user?.companyName || user?.fullName || 'Employer Dashboard'}</Text>
        <View style={styles.row}>
          <StatCard label="Posted Jobs" value={jobs.length} />
          <StatCard label="Active" value={jobs.filter((j) => j.status === 'published').length} />
        </View>
        <Button title="Post New Job" onPress={() => navigation.navigate('PostJob')} />
      </ScrollView>
    </Screen>
  );
}

export function EmployerJobsScreen({ navigation }: { navigation: any }) {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/jobs')
      .then((res) => setJobs(res.data?.data ?? res.data ?? []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingView message="Loading jobs..." />;

  return (
    <Screen>
      <View style={styles.topAction}>
        <Button title="+ Post Job" onPress={() => navigation.navigate('PostJob')} />
      </View>
      <FlatList
        data={jobs}
        keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState title="No jobs yet" description="Create your first job posting." />}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.sub}>{item.location ?? 'India'}</Text>
            <Badge label={item.status ?? 'draft'} tone={item.status === 'published' ? 'success' : 'warning'} />
          </Card>
        )}
      />
    </Screen>
  );
}

export function PostJobScreen({ navigation }: { navigation: any }) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('IT & Software');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!title.trim() || !location.trim()) {
      Alert.alert('Validation', 'Title and location are required.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/jobs', { title: title.trim(), location: location.trim(), category, description });
      Alert.alert('Success', 'Job posted successfully.');
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message ?? 'Could not create job.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <Card>
          <Input label="Job Title" value={title} onChangeText={setTitle} placeholder="Senior React Native Developer" />
          <Input label="Location" value={location} onChangeText={setLocation} placeholder="Bengaluru, Karnataka" />
          <Input label="Category" value={category} onChangeText={setCategory} placeholder="IT & Software" />
          <Input label="Description" value={description} onChangeText={setDescription} multiline style={{ height: 100, textAlignVertical: 'top', paddingTop: 10 }} placeholder="Role responsibilities..." />
          <Button title="Publish Job" onPress={handleSubmit} loading={loading} />
        </Card>
      </ScrollView>
    </Screen>
  );
}

export function ApplicantsScreen() {
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/applications')
      .then((res) => setApps(res.data?.data ?? res.data ?? []))
      .catch(() => setApps([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingView message="Loading applicants..." />;

  return (
    <Screen>
      <FlatList
        data={apps}
        keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState title="No applicants yet" description="Applications to your jobs will appear here." />}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Text style={styles.title}>{item.candidate?.fullName ?? item.candidateName ?? 'Applicant'}</Text>
            <Text style={styles.sub}>{item.job?.title ?? item.jobTitle ?? ''}</Text>
            <Badge label={item.status ?? 'applied'} tone="info" />
          </Card>
        )}
      />
    </Screen>
  );
}

export function ProfileScreen() {
  const { user, logout } = useAuth();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <Card style={styles.card}>
          <Text style={styles.title}>{user?.companyName ?? user?.fullName ?? 'Employer'}</Text>
          <Text style={styles.sub}>{user?.email}</Text>
          <Badge label={user?.role ?? 'employer'} tone="success" />
        </Card>
        <Button title="Sign Out" variant="danger" onPress={logout} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  authContainer: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  brand: { alignItems: 'center', gap: spacing.xs },
  brandName: { fontSize: 32, fontWeight: '800', color: colors.primary, letterSpacing: 1.5 },
  heading: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  sub: { fontSize: 13, color: colors.textMuted },
  list: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  topAction: { padding: spacing.lg, paddingBottom: 0 },
  card: { gap: spacing.xs },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
});
