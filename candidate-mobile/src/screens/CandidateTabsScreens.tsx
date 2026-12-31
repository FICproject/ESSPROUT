import React, { useEffect, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, EmptyState, LoadingView, Screen } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/api';
import { colors, spacing } from '../theme';

export function ApplicationsScreen() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    apiClient
      .get('/applications/my')
      .then((res) => setItems(res.data?.data ?? res.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingView message="Loading applications..." />;

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState title="No applications yet" description="Jobs you apply to will appear here." />
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Text style={styles.title}>{item.job?.title ?? item.jobTitle ?? 'Job Application'}</Text>
            <Text style={styles.meta}>{item.company?.name ?? item.companyName ?? ''}</Text>
            <Badge label={item.status ?? 'applied'} tone="info" />
          </Card>
        )}
      />
    </Screen>
  );
}

export function SubscriptionsScreen() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/payments/plans')
      .then((res) => setPlans(res.data?.data ?? res.data ?? []))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingView message="Loading plans..." />;

  return (
    <Screen>
      <FlatList
        data={plans}
        keyExtractor={(item, idx) => item._id ?? item.id ?? String(idx)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState title="No plans available" description="Subscription plans will appear here." />
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Text style={styles.title}>{item.name ?? item.title}</Text>
            <Text style={styles.price}>₹{item.priceINR ?? item.price ?? 0}</Text>
            <Text style={styles.meta}>{item.description ?? ''}</Text>
            <Button
              title="Select Plan"
              onPress={() => Alert.alert('Plan Selected', `Selected ${item.name ?? item.title}`)}
            />
          </Card>
        )}
      />
    </Screen>
  );
}

export function ProfileScreen({ navigation }: { navigation: any }) {
  const { user, logout } = useAuth();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <Card style={styles.card}>
          <Text style={styles.title}>{user?.fullName ?? 'Candidate'}</Text>
          <Text style={styles.meta}>{user?.email}</Text>
          {user?.phone ? <Text style={styles.meta}>{user.phone}</Text> : null}
          <Badge label={user?.role ?? 'candidate'} tone="success" />
        </Card>
        <View style={styles.actions}>
          <Button
            title="Subscription Plans"
            variant="secondary"
            onPress={() => navigation.navigate('Subscriptions')}
          />
          <Button title="Sign Out" variant="danger" onPress={logout} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.xs },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  price: { fontSize: 22, fontWeight: '800', color: colors.primary },
  meta: { fontSize: 13, color: colors.textMuted },
  actions: { gap: spacing.md },
});
