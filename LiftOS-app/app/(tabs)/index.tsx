import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "heroui-native/button";
import { apiRequest } from "@/lib/api";
import { isPremiumRequiredError } from "@/lib/entitlement";
import { useAuthStore } from "@/store/auth";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";

function StatCard({
  value,
  label,
  accent,
}: {
  value: string;
  label: string;
  accent?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, accent && styles.statValueAccent]}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function WorkoutCard({
  id,
  day,
  name,
  muscles,
  isToday,
  isAdding,
  onAdd,
  onDismiss,
}: {
  id: string;
  day: string;
  name: string;
  muscles: string;
  isToday?: boolean;
  isAdding?: boolean;
  onAdd: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.workoutCard, isToday && styles.workoutCardToday]}>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => router.push("/(tabs)/workout")}
      >
        <View style={styles.workoutCardTopRow}>
          <View style={styles.workoutCardLeft}>
            <Text
              style={[styles.workoutDay, isToday && styles.workoutDayToday]}
            >
              {day}
            </Text>
            <Text style={styles.workoutName}>{name}</Text>
            <Text style={styles.workoutMuscles}>{muscles}</Text>
          </View>
          <View style={styles.planActionRow}>
            <TouchableOpacity
              style={styles.planDismissBtn}
              activeOpacity={0.8}
              onPress={() => onDismiss(id)}
              hitSlop={8}
            >
              <Text style={styles.planDismissBtnText}>✕</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.planAddBtn}
              activeOpacity={0.8}
              disabled={isAdding}
              onPress={() => onAdd(id)}
              hitSlop={8}
            >
              <Text style={styles.planAddBtnText}>{isAdding ? "…" : "▶"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
      {isAdding && (
        <Text style={styles.planAddingLabel}>Adding routine...</Text>
      )}
      {!isAdding && (
        <Text style={styles.planHintLabel}>Dismiss or add this suggestion</Text>
      )}
    </View>
  );
}

type AnalyticsOverview = {
  range: "week" | "month" | "3m" | "all";
  workouts: number;
  totalVolume: number;
  totalSets: number;
  totalMinutes: number;
};

type AnalyticsStreak = {
  currentStreak: number;
  longestStreak: number;
  lastWorkoutDate: string | null;
  activeToday: boolean;
  weeklyAdherence: {
    completedThisWeek: number;
    targetPerWeek: number;
    ratio: number;
  } | null;
};

type PersonalRecord = {
  id: string;
  exerciseName: string;
  value: number;
  achievedAt: string;
};

type TrainingPlanDay = {
  id: string;
  dayIndex: number;
  title: string;
  muscleFocus: string[];
  exercises: Array<{
    exerciseId: string;
    targetSets: number;
    targetReps: string;
  }>;
};

type TrainingPlan = {
  id: string;
  name: string;
  goal: string;
  createdAt: string;
  days: TrainingPlanDay[];
};

