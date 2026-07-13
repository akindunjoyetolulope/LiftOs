import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import {
  useRoutineStore,
  type RoutineExercise,
  type RoutineSet,
} from "@/store/routine";
import ExercisePicker, {
  type ExercisePickerRef,
} from "@/components/workout/ExercisePicker";
import type { Exercise } from "@/lib/exercises";

type ApiRoutine = {
  id: string;
  name: string;
  createdAt: string;
  exercises: Array<{
    exercise: {
      id: string;
      name: string;
      primaryMuscle: string;
      category: "compound" | "isolation";
    };
    sets: Array<{ isWarmup: boolean }>;
  }>;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeDefaultSets(): RoutineSet[] {
  return [
    { isWarmup: true },
    { isWarmup: false },
    { isWarmup: false },
    { isWarmup: false },
  ];
}

// ─── ExerciseRow ──────────────────────────────────────────────────────────────

function ExerciseRow({
  item,
  onRemove,
  onChangeSets,
}: {
  item: RoutineExercise;
  onRemove: () => void;
  onChangeSets: (sets: RoutineSet[]) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const warmupCount = item.sets.filter((s) => s.isWarmup).length;
  const workingCount = item.sets.filter((s) => !s.isWarmup).length;

  const addSet = (isWarmup: boolean) => {
    onChangeSets([...item.sets, { isWarmup }]);
  };

  const removeLastSet = (isWarmup: boolean) => {
    const idx = [...item.sets]
      .reverse()
      .findIndex((s) => s.isWarmup === isWarmup);
    if (idx === -1) return;
    const realIdx = item.sets.length - 1 - idx;
    const next = item.sets.filter((_, i) => i !== realIdx);
    if (next.length === 0) return; // keep at least one set
    onChangeSets(next);
  };

  let workingNum = 0;
  const labels = item.sets.map((s) => {
    if (s.isWarmup) return "W";
    workingNum++;
    return String(workingNum);
  });

  return (
    <View style={styles.exRow}>
      <View style={styles.exHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.exName}>{item.exercise.name}</Text>
          <Text style={styles.exMeta}>
            {item.exercise.primaryMuscle} · {item.exercise.category}
          </Text>
        </View>
        <TouchableOpacity
          onPress={onRemove}
          hitSlop={8}
          style={styles.removeBtn}
        >
          <Text style={styles.removeBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Set chips */}
      <View style={styles.chipsRow}>
        {labels.map((label, i) => (
          <View
            key={i}
            style={[styles.chip, item.sets[i].isWarmup && styles.chipWarmup]}
          >
            <Text
              style={[
                styles.chipText,
                item.sets[i].isWarmup && styles.chipTextWarmup,
              ]}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Warmup</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => removeLastSet(true)}
              disabled={warmupCount === 0}
            >
              <Text
                style={[
                  styles.stepBtnText,
                  warmupCount === 0 && styles.stepBtnDisabled,
                ]}
              >
                −
              </Text>
            </TouchableOpacity>
            <Text style={styles.stepVal}>{warmupCount}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => addSet(true)}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.controlDivider} />

        <View style={styles.controlGroup}>
          <Text style={styles.controlLabel}>Working</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => removeLastSet(false)}
              disabled={workingCount === 0}
            >
              <Text
                style={[
                  styles.stepBtnText,
                  workingCount === 0 && styles.stepBtnDisabled,
                ]}
              >
                −
              </Text>
            </TouchableOpacity>
            <Text style={styles.stepVal}>{workingCount}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => addSet(false)}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function RoutineEditorScreen() {
  const queryClient = useQueryClient();
  const { routineId } = useLocalSearchParams<{ routineId?: string }>();
  const { accessToken } = useAuthStore();
  const { routines, saveRoutine, updateRoutine } = useRoutineStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const pickerRef = useRef<ExercisePickerRef>(null);
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const routinesQuery = useQuery({
    queryKey: ["workout-routines"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<ApiRoutine[]>("/routines", {
        headers: authHeaders,
      }),
  });

  const existingLocal = routineId
    ? routines.find((r) => r.id === routineId)
    : undefined;
  const existingApi = routineId
    ? routinesQuery.data?.find((r) => r.id === routineId)
    : undefined;

  const existingName = accessToken
    ? existingApi?.name ?? ""
    : existingLocal?.name ?? "";
  const existingExercises: RoutineExercise[] = accessToken
    ? (existingApi?.exercises ?? []).map((entry) => ({
        exercise: {
          id: entry.exercise.id,
          name: entry.exercise.name,
          primaryMuscle: entry.exercise.primaryMuscle,
          category: entry.exercise.category,
        },
        sets: entry.sets.map((set) => ({ isWarmup: set.isWarmup })),
      }))
    : (existingLocal?.exercises ?? []);

  const [name, setName] = useState(existingName);
  const [exercises, setExercises] = useState<RoutineExercise[]>(existingExercises);

  const saveRoutineMutation = useMutation({
    mutationFn: (payload: {
      routineId?: string;
      name: string;
      exercises: RoutineExercise[];
    }) =>
      apiRequest<ApiRoutine>(
        payload.routineId ? `/routines/${payload.routineId}` : "/routines",
        {
          method: payload.routineId ? "PATCH" : "POST",
          headers: authHeaders,
          body: JSON.stringify({
            name: payload.name,
            exercises: payload.exercises.map((ex) => ({
              exerciseId: ex.exercise.id,
              sets: ex.sets.map((set) => ({ isWarmup: set.isWarmup })),
            })),
          }),
        }
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["workout-routines"] });
    },
  });

  // Sync if navigated with different routineId
  useEffect(() => {
    if (accessToken) {
      if (existingApi) {
        setName(existingApi.name);
        setExercises(
          existingApi.exercises.map((entry) => ({
            exercise: {
              id: entry.exercise.id,
              name: entry.exercise.name,
              primaryMuscle: entry.exercise.primaryMuscle,
              category: entry.exercise.category,
            },
            sets: entry.sets.map((set) => ({ isWarmup: set.isWarmup })),
          }))
        );
      }
      return;
    }

    if (existingLocal) {
      setName(existingLocal.name);
      setExercises(existingLocal.exercises);
    }
  }, [accessToken, existingApi, existingLocal, routineId]);

  const handleAddExercise = useCallback((exercise: Exercise) => {
    setExercises((prev) => [...prev, { exercise, sets: makeDefaultSets() }]);
  }, []);

  const handleRemoveExercise = (index: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const handleChangeSets = (index: number, sets: RoutineSet[]) => {
    setExercises((prev) =>
      prev.map((ex, i) => (i === index ? { ...ex, sets } : ex)),
    );
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Name required", "Please give your routine a name.");
      return;
    }
    if (exercises.length === 0) {
      Alert.alert("No exercises", "Add at least one exercise to your routine.");
      return;
    }

    if (accessToken) {
      try {
        await saveRoutineMutation.mutateAsync({
          routineId: routineId || undefined,
          name: trimmed,
          exercises,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to save routine";
        Alert.alert("Save Failed", message);
        return;
      }
    } else if (existingLocal) {
      updateRoutine(existingLocal.id, { name: trimmed, exercises });
    } else {
      saveRoutine({ name: trimmed, exercises });
    }

    router.back();
  };

  const totalSets = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.backText}>Cancel</Text>
          </TouchableOpacity>

          <TextInput
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="Routine name"
            placeholderTextColor={colors.textTertiary}
            returnKeyType="done"
            maxLength={50}
          />

          <TouchableOpacity
            style={[
              styles.saveBtn,
              (!name.trim() || exercises.length === 0 || saveRoutineMutation.isPending) &&
                styles.saveBtnDisabled,
            ]}
            onPress={handleSave}
            activeOpacity={0.8}
          >
            <Text style={styles.saveBtnText}>
              {saveRoutineMutation.isPending ? "Saving..." : "Save"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stats strip */}
        {exercises.length > 0 && (
          <View style={styles.statsStrip}>
            <Text style={styles.statsText}>
              {exercises.length} exercise{exercises.length !== 1 ? "s" : ""} ·{" "}
              {totalSets} sets
            </Text>
          </View>
        )}

        {/* Exercise list */}
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {exercises.length === 0 && (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>No exercises yet</Text>
              <Text style={styles.emptySub}>
                Tap "+ Add Exercise" below to build your routine.
              </Text>
            </View>
          )}

          {exercises.map((ex, i) => (
            <ExerciseRow
              key={`${ex.exercise.id}-${i}`}
              item={ex}
              onRemove={() => handleRemoveExercise(i)}
              onChangeSets={(sets) => handleChangeSets(i, sets)}
            />
          ))}

          <TouchableOpacity
            style={styles.addExBtn}
            onPress={() => pickerRef.current?.open()}
            activeOpacity={0.75}
          >
            <Text style={styles.addExText}>+ Add Exercise</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>

      <ExercisePicker ref={pickerRef} onSelect={handleAddExercise} />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    container: { flex: 1 },

    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: 10,
    },
    backText: {
      fontSize: 15,
      color: c.textSecondary,
      fontWeight: "500",
      minWidth: 60,
    },
    nameInput: {
      flex: 1,
      fontSize: 16,
      fontWeight: "700",
      color: c.textPrimary,
      textAlign: "center",
      paddingVertical: 6,
    },
    saveBtn: {
      backgroundColor: c.accent,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
      minWidth: 60,
      alignItems: "center",
    },
    saveBtnDisabled: { opacity: 0.4 },
    saveBtnText: { fontSize: 14, fontWeight: "700", color: c.black },

    // Stats
    statsStrip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    statsText: { fontSize: 13, color: c.textSecondary },

    // Scroll
    scroll: { padding: 16, gap: 12, paddingBottom: 60 },

    // Empty
    empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
    emptyIcon: { fontSize: 44 },
    emptyTitle: { fontSize: 18, fontWeight: "700", color: c.textPrimary },
    emptySub: { fontSize: 14, color: c.textSecondary, textAlign: "center" },

    // Exercise row
    exRow: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    exHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.borderSubtle,
    },
    exName: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 2,
    },
    exMeta: { fontSize: 12, color: c.textSecondary },
    removeBtn: { padding: 4 },
    removeBtnText: { fontSize: 16, color: c.textTertiary },

    // Chips
    chipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.borderSubtle,
    },
    chip: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: c.surfaceElevated,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    chipWarmup: { borderColor: c.pr, backgroundColor: c.prMuted },
    chipText: { fontSize: 12, fontWeight: "700", color: c.textSecondary },
    chipTextWarmup: { color: c.pr },

    // Controls
    controls: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    controlGroup: { flex: 1, alignItems: "center", gap: 6 },
    controlLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: c.textTertiary,
      letterSpacing: 0.6,
    },
    controlDivider: { width: 1, height: 40, backgroundColor: c.border },
    stepper: { flexDirection: "row", alignItems: "center", gap: 16 },
    stepBtn: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: c.surfaceElevated,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    stepBtnText: { fontSize: 18, fontWeight: "600", color: c.textPrimary },
    stepBtnDisabled: { color: c.textTertiary },
    stepVal: {
      fontSize: 17,
      fontWeight: "700",
      color: c.textPrimary,
      minWidth: 20,
      textAlign: "center",
    },

    // Add exercise
    addExBtn: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      borderStyle: "dashed",
      paddingVertical: 18,
      alignItems: "center",
    },
    addExText: { fontSize: 15, fontWeight: "600", color: c.accent },
  });
