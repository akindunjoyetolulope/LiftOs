import { router } from 'expo-router';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { OptionCard } from '@/components/onboarding/OptionCard';
import { useOnboardingStore } from '@/store/onboarding';

const OPTIONS = [
  {
    value: 'full-gym' as const,
    label: 'Full Gym',
    icon: '🏟️',
    description: 'Barbells, machines, cables, dumbbells — the full setup.',
  },
  {
    value: 'home-weights' as const,
    label: 'Home Gym with Weights',
    icon: '🏠',
    description: 'Dumbbells, barbell, or weight rack at home.',
  },
  {
    value: 'minimal' as const,
    label: 'Minimal Equipment',
    icon: '🎯',
    description: 'A few dumbbells or resistance bands.',
  },
  {
    value: 'bodyweight' as const,
    label: 'Bodyweight Only',
    icon: '🤸',
    description: 'No equipment — calisthenics and bodyweight movements.',
  },
];

export default function EquipmentScreen() {
  const { equipment, setEquipment } = useOnboardingStore();

  return (
    <OnboardingLayout
      step={3}
      totalSteps={6}
      title="What equipment do you have?"
      subtitle="We'll select exercises that match your setup."
      onNext={() => router.push('/(onboarding)/frequency')}
      onBack={() => router.back()}
      isNextDisabled={!equipment}
    >
      {OPTIONS.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          description={opt.description}
          isSelected={equipment === opt.value}
          onPress={() => setEquipment(opt.value)}
        />
      ))}
    </OnboardingLayout>
  );
}
