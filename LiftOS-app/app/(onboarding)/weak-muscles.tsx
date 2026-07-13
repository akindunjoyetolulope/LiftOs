import { Alert } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { OptionCard } from '@/components/onboarding/OptionCard';
import { useOnboardingStore } from '@/store/onboarding';
import { useAuthStore } from '@/store/auth';
import { apiRequest } from '@/lib/api';

const OPTIONS = [
  { value: 'chest', label: 'Chest', icon: '🫁', description: 'Pec major and minor.' },
  { value: 'back', label: 'Back', icon: '🔙', description: 'Lats, traps, rhomboids.' },
  { value: 'shoulders', label: 'Shoulders', icon: '🔝', description: 'Anterior, lateral, and rear delts.' },
  { value: 'arms', label: 'Arms', icon: '💪', description: 'Biceps, triceps, and forearms.' },
  { value: 'core', label: 'Core', icon: '⚙️', description: 'Abs, obliques, and lower back.' },
  { value: 'legs', label: 'Legs', icon: '🦵', description: 'Quads, hamstrings, and calves.' },
  { value: 'glutes', label: 'Glutes', icon: '🍑', description: 'Gluteus maximus, medius, minimus.' },
];

export default function WeakMusclesScreen() {
  const {
    goal,
    experience,
    equipment,
    frequency,
    injuries,
    weakMuscles,
    toggleWeakMuscle,
  } = useOnboardingStore();
  const { accessToken, completeOnboarding } = useAuthStore();
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const saveOnboardingMutation = useMutation({
    mutationFn: (payload: {
      goal: 'strength' | 'hypertrophy' | 'cut';
      experience: 'beginner' | 'intermediate' | 'advanced';
      equipment: 'full-gym' | 'home-weights' | 'bodyweight' | 'minimal';
      frequency: '2-3' | '4' | '5' | '6+';
      injuries: string[];
      weakMuscles: string[];
    }) =>
      apiRequest('/onboarding', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(payload),
      }),
  });

  const generatePlanMutation = useMutation({
    mutationFn: () =>
      apiRequest('/onboarding/generate-plan', {
        method: 'POST',
        headers: authHeaders,
      }),
  });

  const handleToggleWeakMuscle = (value: string) => {
    if (!weakMuscles.includes(value) && weakMuscles.length >= 3) {
      Alert.alert('Limit reached', 'Select up to 3 muscles only.');
      return;
    }
    toggleWeakMuscle(value);
  };

  const handleFinish = async () => {
    if (!goal || !experience || !equipment || !frequency) {
      Alert.alert('Incomplete onboarding', 'Please complete previous onboarding steps.');
      return;
    }

    if (!accessToken) {
      completeOnboarding();
      router.replace('/(tabs)');
      return;
    }

    try {
      await saveOnboardingMutation.mutateAsync({
        goal,
        experience,
        equipment,
        frequency,
        injuries,
        weakMuscles: weakMuscles.slice(0, 3),
      });
      await generatePlanMutation.mutateAsync();
      completeOnboarding();
      router.replace('/(tabs)');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to save onboarding';
      Alert.alert('Onboarding Error', message);
    }
  };

  return (
    <OnboardingLayout
      step={6}
      totalSteps={6}
      title="Which muscles to prioritize?"
      subtitle="Select up to 3. These get extra volume in your plan."
      onNext={handleFinish}
      onBack={() => router.back()}
      nextLabel={
        saveOnboardingMutation.isPending || generatePlanMutation.isPending
          ? 'Saving...'
          : 'Build My Plan →'
      }
    >
      {OPTIONS.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          description={opt.description}
          isSelected={weakMuscles.includes(opt.value)}
          onPress={() => handleToggleWeakMuscle(opt.value)}
        />
      ))}
    </OnboardingLayout>
  );
}
