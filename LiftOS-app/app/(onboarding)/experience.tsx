import { router } from 'expo-router';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { OptionCard } from '@/components/onboarding/OptionCard';
import { useOnboardingStore } from '@/store/onboarding';

const OPTIONS = [
  {
    value: 'beginner' as const,
    label: 'Beginner',
    icon: '🌱',
    description: 'Less than 1 year of consistent training.',
  },
  {
    value: 'intermediate' as const,
    label: 'Intermediate',
    icon: '⚡',
    description: '1–3 years. Comfortable with major lifts.',
  },
  {
    value: 'advanced' as const,
    label: 'Advanced',
    icon: '🏆',
    description: '3+ years. Optimizing for peak performance.',
  },
];

export default function ExperienceScreen() {
  const { experience, setExperience } = useOnboardingStore();

  return (
    <OnboardingLayout
      step={2}
      totalSteps={6}
      title="Training experience?"
      subtitle="This helps us calibrate your program intensity."
      onNext={() => router.push('/(onboarding)/equipment')}
      onBack={() => router.back()}
      isNextDisabled={!experience}
    >
      {OPTIONS.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          description={opt.description}
          isSelected={experience === opt.value}
          onPress={() => setExperience(opt.value)}
        />
      ))}
    </OnboardingLayout>
  );
}
