import { router } from 'expo-router';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { OptionCard } from '@/components/onboarding/OptionCard';
import { useOnboardingStore } from '@/store/onboarding';

const OPTIONS = [
  { value: 'none', label: 'None', icon: '✅', description: 'No current injuries or limitations.' },
  { value: 'lower-back', label: 'Lower Back', icon: '🔴', description: 'Avoid high-load spinal compression movements.' },
  { value: 'knees', label: 'Knees', icon: '🦵', description: 'Modify squats, lunges, and leg press.' },
  { value: 'shoulders', label: 'Shoulders', icon: '💪', description: 'Limit overhead pressing range.' },
  { value: 'elbows', label: 'Elbows / Wrists', icon: '🤚', description: 'Avoid heavy elbow flexion/extension.' },
  { value: 'hips', label: 'Hips', icon: '🦴', description: 'Modify hip hinge and squat patterns.' },
];

export default function InjuriesScreen() {
  const { injuries, toggleInjury } = useOnboardingStore();

  const handleToggle = (value: string) => {
    if (value === 'none') {
      if (!injuries.includes('none')) {
        useOnboardingStore.setState({ injuries: ['none'] });
      } else {
        useOnboardingStore.setState({ injuries: [] });
      }
    } else {
      if (injuries.includes('none')) {
        useOnboardingStore.setState({ injuries: [value] });
      } else {
        toggleInjury(value);
      }
    }
  };

  return (
    <OnboardingLayout
      step={5}
      totalSteps={6}
      title="Any injuries or limitations?"
      subtitle="Select all that apply. We'll modify your program accordingly."
      onNext={() => router.push('/(onboarding)/weak-muscles')}
      onBack={() => router.back()}
    >
      {OPTIONS.map((opt) => (
        <OptionCard
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          description={opt.description}
          isSelected={injuries.includes(opt.value)}
          onPress={() => handleToggle(opt.value)}
        />
      ))}
    </OnboardingLayout>
  );
}
