import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Exercise } from '@/lib/exercises';
import type { Routine } from './routine';

let _id = 0;
const uid = () => `${Date.now()}-${++_id}`;

export interface SetEntry {
  id: string;
  weight: string;
  reps: string;
  rpe: string;
  completed: boolean;
  isWarmup: boolean;
}

export interface SessionExercise {
  uid: string;
  exercise: Exercise;
  sets: SetEntry[];
}

export interface WorkoutSession {
  id: string;
  backendId?: string;
  name: string;
  startTime: number;
  exercises: SessionExercise[];
}

export interface CompletedSession extends WorkoutSession {
  endTime: number;
  totalVolume: number;
  totalSets: number;
}

const defaultSet = (isWarmup = false): SetEntry => ({
  id: uid(),
  weight: '',
  reps: '',
  rpe: '',
  completed: false,
  isWarmup,
});

interface RestTimer {
  active: boolean;
  total: number;
  remaining: number;
}

interface WorkoutStore {
  session: WorkoutSession | null;
  restTimer: RestTimer;
  history: CompletedSession[];

  startSession: (name: string, backendId?: string) => void;
  startSessionFromRoutine: (routine: Routine, backendId?: string) => void;
  finishSession: () => void;
  discardSession: () => void;

  addExercise: (exercise: Exercise) => void;
  removeExercise: (exerciseUid: string) => void;

  addSet: (exerciseUid: string) => void;
  removeSet: (exerciseUid: string, setIndex: number) => void;
  updateSet: (exerciseUid: string, setIndex: number, patch: Partial<SetEntry>) => void;
  toggleSetComplete: (exerciseUid: string, setIndex: number) => void;

  startRest: (seconds: number) => void;
  tickRest: () => void;
  stopRest: () => void;
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      session: null,
      restTimer: { active: false, total: 0, remaining: 0 },
      history: [],

      startSession: (name, backendId) =>
        set({
          session: { id: uid(), backendId, name, startTime: Date.now(), exercises: [] },
          restTimer: { active: false, total: 0, remaining: 0 },
        }),

      startSessionFromRoutine: (routine, backendId) =>
        set({
          session: {
            id: uid(),
            backendId,
            name: routine.name,
            startTime: Date.now(),
            exercises: routine.exercises.map((re) => ({
              uid: uid(),
              exercise: re.exercise,
              sets: re.sets.map((rs) => defaultSet(rs.isWarmup)),
            })),
          },
          restTimer: { active: false, total: 0, remaining: 0 },
        }),

      finishSession: () => {
        const { session, history } = get();
        if (!session) return;
        const completedSets = session.exercises.flatMap((e) =>
          e.sets.filter((s) => s.completed)
        );
        const totalVolume = completedSets.reduce(
          (sum, s) => sum + (parseFloat(s.weight) || 0) * (parseFloat(s.reps) || 0),
          0
        );
        const done: CompletedSession = {
          ...session,
          endTime: Date.now(),
          totalVolume: Math.round(totalVolume),
          totalSets: completedSets.length,
        };
        set({
          session: null,
          history: [done, ...history],
          restTimer: { active: false, total: 0, remaining: 0 },
        });
      },

      discardSession: () =>
        set({ session: null, restTimer: { active: false, total: 0, remaining: 0 } }),

      addExercise: (exercise) =>
        set((state) => {
          if (!state.session) return {};
          const entry: SessionExercise = {
            uid: uid(),
            exercise,
            sets: [defaultSet(true), defaultSet()],
          };
          return {
            session: { ...state.session, exercises: [...state.session.exercises, entry] },
          };
        }),

      removeExercise: (exerciseUid) =>
        set((state) => {
          if (!state.session) return {};
          return {
            session: {
              ...state.session,
              exercises: state.session.exercises.filter((e) => e.uid !== exerciseUid),
            },
          };
        }),

      addSet: (exerciseUid) =>
        set((state) => {
          if (!state.session) return {};
          return {
            session: {
              ...state.session,
              exercises: state.session.exercises.map((e) =>
                e.uid === exerciseUid ? { ...e, sets: [...e.sets, defaultSet()] } : e
              ),
            },
          };
        }),

      removeSet: (exerciseUid, setIndex) =>
        set((state) => {
          if (!state.session) return {};
          return {
            session: {
              ...state.session,
              exercises: state.session.exercises.map((e) =>
                e.uid === exerciseUid
                  ? { ...e, sets: e.sets.filter((_, i) => i !== setIndex) }
                  : e
              ),
            },
          };
        }),

      updateSet: (exerciseUid, setIndex, patch) =>
        set((state) => {
          if (!state.session) return {};
          return {
            session: {
              ...state.session,
              exercises: state.session.exercises.map((e) =>
                e.uid === exerciseUid
                  ? { ...e, sets: e.sets.map((s, i) => (i === setIndex ? { ...s, ...patch } : s)) }
                  : e
              ),
            },
          };
        }),

      toggleSetComplete: (exerciseUid, setIndex) => {
        const { session } = get();
        if (!session) return;
        const ex = session.exercises.find((e) => e.uid === exerciseUid);
        if (!ex) return;
        const s = ex.sets[setIndex];
        const nowComplete = !s.completed;

        set((state) => ({
          session: state.session
            ? {
                ...state.session,
                exercises: state.session.exercises.map((e) =>
                  e.uid === exerciseUid
                    ? {
                        ...e,
                        sets: e.sets.map((entry, i) =>
                          i === setIndex ? { ...entry, completed: nowComplete } : entry
                        ),
                      }
                    : e
                ),
              }
            : null,
        }));

        if (nowComplete && !s.isWarmup) {
          get().startRest(90);
        }
      },

      startRest: (seconds) =>
        set({ restTimer: { active: true, total: seconds, remaining: seconds } }),

      tickRest: () =>
        set((state) => {
          const remaining = state.restTimer.remaining - 1;
          if (remaining <= 0)
            return { restTimer: { ...state.restTimer, active: false, remaining: 0 } };
          return { restTimer: { ...state.restTimer, remaining } };
        }),

      stopRest: () => set({ restTimer: { active: false, total: 0, remaining: 0 } }),
    }),
    {
      name: '@liftos/workout',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist history — never persist an active session across restarts
      partialize: (state) => ({ history: state.history }),
    }
  )
);

/**
 * Returns all sets (in original order) from the most recent completed session
 * for a given exercise id. Preserves index alignment with the current session.
 */
export function getPrevSets(
  history: CompletedSession[],
  exerciseId: string
): SetEntry[] {
  for (const session of history) {
    const match = session.exercises.find((e) => e.exercise.id === exerciseId);
    if (match) return match.sets; // All sets — keeps positional index intact
  }
  return [];
}
