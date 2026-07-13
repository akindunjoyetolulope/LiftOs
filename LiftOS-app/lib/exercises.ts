export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: string;
  category: 'compound' | 'isolation';
}

export const EXERCISES: Exercise[] = [
  // Chest
  { id: 'barbell-bench-press', name: 'Barbell Bench Press', primaryMuscle: 'Chest', category: 'compound' },
  { id: 'incline-bench-press', name: 'Incline Bench Press', primaryMuscle: 'Chest', category: 'compound' },
  { id: 'db-bench-press', name: 'Dumbbell Bench Press', primaryMuscle: 'Chest', category: 'compound' },
  { id: 'chest-dips', name: 'Chest Dips', primaryMuscle: 'Chest', category: 'compound' },
  { id: 'cable-fly', name: 'Cable Fly', primaryMuscle: 'Chest', category: 'isolation' },
  { id: 'db-fly', name: 'Dumbbell Fly', primaryMuscle: 'Chest', category: 'isolation' },
  // Back
  { id: 'deadlift', name: 'Deadlift', primaryMuscle: 'Back', category: 'compound' },
  { id: 'barbell-row', name: 'Barbell Row', primaryMuscle: 'Back', category: 'compound' },
  { id: 'pull-ups', name: 'Pull-Ups', primaryMuscle: 'Back', category: 'compound' },
  { id: 'lat-pulldown', name: 'Lat Pulldown', primaryMuscle: 'Back', category: 'compound' },
  { id: 'seated-cable-row', name: 'Seated Cable Row', primaryMuscle: 'Back', category: 'compound' },
  { id: 'db-row', name: 'Dumbbell Row', primaryMuscle: 'Back', category: 'compound' },
  { id: 'face-pull', name: 'Face Pull', primaryMuscle: 'Back', category: 'isolation' },
  { id: 'straight-arm-pulldown', name: 'Straight Arm Pulldown', primaryMuscle: 'Back', category: 'isolation' },
  // Shoulders
  { id: 'barbell-ohp', name: 'Overhead Press', primaryMuscle: 'Shoulders', category: 'compound' },
  { id: 'db-ohp', name: 'Dumbbell OHP', primaryMuscle: 'Shoulders', category: 'compound' },
  { id: 'lateral-raise', name: 'Lateral Raise', primaryMuscle: 'Shoulders', category: 'isolation' },
  { id: 'rear-delt-fly', name: 'Rear Delt Fly', primaryMuscle: 'Shoulders', category: 'isolation' },
  { id: 'cable-lateral-raise', name: 'Cable Lateral Raise', primaryMuscle: 'Shoulders', category: 'isolation' },
  // Arms
  { id: 'barbell-curl', name: 'Barbell Curl', primaryMuscle: 'Arms', category: 'isolation' },
  { id: 'db-curl', name: 'Dumbbell Curl', primaryMuscle: 'Arms', category: 'isolation' },
  { id: 'hammer-curl', name: 'Hammer Curl', primaryMuscle: 'Arms', category: 'isolation' },
  { id: 'preacher-curl', name: 'Preacher Curl', primaryMuscle: 'Arms', category: 'isolation' },
  { id: 'tricep-pushdown', name: 'Tricep Pushdown', primaryMuscle: 'Arms', category: 'isolation' },
  { id: 'skull-crushers', name: 'Skull Crushers', primaryMuscle: 'Arms', category: 'isolation' },
  { id: 'close-grip-bench', name: 'Close Grip Bench Press', primaryMuscle: 'Arms', category: 'compound' },
  { id: 'overhead-tricep-ext', name: 'Overhead Tricep Extension', primaryMuscle: 'Arms', category: 'isolation' },
  // Legs
  { id: 'barbell-squat', name: 'Barbell Squat', primaryMuscle: 'Legs', category: 'compound' },
  { id: 'rdl', name: 'Romanian Deadlift', primaryMuscle: 'Legs', category: 'compound' },
  { id: 'leg-press', name: 'Leg Press', primaryMuscle: 'Legs', category: 'compound' },
  { id: 'lying-leg-curl', name: 'Lying Leg Curl', primaryMuscle: 'Legs', category: 'isolation' },
  { id: 'leg-extension', name: 'Leg Extension', primaryMuscle: 'Legs', category: 'isolation' },
  { id: 'standing-calf-raise', name: 'Standing Calf Raise', primaryMuscle: 'Legs', category: 'isolation' },
  { id: 'lunges', name: 'Barbell Lunges', primaryMuscle: 'Legs', category: 'compound' },
  { id: 'hip-thrust', name: 'Hip Thrust', primaryMuscle: 'Legs', category: 'compound' },
  { id: 'hack-squat', name: 'Hack Squat', primaryMuscle: 'Legs', category: 'compound' },
  // Core
  { id: 'plank', name: 'Plank', primaryMuscle: 'Core', category: 'isolation' },
  { id: 'ab-wheel', name: 'Ab Wheel Rollout', primaryMuscle: 'Core', category: 'isolation' },
  { id: 'cable-crunch', name: 'Cable Crunch', primaryMuscle: 'Core', category: 'isolation' },
  { id: 'hanging-leg-raise', name: 'Hanging Leg Raise', primaryMuscle: 'Core', category: 'isolation' },
];
