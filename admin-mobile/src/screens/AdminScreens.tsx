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
      Alert.alert('Validation', 'Please enter your admin email and password.');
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
            <Text style={styles.sub}>Super Admin Portal</Text>
          </View>
          <Card>
            <Text style={styles.heading}>Admin Sign In</Text>
            <Input label="Admin Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="admin@essprout.com" />
            <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Enter password" />
            <Button title="Sign In" onPress={handleLogin} loading={loading} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function DashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<{ companies: number; jobs: number; users: number }>({
    companies: 0,
    jobs: 0,
    users: 0,
  });

  const load = async () => {
    try {
      const [compRes, jobsRes, usersRes] = await Promise.all([
        apiClient.get('/companies').catch(() => ({ data: { data: [] } })),
        apiClient.get('/jobs').catch(() => ({ data: { data: [] } })),
        apiClient.get('/admin/users').catch(() => ({ data: { data: [] } })),
      ]);
      setStats({
        companies: (compRes.data?.data ?? compRes.data ?? []).length,
        jobs: (jobsRes.data?.data ?? jobsRes.data ?? []).length,
        users: (usersRes.data?.data ?? usersRes.data ?? []).length,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingView message="Loading admin overview..." />;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <Text style={styles.heading}>Platform Overview</Text>
        <View style={styles.row}>
          <StatCard label="Companies" value={stats.companies} />
          <StatCard label="Jobs" value={stats.jobs} />
        </View>
        <View style={styles.row}>
          <StatCard label="Users" value={stats.users} />
        </View>
      </ScrollView>
    </Screen>
  );
}

export function EmployersScreen() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/companies')
      .then((res) => setItems(res.data?.data ?? res.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingView message="Loading employers..." />;

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState title="No employers" description="Registered companies will appear here." />}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Text style={styles.title}>{item.name ?? item.companyName}</Text>
            <Text style={styles.sub}>{item.email ?? item.city ?? ''}</Text>
            <Badge
              label={item.verificationStatus ?? item.status ?? 'pending'}
              tone={item.verificationStatus === 'approved' ? 'success' : 'warning'}
            />
          </Card>
        )}
      />
    </Screen>
  );
}

export function AdminJobsScreen() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/jobs')
      .then((res) => setItems(res.data?.data ?? res.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingView message="Loading jobs..." />;

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState title="No jobs" description="All platform jobs will appear here." />}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.sub}>{item.company?.name ?? item.location ?? ''}</Text>
            <Badge label={item.status ?? 'draft'} tone={item.status === 'published' ? 'success' : 'info'} />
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
          <Text style={styles.title}>{user?.fullName ?? 'Super Admin'}</Text>
          <Text style={styles.sub}>{user?.email}</Text>
          <Badge label={user?.role ?? 'super_admin'} tone="success" />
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
  card: { gap: spacing.xs },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
});
