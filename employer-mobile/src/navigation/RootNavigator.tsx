import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LoadingView } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import {
  ApplicantsScreen,
  DashboardScreen,
  EmployerJobsScreen,
  LoginScreen,
  PostJobScreen,
  ProfileScreen,
} from '../screens/EmployerScreens';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function EmployerTabs() {
  return (
    <Tab.Navigator screenOptions={{ tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.textMuted }}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Dashboard' }} />
      <Tab.Screen name="Jobs" component={EmployerJobsScreen} options={{ title: 'Jobs' }} />
      <Tab.Screen name="Applicants" component={ApplicantsScreen} options={{ title: 'Applicants' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingView message="Starting ESSPROUT Employer..." />;

  return (
    <Stack.Navigator screenOptions={{ headerTintColor: colors.primaryDark }}>
      {!user ? (
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      ) : (
        <>
          <Stack.Screen name="EmployerTabs" component={EmployerTabs} options={{ headerShown: false }} />
          <Stack.Screen name="PostJob" component={PostJobScreen} options={{ title: 'Post New Job' }} />
        </>
      )}
    </Stack.Navigator>
  );
}
