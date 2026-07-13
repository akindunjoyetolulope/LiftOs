import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, Stack } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";
import { apiRequest } from "@/lib/api";
import {
  useWorkoutStore,
  getPrevSets,
  type SessionExercise,
  type SetEntry,
} from "@/store/workout";
import { useAuthStore } from "@/store/auth";
import ExercisePicker, {
  type ExercisePickerRef,
} from "@/components/workout/ExercisePicker";
import type { Exercise } from "@/lib/exercises";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function useElapsedTime(startTime: number | null): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startTime) {
      setElapsed(0);
      return;
    }
    setElapsed(Math.floor((Date.now() - startTime) / 1000));
    const id = setInterval(
      () => setElapsed(Math.floor((Date.now() - startTime) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, [startTime]);
  return elapsed;
}

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

type ApiSet = {
  weight?: number | null;
  reps?: number | null;
  rpe?: number | null;
  completed: boolean;
  isWarmup: boolean;
};

type ApiSessionExercise = {
  exerciseId: string;
  sets: ApiSet[];
};

function mapSessionToApiPayload(session: {
  name: string;
  exercises: SessionExercise[];
}): { name: string; exercises: ApiSessionExercise[] } {
  return {
    name: session.name,
    exercises: session.exercises.map((exercise) => ({
      exerciseId: exercise.exercise.id,
      sets: exercise.sets.map((set) => ({
        weight: set.weight === "" ? null : Number.parseFloat(set.weight),
        reps: set.reps === "" ? null : Number.parseInt(set.reps, 10),
        rpe: set.rpe === "" ? null : Number.parseFloat(set.rpe),
        completed: set.completed,
        isWarmup: set.isWarmup,
      })),
    })),
  };
}

// ─── SetRow ───────────────────────────────────────────────────────────────────

function SetRow({
  set,
  setIndex,
  setLabel,
  exerciseUid,
  prevWeight,
  prevReps,
}: {
  set: SetEntry;
  setIndex: number;
  setLabel: string;
  exerciseUid: string;
  prevWeight: string;
  prevReps: string;
}) {
  const { updateSet, toggleSetComplete, removeSet } = useWorkoutStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const swipeRef = useRef<SwipeableMethods>(null);

  const prevLabel = prevWeight && prevReps ? `${prevWeight}×${prevReps}` : "—";
  const canComplete = set.weight !== "" && set.reps !== "";

  const renderRightActions = () => (
    <TouchableOpacity
      style={styles.deleteAction}
      onPress={() => {
        swipeRef.current?.close();
        removeSet(exerciseUid, setIndex);
      }}
      activeOpacity={0.8}
    >
      <Text style={styles.deleteActionText}>Delete</Text>
    </TouchableOpacity>
  );

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
      friction={2}
    >
      <View style={[styles.setRow, set.completed && styles.setRowDone]}>
        <Text style={[styles.setLabel, set.isWarmup && styles.setLabelWarmup]}>
          {setLabel}
        </Text>

        <Text style={styles.prevCell}>{prevLabel}</Text>

        <TextInput
          style={[styles.cellInput, set.completed && styles.cellInputDone]}
          value={set.weight}
          onChangeText={(v) => updateSet(exerciseUid, setIndex, { weight: v })}
          keyboardType="decimal-pad"
          placeholder={prevWeight || "—"}
          placeholderTextColor={colors.textTertiary}
          selectTextOnFocus
          editable={!set.completed}
          returnKeyType="next"
        />

        <TextInput
          style={[styles.cellInput, set.completed && styles.cellInputDone]}
          value={set.reps}
          onChangeText={(v) => updateSet(exerciseUid, setIndex, { reps: v })}
          keyboardType="number-pad"
          placeholder={prevReps || "—"}
          placeholderTextColor={colors.textTertiary}
          selectTextOnFocus
          editable={!set.completed}
          returnKeyType="done"
        />

        <TouchableOpacity
          style={[
            styles.checkBtn,
            set.completed && styles.checkBtnDone,
            !canComplete && !set.completed && styles.checkBtnDisabled,
          ]}
          onPress={() => {
            if (!canComplete && !set.completed) return;
            toggleSetComplete(exerciseUid, setIndex);
          }}
          activeOpacity={0.7}
        >
          {set.completed && <Text style={styles.checkMark}>✓</Text>}
        </TouchableOpacity>
      </View>
    </ReanimatedSwipeable>
  );
}

// ─── ExerciseCard ─────────────────────────────────────────────────────────────

