import { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Share,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";
import { apiRequest } from "@/lib/api";
import { isPremiumRequiredError } from "@/lib/entitlement";
import { useWorkoutStore } from "@/store/workout";
import { useAuthStore } from "@/store/auth";
import type { Routine } from "@/store/routine";
import RoutineMenuSheet, { type MenuSheetRef } from "@/components/workout/RoutineMenuSheet";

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

type ApiWorkoutSession = {
  id: string;
  name: string;
  startedAt: string;
  endedAt: string | null;
  totalVolume: number;
  totalSets: number;
};

// ─── RoutineCard ──────────────────────────────────────────────────────────────

function RoutineCard({
  routine,
  onStart,
  onMenuPress,
}: {
  routine: Routine;
  onStart: () => void;
  onMenuPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const totalSets = routine.exercises.reduce((s, e) => s + e.sets.length, 0);

  return (
    <View style={styles.routineCard}>
      <TouchableOpacity
        style={styles.routineLeft}
        onPress={onStart}
        activeOpacity={0.7}
      >
        <Text style={styles.routineName}>{routine.name}</Text>
        <Text style={styles.routineMeta}>
          {routine.exercises.length} exercise
          {routine.exercises.length !== 1 ? "s" : ""} · {totalSets} sets
        </Text>
      </TouchableOpacity>
      <View style={styles.routineActions}>
        <TouchableOpacity
          style={styles.moreBtn}
          onPress={onMenuPress}
          hitSlop={8}
          activeOpacity={0.7}
        >
          <Text style={styles.moreBtnText}>•••</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.startRoutineBtn}
          onPress={onStart}
          hitSlop={8}
          activeOpacity={0.8}
        >
          <Text style={styles.startRoutineText}>▶</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── WorkoutScreen ────────────────────────────────────────────────────────────

export default function WorkoutScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const queryClient = useQueryClient();
  const { accessToken } = useAuthStore();
  const { startSession, startSessionFromRoutine } = useWorkoutStore();

  const menuSheetRef = useRef<MenuSheetRef>(null);
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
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

  const recentWorkoutsQuery = useQuery({
    queryKey: ["workout-history"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<ApiWorkoutSession[]>("/workout-sessions?limit=5", {
        headers: authHeaders,
      }),
  });

  const startSessionMutation = useMutation({
    mutationFn: (name: string) =>
      apiRequest<{ id: string; name: string; status: string; startedAt: string }>(
        "/workout-sessions",
        {
          method: "POST",
          headers: {
            ...authHeaders,
            "Idempotency-Key": `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          },
          body: JSON.stringify({ name }),
        }
      ),
  });

  const deleteRoutineMutation = useMutation({
    mutationFn: (routineId: string) =>
      apiRequest<void>(`/routines/${routineId}`, {
        method: "DELETE",
        headers: authHeaders,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["workout-routines"] });
    },
    onError: (error) => {
      if (isPremiumRequiredError(error)) {
        router.push("/paywall");
        return;
      }
      const message =
        error instanceof Error ? error.message : "Failed to delete routine";
      Alert.alert("Delete Error", message);
    },
  });

  const routines: Routine[] = (routinesQuery.data ?? []).map((routine) => ({
    id: routine.id,
    name: routine.name,
    createdAt: new Date(routine.createdAt).getTime(),
    exercises: routine.exercises.map((entry) => ({
      exercise: {
        id: entry.exercise.id,
        name: entry.exercise.name,
        primaryMuscle: entry.exercise.primaryMuscle,
        category: entry.exercise.category,
      },
      sets: entry.sets.map((set) => ({ isWarmup: set.isWarmup })),
    })),
  }));

  const handleQuickStart = async () => {
    let backendId: string | undefined;
    if (accessToken) {
      try {
        const created = await startSessionMutation.mutateAsync("Quick Workout");
        backendId = created.id;
      } catch (error) {
        if (isPremiumRequiredError(error)) {
          router.push("/paywall");
          return;
        }
        const message =
          error instanceof Error ? error.message : "Failed to create session";
        Alert.alert("Workout Start Error", message);
      }
    }
    startSession("Quick Workout", backendId);
    router.push("/workout-session");
  };

  const handleStartRoutine = async (routine: Routine) => {
    let backendId: string | undefined;
    if (accessToken) {
      try {
        const created = await startSessionMutation.mutateAsync(routine.name);
        backendId = created.id;
      } catch (error) {
        if (isPremiumRequiredError(error)) {
          router.push("/paywall");
          return;
        }
        const message =
          error instanceof Error ? error.message : "Failed to create session";
        Alert.alert("Workout Start Error", message);
      }
    }
    startSessionFromRoutine(routine, backendId);
    router.push("/workout-session");
  };

  const handleMenuPress = (routine: Routine) => {
    setSelectedRoutine(routine);
    menuSheetRef.current?.open();
  };

  const handleShare = () => {
    if (!selectedRoutine) return;
    if (!accessToken) {
      Share.share({
        message: `${selectedRoutine.name} — ${selectedRoutine.exercises.length} exercises`,
      });
      return;
    }

    apiRequest<{ message: string }>(`/routines/${selectedRoutine.id}/share`, {
      method: "POST",
      headers: authHeaders,
    })
      .then((result) => {
        Share.share({
          message: result.message,
        });
      })
      .catch((error) => {
        if (isPremiumRequiredError(error)) {
          router.push("/paywall");
          return;
        }
        const message =
          error instanceof Error ? error.message : "Failed to create share link";
        Alert.alert("Share Error", message);
      });
  };

  const handleEdit = () => {
    if (!selectedRoutine) return;
    router.push(`/routine-editor?routineId=${selectedRoutine.id}`);
  };

  const handleDelete = () => {
    if (!selectedRoutine) return;
    if (accessToken) {
      deleteRoutineMutation.mutate(selectedRoutine.id);
      return;
    }
  };

  const recentWorkouts = (recentWorkoutsQuery.data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    date: `${new Date(s.startedAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      })} · ${
        s.endedAt
          ? Math.round(
              (new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) /
                60000
            )
          : 0
      } min`,
    volume: `${s.totalVolume.toLocaleString()} kg`,
    sets: s.totalSets,
  }));

  useEffect(() => {
    const errors = [routinesQuery.error, recentWorkoutsQuery.error];
    if (errors.some((error) => isPremiumRequiredError(error))) {
      router.push("/paywall");
    }
  }, [routinesQuery.error, recentWorkoutsQuery.error]);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.screenTitle}>Workout</Text>

          {/* ── Quick Start ── */}
          <TouchableOpacity
            style={styles.quickStartBtn}
            activeOpacity={0.7}
            onPress={handleQuickStart}
          >
            <Text style={styles.quickStartIcon}>⚡</Text>
            <View>
              <Text style={styles.quickStartTitle}>Quick Start</Text>
              <Text style={styles.quickStartSub}>Start an empty workout</Text>
            </View>
          </TouchableOpacity>

          {/* ── Routines ── */}
          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Routines</Text>
              <TouchableOpacity
                style={styles.newBtn}
                onPress={() => router.push("/routine-editor")}
                activeOpacity={0.75}
              >
                <Text style={styles.newBtnText}>+ New</Text>
              </TouchableOpacity>
            </View>

            {routines.length === 0 ? (
              <TouchableOpacity
                style={styles.emptyRoutines}
                onPress={() => router.push("/routine-editor")}
                activeOpacity={0.75}
              >
                <Text style={styles.emptyRoutinesTitle}>No routines yet</Text>
                <Text style={styles.emptyRoutinesSub}>
                  Tap + New to build your first routine
                </Text>
              </TouchableOpacity>
            ) : (
              routines.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  onStart={() => handleStartRoutine(routine)}
                  onMenuPress={() => handleMenuPress(routine)}
                />
              ))
            )}
          </View>

          {/* ── Recent Workouts ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Workouts</Text>
            {recentWorkouts.length === 0 ? (
              <View style={styles.emptyRecent}>
                <Text style={styles.emptyRecentText}>
                  No workouts logged yet.
                </Text>
              </View>
            ) : (
              recentWorkouts.map((w) => (
                <TouchableOpacity
                  key={w.id}
                  style={styles.recentCard}
                  activeOpacity={0.75}
                >
                  <View>
                    <Text style={styles.recentName}>{w.name}</Text>
                    <Text style={styles.recentDate}>{w.date}</Text>
                  </View>
                  <View style={styles.recentRight}>
                    <Text style={styles.recentVolume}>{w.volume}</Text>
                    <Text style={styles.recentSets}>{w.sets} sets</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      <RoutineMenuSheet
        ref={menuSheetRef}
        routine={selectedRoutine}
        onShare={handleShare}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    container: { flex: 1 },
    scroll: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 40,
      gap: 20,
    },
    screenTitle: { fontSize: 28, fontWeight: "800", color: c.textPrimary },

    // Section
    section: { gap: 10 },
    sectionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    sectionTitle: { fontSize: 18, fontWeight: "700", color: c.textPrimary },
    newBtn: {
      backgroundColor: c.accentMuted,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    newBtnText: { fontSize: 13, fontWeight: "700", color: c.accent },

    // Empty routines
    emptyRoutines: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      borderStyle: "dashed",
      paddingVertical: 24,
      alignItems: "center",
      gap: 4,
    },
    emptyRoutinesTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textSecondary,
    },
    emptyRoutinesSub: { fontSize: 13, color: c.textTertiary },

    // Routine card
    routineCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    routineLeft: { flex: 1 },
    routineName: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 3,
    },
    routineMeta: { fontSize: 13, color: c.textSecondary },
    routineActions: { flexDirection: "row", alignItems: "center", gap: 8 },
    moreBtn: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    moreBtnText: {
      fontSize: 11,
      fontWeight: "700",
      color: c.textSecondary,
      letterSpacing: 1,
    },
    startRoutineBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    startRoutineText: {
      fontSize: 14,
      color: c.black,
      fontWeight: "700",
      marginLeft: 2,
    },

    // Quick start
    quickStartBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    quickStartIcon: { fontSize: 28 },
    quickStartTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: c.textPrimary,
      marginBottom: 2,
    },
    quickStartSub: { fontSize: 13, color: c.textSecondary },

    // Recent workouts
    emptyRecent: {
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 20,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.border,
    },
    emptyRecentText: { fontSize: 14, color: c.textSecondary },
    recentCard: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    recentName: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textPrimary,
      marginBottom: 4,
    },
    recentDate: { fontSize: 13, color: c.textSecondary },
    recentRight: { alignItems: "flex-end" },
    recentVolume: {
      fontSize: 15,
      fontWeight: "700",
      color: c.accent,
      marginBottom: 3,
    },
    recentSets: { fontSize: 13, color: c.textSecondary },
  });
