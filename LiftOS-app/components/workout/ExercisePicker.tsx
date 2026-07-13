import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  useMemo,
  useCallback,
} from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuthStore } from "@/store/auth";
import { apiRequest } from "@/lib/api";
import type { ColorScheme } from "@/constants/colors";
import { EXERCISES, type Exercise } from "@/lib/exercises";

export interface ExercisePickerRef {
  open: () => void;
  close: () => void;
}

interface Props {
  onSelect: (exercise: Exercise) => void;
}

type ApiExercise = {
  id: string;
  name: string;
  primaryMuscle: string;
  category: "compound" | "isolation" | "COMPOUND" | "ISOLATION";
};

type ApiExerciseCatalog = {
  global: ApiExercise[];
  custom: ApiExercise[];
};

type CustomCategory = "compound" | "isolation";

function normalizeCategory(
  category: ApiExercise["category"],
): Exercise["category"] {
  return String(category).toLowerCase() === "compound"
    ? "compound"
    : "isolation";
}

const ExercisePicker = forwardRef<ExercisePickerRef, Props>(
  ({ onSelect }, ref) => {
    const queryClient = useQueryClient();
    const { accessToken } = useAuthStore();
    const { colors } = useTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);
    const sheetRef = useRef<BottomSheet>(null);
    const [query, setQuery] = useState("");
    const [creating, setCreating] = useState(false);
    const [customName, setCustomName] = useState("");
    const [customMuscle, setCustomMuscle] = useState("");
    const [customCategory, setCustomCategory] =
      useState<CustomCategory>("compound");
    const authHeaders: Record<string, string> = accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : {};

    const exercisesQuery = useQuery({
      queryKey: ["exercise-catalog"],
      enabled: !!accessToken,
      queryFn: () =>
        apiRequest<ApiExerciseCatalog>("/exercises", {
          headers: authHeaders,
        }),
    });

    const createCustomMutation = useMutation({
      mutationFn: (payload: {
        name: string;
        primaryMuscle: string;
        category: CustomCategory;
      }) =>
        apiRequest<ApiExercise>("/exercises/custom", {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify(payload),
        }),
      onSuccess: async (created) => {
        await queryClient.invalidateQueries({ queryKey: ["exercise-catalog"] });
        const exercise: Exercise = {
          id: created.id,
          name: created.name,
          primaryMuscle: created.primaryMuscle,
          category: normalizeCategory(created.category),
        };
        onSelect(exercise);
        handleClose();
      },
      onError: (error) => {
        const message =
          error instanceof Error ? error.message : "Failed to create exercise";
        Alert.alert("Create exercise failed", message);
      },
    });

    const handleClose = useCallback(() => {
      sheetRef.current?.close();
      setQuery("");
      setCreating(false);
      setCustomName("");
      setCustomMuscle("");
      setCustomCategory("compound");
    }, []);

    useImperativeHandle(ref, () => ({
      open: () => sheetRef.current?.expand(),
      close: handleClose,
    }));

    const availableExercises = useMemo(() => {
      if (!accessToken) return EXERCISES;
      const global = exercisesQuery.data?.global ?? [];
      const custom = exercisesQuery.data?.custom ?? [];
      const all = [...global, ...custom].map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        primaryMuscle: exercise.primaryMuscle,
        category: normalizeCategory(exercise.category),
      }));
      const byId = new Map<string, Exercise>();
      for (const exercise of all) {
        byId.set(exercise.id, exercise);
      }
      return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
    }, [accessToken, exercisesQuery.data]);

    const filtered = useMemo(() => {
      const q = query.toLowerCase().trim();
      if (!q) return availableExercises;
      return availableExercises.filter(
        (exercise) =>
          exercise.name.toLowerCase().includes(q) ||
          exercise.primaryMuscle.toLowerCase().includes(q),
      );
    }, [availableExercises, query]);

    const renderBackdrop = useCallback(
      (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />
      ),
      [],
    );

    const handleSelect = useCallback(
      (exercise: Exercise) => {
        onSelect(exercise);
        handleClose();
      },
      [handleClose, onSelect],
    );

    const openCreateForm = () => {
      if (!accessToken) {
        Alert.alert("Login required", "Sign in to create custom exercises.");
        return;
      }
      setCreating(true);
      setCustomName(query.trim());
      setCustomMuscle("");
      setCustomCategory("compound");
    };

    const submitCreateCustom = async () => {
      const name = customName.trim();
      const primaryMuscle = customMuscle.trim();
      if (name.length < 2) {
        Alert.alert(
          "Exercise name required",
          "Please enter at least 2 characters.",
        );
        return;
      }
      if (primaryMuscle.length < 2) {
        Alert.alert(
          "Primary muscle required",
          "Please enter at least 2 characters.",
        );
        return;
      }
      await createCustomMutation.mutateAsync({
        name,
        primaryMuscle,
        category: customCategory,
      });
    };

    return (
      <BottomSheet
        ref={sheetRef}
        index={-1}
        snapPoints={["80%"]}
        enablePanDownToClose
        enableDynamicSizing={false}
        backdropComponent={renderBackdrop}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.handle}
      >
        <View style={styles.sheetHeaderRow}>
          <Text style={styles.sheetTitle}>
            {creating ? "Create Exercise" : "Add Exercise"}
          </Text>
          <TouchableOpacity
            onPress={() => (creating ? setCreating(false) : openCreateForm())}
            activeOpacity={0.75}
            style={styles.headerAction}
          >
            <Text style={styles.headerActionText}>
              {creating ? "Back" : "New"}
            </Text>
          </TouchableOpacity>
        </View>

        {creating ? (
          <View style={styles.form}>
            <BottomSheetTextInput
              style={styles.searchInput}
              placeholder="Exercise name"
              placeholderTextColor={colors.textTertiary}
              value={customName}
              onChangeText={setCustomName}
              autoCorrect={false}
              autoCapitalize="words"
            />
            <BottomSheetTextInput
              style={styles.searchInput}
              placeholder="Primary muscle (e.g. Chest)"
              placeholderTextColor={colors.textTertiary}
              value={customMuscle}
              onChangeText={setCustomMuscle}
              autoCorrect={false}
              autoCapitalize="words"
            />
            <View style={styles.categoryRow}>
              <TouchableOpacity
                style={[
                  styles.categoryBtn,
                  customCategory === "compound" && styles.categoryBtnActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setCustomCategory("compound")}
              >
                <Text
                  style={[
                    styles.categoryBtnText,
                    customCategory === "compound" &&
                      styles.categoryBtnTextActive,
                  ]}
                >
                  Compound
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.categoryBtn,
                  customCategory === "isolation" && styles.categoryBtnActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setCustomCategory("isolation")}
              >
                <Text
                  style={[
                    styles.categoryBtnText,
                    customCategory === "isolation" &&
                      styles.categoryBtnTextActive,
                  ]}
                >
                  Isolation
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.createBtn}
              activeOpacity={0.8}
              disabled={createCustomMutation.isPending}
              onPress={submitCreateCustom}
            >
              <Text style={styles.createBtnText}>
                {createCustomMutation.isPending ? "Creating..." : "Create & Add"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.searchRow}>
              <BottomSheetTextInput
                style={styles.searchInput}
                placeholder="Search exercises..."
                placeholderTextColor={colors.textTertiary}
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                autoCapitalize="none"
              />
            </View>

            <BottomSheetFlatList<Exercise>
              data={filtered}
              keyExtractor={(item: Exercise) => item.id}
              ListHeaderComponent={
                <TouchableOpacity
                  style={styles.createRow}
                  activeOpacity={0.75}
                  onPress={openCreateForm}
                >
                  <Text style={styles.createRowPlus}>＋</Text>
                  <Text style={styles.createRowText}>
                    Create custom exercise
                  </Text>
                </TouchableOpacity>
              }
              ListEmptyComponent={
                <TouchableOpacity
                  style={styles.emptyCreate}
                  activeOpacity={0.75}
                  onPress={openCreateForm}
                >
                  <Text style={styles.emptyCreateText}>
                    No matches. Create "{query.trim() || "custom exercise"}"
                  </Text>
                </TouchableOpacity>
              }
              renderItem={({ item }: { item: Exercise }) => (
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => handleSelect(item)}
                  activeOpacity={0.65}
                >
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowName}>{item.name}</Text>
                    <Text style={styles.rowMeta}>
                      {item.primaryMuscle} · {item.category}
                    </Text>
                  </View>
                  <Text style={styles.rowAdd}>+</Text>
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
            />
          </>
        )}
      </BottomSheet>
    );
  },
);

