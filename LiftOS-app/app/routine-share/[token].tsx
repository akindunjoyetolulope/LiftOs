import { useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "heroui-native/button";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";

type SharedRoutine = {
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

type SharePreviewResponse = {
  routine: SharedRoutine;
  sharedByUserId: string;
};

export default function SharedRoutineScreen() {
  const queryClient = useQueryClient();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { accessToken } = useAuthStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const previewQuery = useQuery({
    queryKey: ["shared-routine-preview", token],
    enabled: !!token,
    queryFn: () =>
      apiRequest<SharePreviewResponse>(`/routine-shares/${token}`),
  });

  const importMutation = useMutation({
    mutationFn: () =>
      apiRequest<SharedRoutine>(`/routine-shares/${token}/import`, {
        method: "POST",
        headers: authHeaders,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["workout-routines"] });
      Alert.alert("Imported", "Routine added to your routines.");
      router.replace("/(tabs)/workout");
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Failed to import routine";
      Alert.alert("Import failed", message);
    },
  });

  if (!token) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Invalid share link</Text>
          <Text style={styles.errorText}>No routine token found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const routine = previewQuery.data?.routine;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Shared Routine</Text>

        {previewQuery.isPending && (
          <View style={styles.card}>
            <Text style={styles.bodyText}>Loading routine...</Text>
          </View>
        )}

        {previewQuery.isError && (
          <View style={styles.card}>
            <Text style={styles.errorTitle}>Link unavailable</Text>
            <Text style={styles.errorText}>
              This routine share link is invalid or expired.
            </Text>
          </View>
        )}

        {routine && (
          <>
            <View style={styles.card}>
              <Text style={styles.routineName}>{routine.name}</Text>
              <Text style={styles.bodyText}>
                {routine.exercises.length} exercise
                {routine.exercises.length === 1 ? "" : "s"}
              </Text>
            </View>

            <View style={styles.section}>
              {routine.exercises.map((entry, index) => (
                <View key={`${entry.exercise.id}-${index}`} style={styles.exerciseRow}>
                  <View style={styles.exerciseLeft}>
                    <Text style={styles.exerciseName}>{entry.exercise.name}</Text>
                    <Text style={styles.exerciseMeta}>
                      {entry.exercise.primaryMuscle} · {entry.exercise.category}
                    </Text>
                  </View>
                  <Text style={styles.exerciseSets}>{entry.sets.length} sets</Text>
                </View>
              ))}
            </View>

            {!accessToken ? (
              <Button
                variant="primary"
                size="lg"
                onPress={() => router.replace("/(auth)/login")}
                style={styles.actionButton}
              >
                <Button.Label>Login to Import</Button.Label>
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                isDisabled={importMutation.isPending}
                onPress={() => importMutation.mutate()}
                style={styles.actionButton}
              >
                <Button.Label>
                  {importMutation.isPending ? "Importing..." : "Import Routine"}
                </Button.Label>
              </Button>
            )}
          </>
        )}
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
      gap: 16,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    title: { fontSize: 28, fontWeight: "800", color: c.textPrimary },
    card: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      gap: 6,
    },
    routineName: { fontSize: 20, fontWeight: "700", color: c.textPrimary },
    bodyText: { fontSize: 14, color: c.textSecondary },
    errorTitle: { fontSize: 18, fontWeight: "700", color: c.textPrimary },
    errorText: { fontSize: 14, color: c.textSecondary, textAlign: "center" },
    section: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    exerciseRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.borderSubtle,
    },
    exerciseLeft: { flex: 1, paddingRight: 10 },
    exerciseName: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textPrimary,
      marginBottom: 2,
    },
    exerciseMeta: { fontSize: 12, color: c.textSecondary },
    exerciseSets: { fontSize: 13, fontWeight: "700", color: c.accent },
    actionButton: { backgroundColor: c.accent },
  });