function ExerciseCard({
  sessionExercise,
  prevSets,
}: {
  sessionExercise: SessionExercise;
  prevSets: SetEntry[];
}) {
  const { addSet, removeExercise } = useWorkoutStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const handleRemove = () => {
    Alert.alert(
      "Remove Exercise?",
      `Remove ${sessionExercise.exercise.name} from this workout?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => removeExercise(sessionExercise.uid),
        },
      ],
    );
  };

  let workingNum = 0;

  return (
    <View style={styles.exerciseCard}>
      {/* Exercise header */}
      <View style={styles.exerciseHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.exerciseName}>
            {sessionExercise.exercise.name}
          </Text>
          <Text style={styles.exerciseMuscle}>
            {sessionExercise.exercise.primaryMuscle} ·{" "}
            {sessionExercise.exercise.category}
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleRemove}
          style={styles.removeBtn}
          hitSlop={8}
        >
          <Text style={styles.removeBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Table header */}
      <View style={styles.setHeaderRow}>
        <Text style={[styles.setHeaderCell, styles.colSet]}>SET</Text>
        <Text style={[styles.setHeaderCell, styles.colPrev]}>PREV</Text>
        <Text style={[styles.setHeaderCell, styles.colKg]}>KG</Text>
        <Text style={[styles.setHeaderCell, styles.colReps]}>REPS</Text>
        <View style={styles.colCheck} />
      </View>

      {/* Sets */}
      {sessionExercise.sets.map((s, i) => {
        let label: string;
        if (s.isWarmup) {
          label = "W";
        } else {
          workingNum++;
          label = String(workingNum);
        }
        const prevSet = prevSets[i];
        return (
          <SetRow
            key={s.id}
            set={s}
            setIndex={i}
            setLabel={label}
            exerciseUid={sessionExercise.uid}
            prevWeight={prevSet?.weight ?? ""}
            prevReps={prevSet?.reps ?? ""}
          />
        );
      })}

      {/* Add Set */}
      <TouchableOpacity
        style={styles.addSetBtn}
        onPress={() => addSet(sessionExercise.uid)}
        activeOpacity={0.7}
      >
        <Text style={styles.addSetText}>+ Add Set</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── RestBanner ───────────────────────────────────────────────────────────────

function RestBanner() {
  const { restTimer, stopRest, startRest } = useWorkoutStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (!restTimer.active) return null;

  const progress = restTimer.remaining / restTimer.total;
  const m = Math.floor(restTimer.remaining / 60);
  const s = restTimer.remaining % 60;
  const timeStr = `${m}:${String(s).padStart(2, "0")}`;

  return (
    <View style={styles.restBanner}>
      <View
        style={[
          styles.restProgress,
          { width: `${progress * 100}%` as `${number}%` },
        ]}
      />
      <View style={styles.restContent}>
        <Text style={styles.restLabel}>Rest</Text>
        <Text style={styles.restTime}>{timeStr}</Text>
        <View style={styles.restActions}>
          <TouchableOpacity
            onPress={() => startRest(restTimer.remaining + 30)}
            style={styles.restAction}
          >
            <Text style={styles.restActionText}>+30s</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={stopRest} style={styles.restSkip}>
            <Text style={styles.restSkipText}>Skip</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function WorkoutSessionScreen() {
  const queryClient = useQueryClient();
  const { accessToken } = useAuthStore();
  const {
    session,
    restTimer,
    history,
    finishSession,
    discardSession,
    addExercise,
    tickRest,
  } = useWorkoutStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const pickerRef = useRef<ExercisePickerRef>(null);
  const elapsed = useElapsedTime(session?.startTime ?? null);
  const lastSyncedPayloadRef = useRef<string>("");
  const syncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const syncSessionMutation = useMutation({
    mutationFn: (payload: { sessionId: string; body: ReturnType<typeof mapSessionToApiPayload> }) =>
      apiRequest(`/workout-sessions/${payload.sessionId}`, {
        method: "PATCH",
        headers: {
          ...authHeaders,
          "Idempotency-Key": `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify(payload.body),
      }),
  });

  const finishSessionMutation = useMutation({
    mutationFn: (sessionId: string) =>
      apiRequest(`/workout-sessions/${sessionId}/finish`, {
        method: "POST",
        headers: {
          ...authHeaders,
          "Idempotency-Key": `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({}),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workout-history"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
      ]);
    },
  });

  const discardSessionMutation = useMutation({
    mutationFn: (sessionId: string) =>
      apiRequest(`/workout-sessions/${sessionId}/discard`, {
        method: "POST",
        headers: {
          ...authHeaders,
          "Idempotency-Key": `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({}),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["workout-history"] });
    },
  });

  // Rest timer countdown
  useEffect(() => {
    if (!restTimer.active) return;
    const id = setInterval(tickRest, 1000);
    return () => clearInterval(id);
  }, [restTimer.active, tickRest]);

  // Debounced server sync for active workout edits.
  useEffect(() => {
    if (!session?.backendId || !accessToken) return;

    const payload = mapSessionToApiPayload(session);
    const payloadKey = JSON.stringify(payload);
    if (payloadKey === lastSyncedPayloadRef.current) return;

    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }

    syncTimeoutRef.current = setTimeout(() => {
      syncSessionMutation
        .mutateAsync({
          sessionId: session.backendId!,
          body: payload,
        })
        .then(() => {
          lastSyncedPayloadRef.current = payloadKey;
        })
        .catch(() => {});
    }, 700);

    return () => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [accessToken, session, syncSessionMutation]);

  const handleAddExercise = useCallback(
    (exercise: Exercise) => addExercise(exercise),
    [addExercise],
  );

  const handleFinish = () => {
    Alert.alert("Finish Workout?", "Your session will be saved to history.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Finish",
        onPress: async () => {
          if (session?.backendId && accessToken) {
            try {
              const body = mapSessionToApiPayload(session);
              await syncSessionMutation.mutateAsync({
                sessionId: session.backendId,
                body,
              });
              await finishSessionMutation.mutateAsync(session.backendId);
            } catch (error) {
              const message =
                error instanceof Error
                  ? error.message
                  : "Failed to finish workout on server";
              Alert.alert("Sync Error", message);
            }
          }

          finishSession();
          router.back();
        },
      },
    ]);
  };

  const handleDiscard = () => {
    Alert.alert("Discard Workout?", "All progress will be lost.", [
      { text: "Keep Going", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: async () => {
          if (session?.backendId && accessToken) {
            try {
              await discardSessionMutation.mutateAsync(session.backendId);
            } catch (error) {
              const message =
                error instanceof Error
                  ? error.message
                  : "Failed to discard workout on server";
              Alert.alert("Sync Error", message);
            }
          }

          discardSession();
          router.back();
        },
      },
    ]);
  };

  if (!session) return null;

  const completedSets = session.exercises.flatMap((e) =>
    e.sets.filter((s) => s.completed),
  );
  const totalVolume = completedSets.reduce(
    (sum, s) => sum + (parseFloat(s.weight) || 0) * (parseFloat(s.reps) || 0),
    0,
  );

  return (
    <View style={styles.root}>
      {/* Disable swipe-back gesture so users can't accidentally dismiss */}
      <Stack.Screen options={{ gestureEnabled: false }} />

      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleDiscard} hitSlop={8}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.sessionName} numberOfLines={1}>
              {session.name}
            </Text>
            <Text style={styles.elapsedText}>{formatTime(elapsed)}</Text>
          </View>

          <TouchableOpacity
            style={[
              styles.finishBtn,
              { opacity: completedSets.length === 0 ? 0.6 : 1 },
            ]}
            onPress={handleFinish}
            activeOpacity={0.8}
            disabled={completedSets.length === 0}
          >
            <Text style={styles.finishText}>Finish</Text>
          </TouchableOpacity>
        </View>

        {/* ── Stats strip ── */}
        <View style={styles.statsStrip}>
          <View style={styles.stripItem}>
            <Text style={styles.stripVal}>{completedSets.length}</Text>
            <Text style={styles.stripLbl}>Sets done</Text>
          </View>
          <View style={styles.stripDivider} />
          <View style={styles.stripItem}>
            <Text style={styles.stripVal}>
              {totalVolume > 0
                ? `${Math.round(totalVolume).toLocaleString()} kg`
                : "—"}
            </Text>
            <Text style={styles.stripLbl}>Volume</Text>
          </View>
          <View style={styles.stripDivider} />
          <View style={styles.stripItem}>
            <Text style={styles.stripVal}>{session.exercises.length}</Text>
            <Text style={styles.stripLbl}>Exercises</Text>
          </View>
        </View>

        {/* ── Rest Banner ── */}
        {restTimer.active && <RestBanner />}

        {/* ── Content ── */}
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {session.exercises.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🏋🏽</Text>
                <Text style={styles.emptyTitle}>No exercises yet</Text>
                <Text style={styles.emptySubtitle}>
                  Tap "+ Add Exercise" below to get started.
                </Text>
              </View>
            )}

            {session.exercises.map((ex) => (
              <ExerciseCard
                key={ex.uid}
                sessionExercise={ex}
                prevSets={getPrevSets(history, ex.exercise.id)}
              />
            ))}

            <TouchableOpacity
              style={styles.addExerciseBtn}
              onPress={() => pickerRef.current?.open()}
              activeOpacity={0.75}
            >
              <Text style={styles.addExerciseText}>+ Add Exercise</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Exercise picker sheet rendered outside SafeAreaView so it overlays freely */}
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
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    cancelText: {
      fontSize: 15,
      color: c.textSecondary,
      fontWeight: "500",
      minWidth: 60,
    },
    headerCenter: { alignItems: "center", flex: 1 },
    sessionName: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textPrimary,
      maxWidth: 180,
    },
    elapsedText: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
    finishBtn: {
      backgroundColor: c.accent,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
      minWidth: 60,
      alignItems: "center",
    },
    finishText: { fontSize: 14, fontWeight: "700", color: c.black },

    // Stats strip
    statsStrip: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingVertical: 10,
    },
    stripItem: { flex: 1, alignItems: "center" },
    stripVal: { fontSize: 15, fontWeight: "700", color: c.textPrimary },
    stripLbl: { fontSize: 11, color: c.textSecondary, marginTop: 1 },
    stripDivider: { width: 1, backgroundColor: c.border },

    // Rest banner
    restBanner: {
      backgroundColor: c.accentMuted,
      borderBottomWidth: 1,
      borderBottomColor: c.accent,
      overflow: "hidden",
    },
    restProgress: {
      position: "absolute",
      top: 0,
      left: 0,
      bottom: 0,
      backgroundColor: c.accent,
      opacity: 0.15,
    },
    restContent: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 10,
      gap: 12,
    },
    restLabel: { fontSize: 13, fontWeight: "600", color: c.accent },
    restTime: { fontSize: 18, fontWeight: "800", color: c.accent, flex: 1 },
    restActions: { flexDirection: "row", gap: 8 },
    restAction: {
      borderWidth: 1,
      borderColor: c.accent,
      borderRadius: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    restActionText: { fontSize: 13, fontWeight: "600", color: c.accent },
    restSkip: {
      backgroundColor: c.accent,
      borderRadius: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    restSkipText: { fontSize: 13, fontWeight: "600", color: c.black },

    // Scroll
    scroll: { padding: 16, gap: 16, paddingBottom: 60 },

    // Empty state
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyIcon: { fontSize: 48, marginBottom: 16 },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 6,
    },
    emptySubtitle: {
      fontSize: 14,
      color: c.textSecondary,
      textAlign: "center",
    },

    // Exercise card
    exerciseCard: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    exerciseHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.borderSubtle,
    },
    exerciseName: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 2,
    },
    exerciseMuscle: { fontSize: 12, color: c.textSecondary },
    removeBtn: { padding: 4 },
    removeBtnText: { fontSize: 16, color: c.textTertiary },

    // Set table header
    setHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: c.surfaceElevated,
    },
    setHeaderCell: {
      fontSize: 10,
      fontWeight: "700",
      color: c.textTertiary,
      letterSpacing: 0.8,
      textAlign: "center",
    },
    colSet: { width: 30, textAlign: "left" },
    colPrev: { flex: 1.4, textAlign: "center" },
    colKg: { flex: 1.2, textAlign: "center" },
    colReps: { flex: 1, textAlign: "center" },
    colCheck: { width: 36 },

    // Set row
    setRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: c.borderSubtle,
      gap: 6,
    },
    setRowDone: { backgroundColor: c.surfaceElevated, opacity: 0.75 },
    setLabel: {
      width: 24,
      fontSize: 13,
      fontWeight: "700",
      color: c.textSecondary,
    },
    setLabelWarmup: { color: c.pr },
    prevCell: {
      flex: 1.4,
      fontSize: 12,
      color: c.textTertiary,
      textAlign: "center",
    },
    cellInput: {
      flex: 1,
      height: 36,
      backgroundColor: c.surfaceElevated,
      borderRadius: 6,
      textAlign: "center",
      fontSize: 13,
      fontWeight: "700",
      color: c.textPrimary,
      borderWidth: 1,
      borderColor: c.border,
      paddingVertical: 0,
    },
    cellInputDone: {
      backgroundColor: "transparent",
      borderColor: "transparent",
      color: c.textSecondary,
    },
    checkBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 2,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 2,
    },
    checkBtnDone: { backgroundColor: c.accent, borderColor: c.accent },
    checkBtnDisabled: { opacity: 0.4 },
    checkMark: { fontSize: 13, color: c.black, fontWeight: "800" },
    deleteAction: {
      backgroundColor: c.danger,
      justifyContent: "center",
      alignItems: "center",
      width: 72,
    },
    deleteActionText: {
      fontSize: 13,
      fontWeight: "700",
      color: "#fff",
    },

    // Add set
    addSetBtn: {
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderTopWidth: 1,
      borderTopColor: c.borderSubtle,
    },
    addSetText: { fontSize: 13, fontWeight: "600", color: c.accent },

    // Add exercise
    addExerciseBtn: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      borderStyle: "dashed",
      paddingVertical: 18,
      alignItems: "center",
    },
    addExerciseText: { fontSize: 15, fontWeight: "600", color: c.accent },
  });
