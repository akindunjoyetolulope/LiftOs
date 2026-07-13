import { useCallback, useMemo, useRef, useState } from "react";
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
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth";
import { apiRequest } from "@/lib/api";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";

function SettingsRow({
  icon,
  label,
  value,
  onPress,
  danger,
}: {
  icon: string;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={styles.settingsRow}
    >
      <View style={styles.settingsLeft}>
        <Text style={styles.settingsIcon}>{icon}</Text>
        <Text style={[styles.settingsLabel, danger && styles.dangerText]}>
          {label}
        </Text>
      </View>
      <View style={styles.settingsRight}>
        {value && <Text style={styles.settingsValue}>{value}</Text>}
        <Text style={styles.chevron}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

type ApiGoal = "strength" | "hypertrophy" | "cut";
type ApiExperience = "beginner" | "intermediate" | "advanced";
type ApiEquipment = "full-gym" | "home-weights" | "bodyweight" | "minimal";
type ApiFrequency = "2-3" | "4" | "5" | "6+";
type TrainingField = "goal" | "experience" | "equipment" | "frequency";

type TrainingOption = {
  label: string;
  value: ApiGoal | ApiExperience | ApiEquipment | ApiFrequency;
};

const trainingOptions: Record<TrainingField, TrainingOption[]> = {
  goal: [
    { label: "Strength", value: "strength" },
    { label: "Hypertrophy", value: "hypertrophy" },
    { label: "Cut", value: "cut" },
  ],
  experience: [
    { label: "Beginner", value: "beginner" },
    { label: "Intermediate", value: "intermediate" },
    { label: "Advanced", value: "advanced" },
  ],
  equipment: [
    { label: "Full Gym", value: "full-gym" },
    { label: "Home Weights", value: "home-weights" },
    { label: "Bodyweight", value: "bodyweight" },
    { label: "Minimal", value: "minimal" },
  ],
  frequency: [
    { label: "2-3 days/week", value: "2-3" },
    { label: "4 days/week", value: "4" },
    { label: "5 days/week", value: "5" },
    { label: "6+ days/week", value: "6+" },
  ],
};

const goalFromEnum: Record<string, ApiGoal> = {
  STRENGTH: "strength",
  HYPERTROPHY: "hypertrophy",
  CUT: "cut",
};
const experienceFromEnum: Record<string, ApiExperience> = {
  BEGINNER: "beginner",
  INTERMEDIATE: "intermediate",
  ADVANCED: "advanced",
};
const equipmentFromEnum: Record<string, ApiEquipment> = {
  FULL_GYM: "full-gym",
  HOME_WEIGHTS: "home-weights",
  BODYWEIGHT: "bodyweight",
  MINIMAL: "minimal",
};
const frequencyFromEnum: Record<string, ApiFrequency> = {
  TWO_TO_THREE: "2-3",
  FOUR: "4",
  FIVE: "5",
  SIX_PLUS: "6+",
};

export default function ProfileScreen() {
  const queryClient = useQueryClient();
  const { user, accessToken, signOut } = useAuthStore();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [activeTrainingField, setActiveTrainingField] =
    useState<TrainingField | null>(null);
  const trainingSheetRef = useRef<BottomSheetModal>(null);
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
      />
    ),
    [],
  );

  const meQuery = useQuery({
    queryKey: ["me"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<{
        id: string;
        name: string;
        email: string;
        hasCompletedOnboarding: boolean;
        onboarding: {
          goal: string;
          experience: string;
          equipment: string;
          frequency: string;
          injuries: string[];
          weakMuscles: string[];
        } | null;
      }>("/me", { headers: authHeaders }),
  });

  const entitlementQuery = useQuery({
    queryKey: ["me-entitlement"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<{
        active: boolean;
        subscription: {
          planCode: string;
          status: string;
        } | null;
      }>("/me/entitlement", { headers: authHeaders }),
  });

  const streakQuery = useQuery({
    queryKey: ["profile-streak"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<{ currentStreak: number }>("/analytics/streak", {
        headers: authHeaders,
      }),
  });

  const overviewQuery = useQuery({
    queryKey: ["profile-overview-all"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<{ workouts: number }>("/analytics/overview?range=all", {
        headers: authHeaders,
      }),
  });

  const prsQuery = useQuery({
    queryKey: ["profile-prs"],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<Array<{ id: string }>>("/prs", {
        headers: authHeaders,
      }),
  });

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const profileName = meQuery.data?.name ?? user?.name ?? "Athlete";
  const profileEmail = meQuery.data?.email ?? user?.email ?? "";
  const onboarding = meQuery.data?.onboarding;
  const isPro = entitlementQuery.data?.active ?? false;
  const subscriptionValue = isPro
    ? (entitlementQuery.data?.subscription?.planCode ?? "Pro")
    : "Free";
  const workoutsCount = overviewQuery.data?.workouts ?? 0;
  const streakCount = streakQuery.data?.currentStreak ?? 0;
  const prsCount = prsQuery.data?.length ?? 0;

  const initials = profileName
    ? profileName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "LO";

  const formatEnum = (value?: string | null) => {
    if (!value) return "Not set";
    return value
      .toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  };

  const formatFrequency = (value?: string | null) => {
    if (!value) return "Not set";
    const map: Record<string, string> = {
      TWO_TO_THREE: "2-3 days/week",
      FOUR: "4 days/week",
      FIVE: "5 days/week",
      SIX_PLUS: "6+ days/week",
    };
    return map[value] ?? formatEnum(value);
  };

  const saveTrainingFieldMutation = useMutation({
    mutationFn: async (payload: {
      field: TrainingField;
      value: ApiGoal | ApiExperience | ApiEquipment | ApiFrequency;
    }) => {
      if (!onboarding)
        throw new Error("Complete onboarding before editing training settings");

      const body = {
        goal: goalFromEnum[onboarding.goal],
        experience: experienceFromEnum[onboarding.experience],
        equipment: equipmentFromEnum[onboarding.equipment],
        frequency: frequencyFromEnum[onboarding.frequency],
        injuries: onboarding.injuries ?? [],
        weakMuscles: onboarding.weakMuscles ?? [],
      };

      if (
        !body.goal ||
        !body.experience ||
        !body.equipment ||
        !body.frequency
      ) {
        throw new Error("Training settings are incomplete");
      }

      if (payload.field === "goal") body.goal = payload.value as ApiGoal;
      if (payload.field === "experience")
        body.experience = payload.value as ApiExperience;
      if (payload.field === "equipment")
        body.equipment = payload.value as ApiEquipment;
      if (payload.field === "frequency")
        body.frequency = payload.value as ApiFrequency;

      await apiRequest("/onboarding", {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(body),
      });

      await apiRequest("/onboarding/generate-plan", {
        method: "POST",
        headers: authHeaders,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({
          queryKey: ["home-training-plan-current"],
        }),
      ]);
      Alert.alert("Updated", "Training settings saved.");
    },
    onError: (error) => {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update training settings";
      Alert.alert("Update failed", message);
    },
  });

  const openTrainingPicker = (field: TrainingField) => {
    setActiveTrainingField(field);
    trainingSheetRef.current?.present();
  };

  const handlePickTrainingOption = async (value: TrainingOption["value"]) => {
    if (!activeTrainingField) return;
    trainingSheetRef.current?.dismiss();
    await saveTrainingFieldMutation.mutateAsync({
      field: activeTrainingField,
      value,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle}>Profile</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{profileName}</Text>
            <Text style={styles.profileEmail}>{profileEmail}</Text>
          </View>
          <View style={styles.premiumBadge}>
            <Text style={styles.premiumText}>{isPro ? "PRO" : "FREE"}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.profileStat}>
            <Text style={styles.profileStatVal}>{workoutsCount}</Text>
            <Text style={styles.profileStatLbl}>Workouts</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.profileStat}>
            <Text style={styles.profileStatVal}>{streakCount}</Text>
            <Text style={styles.profileStatLbl}>Day Streak</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.profileStat}>
            <Text style={styles.profileStatVal}>{prsCount}</Text>
            <Text style={styles.profileStatLbl}>PRs</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>TRAINING</Text>
          <View style={styles.settingsGroup}>
            <SettingsRow
              icon="🎯"
              label="Training Goal"
              value={formatEnum(onboarding?.goal)}
              onPress={() => openTrainingPicker("goal")}
            />
            <View style={styles.rowDivider} />
            <SettingsRow
              icon="⚡"
              label="Experience"
              value={formatEnum(onboarding?.experience)}
              onPress={() => openTrainingPicker("experience")}
            />
            <View style={styles.rowDivider} />
            <SettingsRow
              icon="🏟️"
              label="Equipment"
              value={formatEnum(onboarding?.equipment)}
              onPress={() => openTrainingPicker("equipment")}
            />
            <View style={styles.rowDivider} />
            <SettingsRow
              icon="📅"
              label="Frequency"
              value={formatFrequency(onboarding?.frequency)}
              onPress={() => openTrainingPicker("frequency")}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>APPEARANCE</Text>
          <View style={styles.settingsGroup}>
            <SettingsRow
              icon={isDark ? "🌙" : "☀️"}
              label="Theme"
              value={isDark ? "Dark" : "Light"}
              onPress={toggleTheme}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <View style={styles.settingsGroup}>
            <SettingsRow icon="👤" label="Edit Profile" />
            <View style={styles.rowDivider} />
            <SettingsRow
              icon="🏋️"
              label="Custom Exercises"
              onPress={() => router.push("/custom-exercises")}
            />
            <View style={styles.rowDivider} />
            <SettingsRow icon="🔔" label="Notifications" />
            <View style={styles.rowDivider} />
            <SettingsRow icon="🔒" label="Privacy & Security" />
            <View style={styles.rowDivider} />
            <SettingsRow
              icon="💳"
              label="Subscription"
              value={subscriptionValue}
              onPress={() => router.push("/paywall")}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SUPPORT</Text>
          <View style={styles.settingsGroup}>
            <SettingsRow icon="❓" label="Help & FAQ" />
            <View style={styles.rowDivider} />
            <SettingsRow icon="📧" label="Contact Support" />
            <View style={styles.rowDivider} />
            <SettingsRow icon="⭐" label="Rate LiftOS" />
          </View>
        </View>

        <View style={styles.settingsGroup}>
          <SettingsRow
            icon="🚪"
            label="Sign Out"
            onPress={handleSignOut}
            danger
          />
        </View>

        <Text style={styles.version}>LiftOS v1.0.0</Text>
      </ScrollView>

      <BottomSheetModal
        ref={trainingSheetRef}
        snapPoints={["38%"]}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.surface }}
        handleIndicatorStyle={{ backgroundColor: colors.border, width: 36 }}
      >
        <BottomSheetView style={{ paddingBottom: 20 }}>
          <Text style={styles.trainingSheetTitle}>
            {activeTrainingField === "goal"
              ? "Select Training Goal"
              : activeTrainingField === "experience"
                ? "Select Experience"
                : activeTrainingField === "equipment"
                  ? "Select Equipment"
                  : "Select Frequency"}
          </Text>
          <View style={styles.trainingSheetDivider} />
          {(activeTrainingField
            ? trainingOptions[activeTrainingField]
            : []
          ).map((option) => (
            <TouchableOpacity
              key={String(option.value)}
              style={styles.trainingOptionRow}
              activeOpacity={0.75}
              disabled={saveTrainingFieldMutation.isPending}
              onPress={() => handlePickTrainingOption(option.value)}
            >
              <Text style={styles.trainingOptionLabel}>{option.label}</Text>
            </TouchableOpacity>
          ))}
        </BottomSheetView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scroll: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 40,
      gap: 20,
    },
    screenTitle: { fontSize: 28, fontWeight: "800", color: c.textPrimary },
    profileCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: c.border,
      gap: 16,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontSize: 20, fontWeight: "800", color: c.black },
    profileInfo: { flex: 1 },
    profileName: {
      fontSize: 18,
      fontWeight: "700",
      color: c.textPrimary,
      marginBottom: 3,
    },
    profileEmail: { fontSize: 13, color: c.textSecondary },
    premiumBadge: {
      backgroundColor: c.pr,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    premiumText: {
      fontSize: 11,
      fontWeight: "800",
      color: c.black,
      letterSpacing: 0.5,
    },
    statsRow: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: "space-around",
      alignItems: "center",
    },
    profileStat: { alignItems: "center" },
    profileStatVal: {
      fontSize: 24,
      fontWeight: "800",
      color: c.textPrimary,
      marginBottom: 3,
    },
    profileStatLbl: { fontSize: 12, color: c.textSecondary },
    statDivider: { width: 1, height: 36, backgroundColor: c.border },
    section: { gap: 8 },
    sectionLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: c.textTertiary,
      letterSpacing: 1.5,
      marginBottom: 4,
      paddingLeft: 4,
    },
    settingsGroup: {
      backgroundColor: c.surface,
      borderRadius: 14,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: c.border,
    },
    settingsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    settingsLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
    settingsIcon: { fontSize: 18 },
    settingsLabel: { fontSize: 15, color: c.textPrimary, fontWeight: "500" },
    dangerText: { color: c.danger },
    settingsRight: { flexDirection: "row", alignItems: "center", gap: 6 },
    settingsValue: { fontSize: 14, color: c.textSecondary },
    chevron: { fontSize: 20, color: c.textTertiary },
    rowDivider: { height: 1, backgroundColor: c.borderSubtle, marginLeft: 48 },
    version: {
      fontSize: 13,
      color: c.textTertiary,
      textAlign: "center",
      marginTop: 8,
    },
    trainingSheetTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: c.textPrimary,
      textAlign: "center",
      paddingHorizontal: 20,
      paddingTop: 2,
      paddingBottom: 14,
    },
    trainingSheetDivider: {
      height: 1,
      backgroundColor: c.borderSubtle,
      marginBottom: 4,
    },
    trainingOptionRow: {
      paddingHorizontal: 24,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: c.borderSubtle,
    },
    trainingOptionLabel: {
      fontSize: 16,
      fontWeight: "500",
      color: c.textPrimary,
    },
  });
