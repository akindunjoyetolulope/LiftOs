import { router } from 'expo-router';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { OptionCard } from '@/components/onboarding/OptionCard';
import { useOnboardingStore } from '@/store/onboarding';

const OPTIONS = [
  {
    value: '2-3' as const,
    label: '2–3 days/week',
    icon: '📅',
    description: 'Full-body sessions. Great for busy schedules.',
  },
  {
    value: '4' as const,
    label: '4 days/week',
    icon: '📆',
    description: 'Upper/lower split. Solid balance of volume and recovery.',
  },
  {
    value: '5' as const,
    label: '5 days/week',
    icon: '🗓️',
    description: 'Push/pull/legs or body-part splits.',
  },
  {
    value: '6+' as const,
    label: '6+ days/week',
    icon: '⚡',
    description: 'High frequency training. Advanced programming.',
  },
];

export default function FrequencyScreen() {
  const { frequency, setFrequency } = useOnboardingStore();

  return (
    <OnboardingLayout
      step={4}
      totalSteps={6}
      title="How many days per week?"
      subtitle="Be honest — consistency beats intensity."
      onNext={() => router.push('/(onboarding)/injuries')}
      onBack={() => router.back()}
      isNextDisabled={!frequency}
    >
      {OPTIONS.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          description={opt.description}
          isSelected={frequency === opt.value}
          onPress={() => setFrequency(opt.value)}
        />
      ))}
    </OnboardingLayout>
  );
}
