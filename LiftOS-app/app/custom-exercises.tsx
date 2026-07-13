import { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from "react-native";
import {
  BottomSheetModal,
  BottomSheetTextInput,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth";

type CustomExercise = {
  id: string;
  name: string;
  primaryMuscle: string;
  category: "compound" | "isolation";
};

type ExerciseCatalogResponse = {
  global: CustomExercise[];
  custom: CustomExercise[];
};

export default function CustomExercisesScreen() {
  const queryClient = useQueryClient();
  const { accessToken } = useAuthStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const editSheetRef = useRef<BottomSheetModal>(null);
  const [selectedExercise, setSelectedExercise] =
    useState<CustomExercise | null>(null);
  const [name, setName] = useState("");
  const [primaryMuscle, setPrimaryMuscle] = useState("");
  const [category, setCategory] = useState<"compound" | "isolation">(
    "compound",
  );
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const customExercisesQuery = useQuery({
    queryKey: ["custom-exercises-settings"],
    enabled: !!accessToken,
    queryFn: async () => {
      const response = await apiRequest<ExerciseCatalogResponse>("/exercises", {
        headers: authHeaders,
      });
      return response.custom;
    },
  });

  const editMutation = useMutation({
    mutationFn: () => {
      if (!selectedExercise) throw new Error("No exercise selected");
      return apiRequest<CustomExercise>(
        `/exercises/custom/${selectedExercise.id}`,
        {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({
            name: name.trim(),
            primaryMuscle: primaryMuscle.trim(),
            category,
          }),
        },
      );
    },
    onSuccess: async () => {
      editSheetRef.current?.dismiss();
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["custom-exercises-settings"],
        }),
        queryClient.invalidateQueries({ queryKey: ["exercise-catalog"] }),
      ]);
      Alert.alert("Updated", "Custom exercise updated.");
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Failed to update exercise";
      Alert.alert("Update failed", message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/exercises/custom/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["custom-exercises-settings"],
        }),
        queryClient.invalidateQueries({ queryKey: ["exercise-catalog"] }),
      ]);
      Alert.alert("Deleted", "Custom exercise deleted.");
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Failed to delete exercise";
      Alert.alert("Delete failed", message);
    },
  });

  const openEdit = (exercise: CustomExercise) => {
    setSelectedExercise(exercise);
    setName(exercise.name);
    setPrimaryMuscle(exercise.primaryMuscle);
    setCategory(exercise.category);
    editSheetRef.current?.present();
  };

  const confirmDelete = (exercise: CustomExercise) => {
    Alert.alert("Delete custom exercise", `Delete "${exercise.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteMutation.mutate(exercise.id),
      },
    ]);
  };

  const saveEdit = async () => {
    if (name.trim().length < 2) {
      Alert.alert(
        "Name required",
        "Exercise name must be at least 2 characters.",
      );
      return;
    }
    if (primaryMuscle.trim().length < 2) {
      Alert.alert(
        "Primary muscle required",
        "Primary muscle must be at least 2 characters.",
      );
      return;
    }
    await editMutation.mutateAsync();
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            activeOpacity={0.75}
          >
            <Text style={styles.backBtnText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Custom Exercises</Text>
          <View style={{ width: 34 }} />
        </View>

        {customExercisesQuery.isPending && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Loading custom exercises...</Text>
          </View>
        )}

        {!customExercisesQuery.isPending &&
          (customExercisesQuery.data?.length ?? 0) === 0 && (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No custom exercises yet. Create one from the Add Exercise
                picker.
              </Text>
            </View>
          )}

        {(customExercisesQuery.data ?? []).map((exercise) => (
          <View key={exercise.id} style={styles.exerciseCard}>
            <View style={styles.exerciseMain}>
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <Text style={styles.exerciseMeta}>
                {exercise.primaryMuscle} · {exercise.category}
              </Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.editBtn}
                activeOpacity={0.8}
                onPress={() => openEdit(exercise)}
              >
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteBtn}
                activeOpacity={0.8}
                onPress={() => confirmDelete(exercise)}
              >
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      <BottomSheetModal
        ref={editSheetRef}
        snapPoints={["35%"]}
        enableDynamicSizing={false}
        enablePanDownToClose
        backgroundStyle={{ backgroundColor: colors.surface }}
        handleIndicatorStyle={{ backgroundColor: colors.border, width: 36 }}
      >
        <BottomSheetView style={styles.sheetContent}>
          <Text style={styles.sheetTitle}>Edit Custom Exercise</Text>
          <BottomSheetTextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Exercise name"
            placeholderTextColor={colors.textTertiary}
          />
          <BottomSheetTextInput
            style={styles.input}
            value={primaryMuscle}
            onChangeText={setPrimaryMuscle}
            placeholder="Primary muscle"
            placeholderTextColor={colors.textTertiary}
          />
          <View style={styles.categoryRow}>
            <TouchableOpacity
              style={[
                styles.categoryBtn,
                category === "compound" && styles.categoryBtnActive,
              ]}
              onPress={() => setCategory("compound")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.categoryBtnText,
                  category === "compound" && styles.categoryBtnTextActive,
                ]}
              >
                Compound
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.categoryBtn,
                category === "isolation" && styles.categoryBtnActive,
              ]}
              onPress={() => setCategory("isolation")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.categoryBtnText,
                  category === "isolation" && styles.categoryBtnTextActive,
                ]}
              >
                Isolation
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.saveBtn}
            activeOpacity={0.8}
            disabled={editMutation.isPending}
            onPress={saveEdit}
          >
            <Text style={styles.saveBtnText}>
              {editMutation.isPending ? "Saving..." : "Save Changes"}
            </Text>
          </TouchableOpacity>
        </BottomSheetView>
      </BottomSheetModal>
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
      gap: 12,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    backBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    backBtnText: { fontSize: 24, color: c.textPrimary, marginTop: -3 },
    title: { fontSize: 24, fontWeight: "800", color: c.textPrimary },
    emptyCard: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 18,
    },
    emptyText: { fontSize: 14, color: c.textSecondary },
    exerciseCard: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      gap: 10,
    },
    exerciseMain: { gap: 2 },
    exerciseName: { fontSize: 16, fontWeight: "700", color: c.textPrimary },
    exerciseMeta: { fontSize: 13, color: c.textSecondary },
    actions: { flexDirection: "row", gap: 10 },
    editBtn: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: c.border,
    },
    editBtnText: { color: c.textPrimary, fontWeight: "600", fontSize: 13 },
    deleteBtn: {
      backgroundColor: c.accentMuted,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: c.danger,
    },
    deleteBtnText: { color: c.danger, fontWeight: "700", fontSize: 13 },
    sheetContent: { paddingHorizontal: 16, paddingBottom: 20, gap: 12 },
    sheetTitle: { fontSize: 17, fontWeight: "700", color: c.textPrimary },
    input: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: c.textPrimary,
      fontSize: 14,
    },
    categoryRow: { flexDirection: "row", gap: 10 },
    categoryBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceElevated,
      borderRadius: 10,
      paddingVertical: 10,
      alignItems: "center",
    },
    categoryBtnActive: {
      borderColor: c.accent,
      backgroundColor: c.accentMuted,
    },
    categoryBtnText: {
      color: c.textSecondary,
      fontSize: 13,
      fontWeight: "600",
    },
    categoryBtnTextActive: {
      color: c.accent,
    },
    saveBtn: {
      backgroundColor: c.accent,
      borderRadius: 10,
      alignItems: "center",
      paddingVertical: 12,
    },
    saveBtnText: { color: c.black, fontSize: 14, fontWeight: "700" },
  });
