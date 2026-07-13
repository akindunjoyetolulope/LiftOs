import { useMemo } from "react";
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";
import { purchaseProFromCurrentOffering, restoreRevenueCatPurchases } from "@/lib/revenuecat";
import { apiRequest } from "@/lib/api";
import { useAuthStore } from "@/store/auth";

function PlanRow({
  feature,
  free,
  pro,
}: {
  feature: string;
  free: string;
  pro: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.row}>
      <Text style={styles.rowFeature}>{feature}</Text>
      <Text style={styles.rowCell}>{free}</Text>
      <Text style={[styles.rowCell, styles.rowCellPro]}>{pro}</Text>
    </View>
  );
}

export default function PaywallScreen() {
  const queryClient = useQueryClient();
  const { accessToken } = useAuthStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const waitForProEntitlement = async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const entitlement = await apiRequest<{
        active: boolean;
      }>("/me/entitlement", {
        headers: authHeaders,
      });
      if (entitlement.active) return true;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    return false;
  };

  const refreshEntitlementQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["me-entitlement"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-streak"] }),
      queryClient.invalidateQueries({ queryKey: ["home-weekly-overview"] }),
      queryClient.invalidateQueries({ queryKey: ["home-prs"] }),
      queryClient.invalidateQueries({ queryKey: ["home-training-plan-current"] }),
      queryClient.invalidateQueries({ queryKey: ["workout-routines"] }),
      queryClient.invalidateQueries({ queryKey: ["workout-history"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-muscle-balance"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-strength-growth"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-prs"] }),
    ]);
  };

  const purchaseMutation = useMutation({
    mutationFn: async () => {
      const activeInSDK = await purchaseProFromCurrentOffering();
      if (!activeInSDK) {
        throw new Error("Purchase completed but Pro entitlement is not active yet");
      }
      return waitForProEntitlement();
    },
    onSuccess: async (isActive) => {
      await refreshEntitlementQueries();
      if (isActive) {
        Alert.alert("Pro Activated", "Your Pro access is now active.");
        router.replace("/(tabs)");
      } else {
        Alert.alert(
          "Purchase received",
          "We are waiting for subscription sync. Pull to refresh in a moment.",
        );
      }
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Purchase failed";
      Alert.alert("Purchase Error", message);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async () => {
      const activeInSDK = await restoreRevenueCatPurchases();
      if (!activeInSDK) return false;
      return waitForProEntitlement();
    },
    onSuccess: async (isActive) => {
      await refreshEntitlementQueries();
      if (isActive) {
        Alert.alert("Restored", "Your Pro subscription has been restored.");
        router.replace("/(tabs)");
      } else {
        Alert.alert(
          "No active Pro found",
          "No active subscription was restored for this account.",
        );
      }
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Restore failed";
      Alert.alert("Restore Error", message);
    },
  });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.75}
          onPress={() => router.back()}
        >
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Upgrade to LiftOS Pro</Text>
        <Text style={styles.subtitle}>
          Unlock advanced analytics, routine tools, and premium training workflow.
        </Text>

        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>Pro Plan</Text>
          <Text style={styles.priceValue}>Monthly / Yearly</Text>
          <Text style={styles.priceSub}>Billing integration coming next (App Store / Play Store).</Text>
        </View>

        <View style={styles.table}>
          <View style={styles.headerRow}>
            <Text style={styles.headerFeature}>Feature</Text>
            <Text style={styles.headerCell}>Free</Text>
            <Text style={[styles.headerCell, styles.headerCellPro]}>Pro</Text>
          </View>
          <PlanRow feature="Workout Logging" free="Basic" pro="Full" />
          <PlanRow feature="Routines" free="Limited" pro="Unlimited" />
          <PlanRow feature="Analytics" free="Locked" pro="Full" />
          <PlanRow feature="PR Tracking" free="Locked" pro="Included" />
          <PlanRow feature="Plan Suggestions" free="Locked" pro="Included" />
          <PlanRow feature="Routine Share/Import" free="Locked" pro="Included" />
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.8}
          onPress={() => purchaseMutation.mutate()}
          disabled={purchaseMutation.isPending || restoreMutation.isPending}
        >
          <Text style={styles.primaryBtnText}>
            {purchaseMutation.isPending ? "Processing..." : "Upgrade to Pro"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.restoreBtn}
          activeOpacity={0.8}
          onPress={() => restoreMutation.mutate()}
          disabled={purchaseMutation.isPending || restoreMutation.isPending}
        >
          <Text style={styles.restoreBtnText}>
            {restoreMutation.isPending ? "Restoring..." : "Restore Purchases"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.8}
          onPress={() => router.push("/(tabs)")}
        >
          <Text style={styles.secondaryBtnText}>Continue on Free</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 14 },
    backBtn: { alignSelf: "flex-start", paddingVertical: 4 },
    backBtnText: { color: c.textSecondary, fontSize: 15, fontWeight: "600" },
    title: { fontSize: 30, fontWeight: "800", color: c.textPrimary },
    subtitle: { fontSize: 14, color: c.textSecondary, lineHeight: 20 },
    priceCard: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      gap: 4,
    },
    priceLabel: { fontSize: 13, color: c.textSecondary, fontWeight: "600" },
    priceValue: { fontSize: 24, color: c.textPrimary, fontWeight: "800" },
    priceSub: { fontSize: 12, color: c.textTertiary },
    table: {
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    headerRow: {
      flexDirection: "row",
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: c.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    headerFeature: { flex: 1.5, color: c.textSecondary, fontWeight: "700", fontSize: 12 },
    headerCell: { flex: 1, textAlign: "center", color: c.textSecondary, fontWeight: "700", fontSize: 12 },
    headerCellPro: { color: c.accent },
    row: {
      flexDirection: "row",
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: c.borderSubtle,
      alignItems: "center",
    },
    rowFeature: { flex: 1.5, color: c.textPrimary, fontSize: 13, fontWeight: "600" },
    rowCell: { flex: 1, textAlign: "center", color: c.textSecondary, fontSize: 12 },
    rowCellPro: { color: c.accent, fontWeight: "700" },
    primaryBtn: {
      backgroundColor: c.accent,
      borderRadius: 12,
      alignItems: "center",
      paddingVertical: 13,
      marginTop: 4,
    },
    primaryBtnText: { color: c.black, fontSize: 15, fontWeight: "800" },
    restoreBtn: {
      backgroundColor: c.surface,
      borderRadius: 12,
      alignItems: "center",
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    restoreBtnText: { color: c.textPrimary, fontSize: 14, fontWeight: "700" },
    secondaryBtn: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 12,
      alignItems: "center",
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    secondaryBtnText: { color: c.textSecondary, fontSize: 14, fontWeight: "700" },
  });
