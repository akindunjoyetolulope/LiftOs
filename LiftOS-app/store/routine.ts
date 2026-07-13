import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Exercise } from '@/lib/exercises';

let _id = 0;
const uid = () => `r-${Date.now()}-${++_id}`;

export interface RoutineSet {
  isWarmup: boolean;
}

export interface RoutineExercise {
  exercise: Exercise;
  sets: RoutineSet[];
}

export interface Routine {
  id: string;
  name: string;
  exercises: RoutineExercise[];
  createdAt: number;
}

interface RoutineStore {
  routines: Routine[];
  saveRoutine: (draft: { name: string; exercises: RoutineExercise[] }) => void;
  updateRoutine: (id: string, patch: { name?: string; exercises?: RoutineExercise[] }) => void;
  deleteRoutine: (id: string) => void;
}

export const useRoutineStore = create<RoutineStore>()(
  persist(
    (set) => ({
      routines: [],

      saveRoutine: (draft) =>
        set((state) => ({
          routines: [
            { id: uid(), createdAt: Date.now(), ...draft },
            ...state.routines,
          ],
        })),

      updateRoutine: (id, patch) =>
        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === id ? { ...r, ...patch } : r,
          ),
        })),

      deleteRoutine: (id) =>
        set((state) => ({
          routines: state.routines.filter((r) => r.id !== id),
        })),
    }),
    {
      name: '@liftos/routines',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