export default function HomeScreen() {
  const queryClient = useQueryClient();
  const { user, accessToken } = useAuthStore();
  const [addingDayId, setAddingDayId] = useState<string | null>(null);
  const [dismissingDayId, setDismissingDayId] = useState<string | null>(null);
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user?.name?.split(" ")[0] ?? "Athlete";

  const streakQuery = useQuery({
    queryKey: ["analytics-streak"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<AnalyticsStreak>("/analytics/streak", {
        headers: authHeaders,
      }),
  });

  const weeklyOverviewQuery = useQuery({
    queryKey: ["home-weekly-overview"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<AnalyticsOverview>("/analytics/overview?range=week", {
        headers: authHeaders,
      }),
  });

  const prsQuery = useQuery({
    queryKey: ["home-prs"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<PersonalRecord[]>("/prs", {
        headers: authHeaders,
      }),
  });

  const trainingPlanQuery = useQuery({
    queryKey: ["home-training-plan-current"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<TrainingPlan>("/training-plan/current", {
        headers: authHeaders,
      }),
  });
  const addSuggestedRoutineMutation = useMutation({
    mutationFn: (dayId: string) =>
      apiRequest<{ id: string; name: string }>(
        `/training-plan/current/days/${dayId}/add-to-routine`,
        {
          method: "POST",
          headers: authHeaders,
        },
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workout-routines"] }),
        queryClient.invalidateQueries({ queryKey: ["home-training-plan-current"] }),
      ]);
      Alert.alert("Added", "Suggested routine was added to your routines.");
    },
    onError: (error) => {
      if (isPremiumRequiredError(error)) {
        router.push("/paywall");
        return;
      }
      const message =
        error instanceof Error ? error.message : "Failed to add routine";
      Alert.alert("Add failed", message);
    },
  });
  const dismissSuggestedDayMutation = useMutation({
    mutationFn: (dayId: string) =>
      apiRequest<void>(`/training-plan/current/days/${dayId}/dismiss`, {
        method: "POST",
        headers: authHeaders,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["home-training-plan-current"] });
    },
    onError: (error) => {
      if (isPremiumRequiredError(error)) {
        router.push("/paywall");
        return;
      }
      const message =
        error instanceof Error ? error.message : "Failed to dismiss suggestion";
      Alert.alert("Dismiss failed", message);
    },
  });

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const prsThisMonth =
    prsQuery.data?.filter((record) => new Date(record.achievedAt) >= monthStart)
      .length ?? 0;
  const currentStreak = streakQuery.data?.currentStreak ?? 0;
  const weeklyAdherenceLabel = streakQuery.data?.weeklyAdherence
    ? `${streakQuery.data.weeklyAdherence.completedThisWeek}/${streakQuery.data.weeklyAdherence.targetPerWeek}`
    : "--/--";
  const weeklyVolume = Math.round(weeklyOverviewQuery.data?.totalVolume ?? 0);
  const recentPRs = (prsQuery.data ?? []).slice(0, 2).map((record) => {
    const date = new Date(record.achievedAt);
    const daysAgo = Math.max(
      0,
      Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000)),
    );
    return {
      id: record.id,
      exercise: record.exerciseName,
      dateLabel: `${date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      })} · ${daysAgo} day${daysAgo === 1 ? "" : "s"} ago`,
      valueLabel: `${record.value.toFixed(1)} kg`,
    };
  });
  const weeklyPlanDays = (trainingPlanQuery.data?.days ?? [])
    .slice(0, 5)
    .sort((a, b) => a.dayIndex - b.dayIndex)
    .map((day) => ({
      key: day.id,
      id: day.id,
      dayLabel: `DAY ${day.dayIndex + 1}`,
      name: day.title,
      muscles: day.muscleFocus.join(" · ") || "General",
      exercises: day.exercises,
    }));
  const visiblePlanDays = weeklyPlanDays;

  const handleDismissPlanDay = async (dayId: string) => {
    setDismissingDayId(dayId);
    try {
      await dismissSuggestedDayMutation.mutateAsync(dayId);
    } finally {
      setDismissingDayId(null);
    }
  };

  const handleAddPlanDay = async (dayId: string) => {
    setAddingDayId(dayId);
    try {
      await addSuggestedRoutineMutation.mutateAsync(dayId);
    } finally {
      setAddingDayId(null);
    }
  };

  useEffect(() => {
    const errors = [
      streakQuery.error,
      weeklyOverviewQuery.error,
      prsQuery.error,
      trainingPlanQuery.error,
    ];
    if (errors.some((error) => isPremiumRequiredError(error))) {
      router.push("/paywall");
    }
  }, [
    streakQuery.error,
    weeklyOverviewQuery.error,
    prsQuery.error,
    trainingPlanQuery.error,
  ]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>{greeting},</Text>
            <Text style={styles.name}>{firstName} 👊</Text>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakFire}>🔥</Text>
            <Text style={styles.streakCount}>{currentStreak}</Text>
            <View style={styles.streakDivider} />
            <Text style={styles.streakTarget}>{weeklyAdherenceLabel}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <StatCard value={`${currentStreak}`} label="Day Streak" accent />
          <StatCard
            value={weeklyVolume.toLocaleString()}
            label="Weekly Vol (kg)"
          />
          <StatCard value={`${prsThisMonth}`} label="PRs This Month" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Routing suggestions</Text>
          {visiblePlanDays.length === 0 ? (
            <View style={styles.prCard}>
              <Text style={styles.prDate}>
                {weeklyPlanDays.length === 0
                  ? "No generated plan yet. Finish onboarding to create your weekly suggestions."
                  : "No visible suggestions."}
              </Text>
            </View>
          ) : (
            visiblePlanDays.map((day, index) => (
              <WorkoutCard
                key={day.key}
                id={day.id}
                day={day.dayLabel}
                name={day.name}
                muscles={day.muscles}
                isToday={index === 0}
                isAdding={addingDayId === day.id || dismissingDayId === day.id}
                onAdd={handleAddPlanDay}
                onDismiss={handleDismissPlanDay}
              />
            ))
          )}
        </View>

        <Button
          variant="primary"
          size="lg"
          onPress={() => router.push("/(tabs)/workout")}
          style={styles.startBtn}
        >
          <Button.Label>Start Today's Workout →</Button.Label>
        </Button>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent PRs</Text>
          {recentPRs.length === 0 ? (
            <View style={styles.prCard}>
              <Text style={styles.prDate}>
                No PRs yet. Finish workouts to generate PRs.
              </Text>
            </View>
          ) : (
            recentPRs.map((record) => (
              <View key={record.id} style={styles.prCard}>
                <View style={styles.prLeft}>
                  <Text style={styles.prIcon}>🏆</Text>
                  <View>
                    <Text style={styles.prExercise}>{record.exercise}</Text>
                    <Text style={styles.prDate}>{record.dateLabel}</Text>
                  </View>
                </View>
                <Text style={styles.prWeight}>{record.valueLabel}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 40,
      gap: 24,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    greeting: { fontSize: 15, color: c.textSecondary, marginBottom: 2 },
    name: { fontSize: 26, fontWeight: "700", color: c.textPrimary },
    streakBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      gap: 4,
      borderWidth: 1,
      borderColor: c.border,
    },
    streakFire: { fontSize: 16 },
    streakCount: { fontSize: 16, fontWeight: "700", color: c.textPrimary },
    streakDivider: {
      width: 1,
      height: 14,
      backgroundColor: c.border,
      marginHorizontal: 2,
    },
    streakTarget: { fontSize: 13, fontWeight: "700", color: c.textSecondary },
    statsRow: { flexDirection: "row", gap: 12 },
    statCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
    },
    statValue: {
      fontSize: 20,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 3,
    },
    statValueAccent: { color: c.accent },
    statLabel: { fontSize: 11, color: c.textSecondary, textAlign: "center" },
    section: { gap: 10 },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 4,
    },
    workoutCard: {
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    workoutCardTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    workoutCardToday: { borderColor: c.accent, backgroundColor: c.accentMuted },
    workoutCardLeft: { flex: 1 },
    workoutDay: {
      fontSize: 11,
      fontWeight: "700",
      color: c.textSecondary,
      letterSpacing: 1.2,
      marginBottom: 3,
    },
    workoutDayToday: { color: c.accent },
    workoutName: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textPrimary,
      marginBottom: 3,
    },
    workoutMuscles: { fontSize: 13, color: c.textSecondary },
    planActionRow: {
      flexDirection: "row",
      gap: 10,
      marginLeft: 10,
    },
    planDismissBtn: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 8,
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    planDismissBtnText: {
      color: c.textSecondary,
      fontSize: 16,
      fontWeight: "700",
    },
    planAddBtn: {
      backgroundColor: c.accent,
      borderRadius: 8,
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    planAddBtnText: {
      color: c.black,
      fontSize: 16,
      fontWeight: "700",
    },
    planAddingLabel: {
      marginTop: 8,
      fontSize: 12,
      color: c.textSecondary,
    },
    planHintLabel: {
      marginTop: 8,
      fontSize: 12,
      color: c.textTertiary,
    },
    startBtn: { backgroundColor: c.accent },
    prCard: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    prLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
    prIcon: { fontSize: 22 },
    prExercise: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textPrimary,
      marginBottom: 2,
    },
    prDate: { fontSize: 12, color: c.textSecondary },
    prWeight: { fontSize: 18, fontWeight: "700", color: c.pr },
  });