ExercisePicker.displayName = "ExercisePicker";
export default ExercisePicker;

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    sheetBg: { backgroundColor: c.surface },
    handle: { backgroundColor: c.border },
    sheetHeaderRow: {
      paddingHorizontal: 20,
      paddingBottom: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sheetTitle: { fontSize: 18, fontWeight: "700", color: c.textPrimary },
    headerAction: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: c.surfaceElevated,
    },
    headerActionText: {
      fontSize: 13,
      fontWeight: "700",
      color: c.accent,
    },
    searchRow: { paddingHorizontal: 16, paddingBottom: 12 },
    searchInput: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 15,
      color: c.textPrimary,
      borderWidth: 1,
      borderColor: c.border,
    },
    form: {
      paddingHorizontal: 16,
      gap: 12,
      paddingTop: 8,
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
      fontSize: 14,
      fontWeight: "600",
    },
    categoryBtnTextActive: {
      color: c.accent,
    },
    createBtn: {
      backgroundColor: c.accent,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    createBtnText: {
      color: c.black,
      fontSize: 14,
      fontWeight: "700",
    },
    listContent: { paddingBottom: 40 },
    createRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    createRowPlus: { fontSize: 16, color: c.accent, fontWeight: "700" },
    createRowText: { fontSize: 14, color: c.accent, fontWeight: "700" },
    emptyCreate: {
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    emptyCreateText: { fontSize: 13, color: c.textSecondary },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: 20,
    },
    rowLeft: { flex: 1 },
    rowName: {
      fontSize: 15,
      fontWeight: "600",
      color: c.textPrimary,
      marginBottom: 2,
    },
    rowMeta: { fontSize: 12, color: c.textSecondary },
    rowAdd: {
      fontSize: 24,
      color: c.accent,
      fontWeight: "300",
      marginLeft: 12,
    },
    separator: { height: 1, backgroundColor: c.borderSubtle, marginLeft: 20 },
  });
