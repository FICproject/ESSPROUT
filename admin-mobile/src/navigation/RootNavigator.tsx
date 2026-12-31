import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LoadingView } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import {
  AdminJobsScreen,
  DashboardScreen,
  EmployersScreen,
  LoginScreen,
  ProfileScreen,
} from '../screens/AdminScreens';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function AdminTabs() {
  return (
    <Tab.Navigator screenOptions={{ tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.textMuted }}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Overview' }} />
      <Tab.Screen name="Employers" component={EmployersScreen} options={{ title: 'Employers' }} />
      <Tab.Screen name="Jobs" component={AdminJobsScreen} options={{ title: 'Jobs' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingView message="Starting ESSPROUT Admin..." />;

  return (
    <Stack.Navigator screenOptions={{ headerTintColor: colors.primaryDark }}>
      {!user ? (
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      ) : (
        <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
      )}
    </Stack.Navigator>
  );
}
