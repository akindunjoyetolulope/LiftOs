import { create } from 'zustand';

export type TrainingGoal = 'strength' | 'hypertrophy' | 'cut' | null;
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced' | null;
export type Equipment = 'full-gym' | 'home-weights' | 'bodyweight' | 'minimal' | null;
export type TrainingFrequency = '2-3' | '4' | '5' | '6+' | null;

interface OnboardingState {
  goal: TrainingGoal;
  experience: ExperienceLevel;
  equipment: Equipment;
  frequency: TrainingFrequency;
  injuries: string[];
  weakMuscles: string[];
  setGoal: (goal: TrainingGoal) => void;
  setExperience: (level: ExperienceLevel) => void;
  setEquipment: (equipment: Equipment) => void;
  setFrequency: (frequency: TrainingFrequency) => void;
  toggleInjury: (injury: string) => void;
  toggleWeakMuscle: (muscle: string) => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  goal: null,
  experience: null,
  equipment: null,
  frequency: null,
  injuries: [],
  weakMuscles: [],

  setGoal: (goal) => set({ goal }),
  setExperience: (experience) => set({ experience }),
  setEquipment: (equipment) => set({ equipment }),
  setFrequency: (frequency) => set({ frequency }),

  toggleInjury: (injury) =>
    set((state) => ({
      injuries: state.injuries.includes(injury)
        ? state.injuries.filter((i) => i !== injury)
        : [...state.injuries, injury],
    })),

  toggleWeakMuscle: (muscle) =>
    set((state) => ({
      weakMuscles: state.weakMuscles.includes(muscle)
        ? state.weakMuscles.filter((m) => m !== muscle)
        : [...state.weakMuscles, muscle],
    })),
}));
