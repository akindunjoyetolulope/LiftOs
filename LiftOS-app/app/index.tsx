import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/auth';

export default function Index() {
  const { hasHydrated, isAuthenticated, user } = useAuthStore();

  if (!hasHydrated) {
    return null;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!user?.hasCompletedOnboarding) {
    return <Redirect href="/(onboarding)/goal" />;
  }

  return <Redirect href="/(tabs)" />;
}
