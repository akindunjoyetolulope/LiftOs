import type { EquipmentType, ExperienceLevel, TrainingFrequency, TrainingGoal } from '@prisma/client';

type DayTemplate = { title: string; muscleFocus: string[]; exercises: Array<{ exerciseId: string; targetSets: number; targetReps: string }> };

export function generatePlan(input: {
  goal: TrainingGoal;
  frequency: TrainingFrequency;
  equipment: EquipmentType;
  experience: ExperienceLevel;
  weakMuscles: string[];
}): DayTemplate[] {
  const split4: DayTemplate[] = [
    { title: 'Upper A', muscleFocus: ['Chest', 'Back', 'Shoulders'], exercises: [
      { exerciseId: 'barbell-bench-press', targetSets: 4, targetReps: '4-6' },
      { exerciseId: 'barbell-row', targetSets: 4, targetReps: '6-8' },
      { exerciseId: 'barbell-ohp', targetSets: 3, targetReps: '6-10' },
    ]},
    { title: 'Lower A', muscleFocus: ['Legs', 'Core'], exercises: [
      { exerciseId: 'barbell-squat', targetSets: 4, targetReps: '4-6' },
      { exerciseId: 'rdl', targetSets: 3, targetReps: '6-8' },
      { exerciseId: 'hanging-leg-raise', targetSets: 3, targetReps: '10-15' },
    ]},
    { title: 'Upper B', muscleFocus: ['Back', 'Chest', 'Arms'], exercises: [
      { exerciseId: 'pull-ups', targetSets: 4, targetReps: '6-10' },
      { exerciseId: 'incline-bench-press', targetSets: 3, targetReps: '6-10' },
      { exerciseId: 'tricep-pushdown', targetSets: 3, targetReps: '10-15' },
    ]},
    { title: 'Lower B', muscleFocus: ['Legs', 'Glutes'], exercises: [
      { exerciseId: 'leg-press', targetSets: 4, targetReps: '8-12' },
      { exerciseId: 'hip-thrust', targetSets: 3, targetReps: '8-12' },
      { exerciseId: 'standing-calf-raise', targetSets: 3, targetReps: '12-20' },
    ]},
  ];

  const frequencyMap: Record<TrainingFrequency, number> = {
    TWO_TO_THREE: 3,
    FOUR: 4,
    FIVE: 5,
    SIX_PLUS: 6,
  };

  const dayCount = frequencyMap[input.frequency];
  const base = [...split4, ...split4].slice(0, dayCount);

  if (input.goal === 'HYPERTROPHY') {
    base.forEach((d) => d.exercises.forEach((e) => {
      e.targetSets += 1;
      if (e.targetReps === '4-6') e.targetReps = '6-10';
    }));
  }

  if (input.goal === 'CUT') {
    base.forEach((d) => d.exercises.forEach((e) => {
      if (e.targetReps === '4-6') e.targetReps = '8-12';
    }));
  }

  if (input.equipment === 'BODYWEIGHT' || input.equipment === 'MINIMAL') {
    base.forEach((d) => {
      d.exercises = d.exercises.map((e) => e.exerciseId === 'barbell-squat'
        ? { ...e, exerciseId: 'lunges' }
        : e.exerciseId === 'barbell-bench-press'
          ? { ...e, exerciseId: 'chest-dips' }
          : e);
    });
  }

  if (input.experience === 'BEGINNER') {
    base.forEach((d) => d.exercises.forEach((e) => {
      e.targetSets = Math.max(2, e.targetSets - 1);
    }));
  }

  if (input.weakMuscles.length > 0) {
    const weak = input.weakMuscles.map((m) => m.toLowerCase());
    base.forEach((d) => {
      if (d.muscleFocus.some((m) => weak.includes(m.toLowerCase()))) {
        d.exercises.push({ exerciseId: 'lateral-raise', targetSets: 2, targetReps: '12-20' });
      }
    });
  }

  return base;
}
