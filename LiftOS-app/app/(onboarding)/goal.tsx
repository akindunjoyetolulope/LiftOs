import { router } from 'expo-router';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { OptionCard } from '@/components/onboarding/OptionCard';
import { useOnboardingStore } from '@/store/onboarding';

const OPTIONS = [
  {
    value: 'strength' as const,
    label: 'Strength',
    icon: '🏋🏽',
    description: 'Build maximal force production. Focus on heavy compound lifts.',
  },
  {
    value: 'hypertrophy' as const,
    label: 'Hypertrophy',
    icon: '💪',
    description: 'Maximize muscle size. Volume-focused training.',
  },
  {
    value: 'cut' as const,
    label: 'Cut / Fat Loss',
    icon: '🔥',
    description: 'Maintain muscle while reducing body fat.',
  },
];

export default function GoalScreen() {
  const { goal, setGoal } = useOnboardingStore();

  return (
    <OnboardingLayout
      step={1}
      totalSteps={6}
      title="What's your primary goal?"
      subtitle="We'll build your training plan around this."
      onNext={() => router.push('/(onboarding)/experience')}
      isNextDisabled={!goal}
    >
      {OPTIONS.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          description={opt.description}
          isSelected={goal === opt.value}
          onPress={() => setGoal(opt.value)}
        />
      ))}
    </OnboardingLayout>
  );
}
