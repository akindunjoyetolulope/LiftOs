import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import type { ColorScheme } from '@/constants/colors';
import { apiRequest } from '@/lib/api';
import { isPremiumRequiredError } from '@/lib/entitlement';
import { useAuthStore } from '@/store/auth';

type Range = 'week' | 'month' | '3m' | 'all';

type AnalyticsOverview = {
  range: Range;
  workouts: number;
  totalVolume: number;
  totalSets: number;
  totalMinutes: number;
};

type MuscleBalance = {
  muscle: string;
  volume: number;
  percentageOfMax: number;
};

type StrengthGrowth = {
  exercise: string;
  start: number;
  current: number;
  gainPercent: number;
};

type PersonalRecord = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  metricType: string;
  value: number;
  achievedAt: string;
  sessionId: string | null;
};

function VolumeBar({ muscle, volume }: { muscle: string; volume: number }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const barColor =
    volume >= 60 ? colors.accent : volume >= 40 ? colors.pr : colors.danger;
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{muscle}</Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${volume}%` as `${number}%`, backgroundColor: barColor }]} />
      </View>
      <Text style={styles.barValue}>{volume}%</Text>
    </View>
  );
}

export default function AnalyticsScreen() {
  const { accessToken } = useAuthStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [range, setRange] = useState<Range>('month');
  const authHeaders: Record<string, string> = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const overviewQuery = useQuery({
    queryKey: ['analytics-overview', range],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<AnalyticsOverview>(`/analytics/overview?range=${range}`, {
        headers: authHeaders,
      }),
  });

  const muscleBalanceQuery = useQuery({
    queryKey: ['analytics-muscle-balance'],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<MuscleBalance[]>('/analytics/muscle-balance', {
        headers: authHeaders,
      }),
  });

  const strengthGrowthQuery = useQuery({
    queryKey: ['analytics-strength-growth'],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<StrengthGrowth[]>('/analytics/strength-growth', {
        headers: authHeaders,
      }),
  });

  const prsQuery = useQuery({
    queryKey: ['analytics-prs'],
    enabled: !!accessToken,
    queryFn: () =>
      apiRequest<PersonalRecord[]>('/prs', {
        headers: authHeaders,
      }),
  });

  const overview = overviewQuery.data;
  const muscleData = muscleBalanceQuery.data ?? [];
  const strengthGains = strengthGrowthQuery.data ?? [];
  const prCount = prsQuery.data?.length ?? 0;
  const isLoading =
    overviewQuery.isLoading ||
    muscleBalanceQuery.isLoading ||
    strengthGrowthQuery.isLoading ||
    prsQuery.isLoading;
  const hasError =
    overviewQuery.isError ||
    muscleBalanceQuery.isError ||
    strengthGrowthQuery.isError ||
    prsQuery.isError;

  useEffect(() => {
    const errors = [
      overviewQuery.error,
      muscleBalanceQuery.error,
      strengthGrowthQuery.error,
      prsQuery.error,
    ];
    if (errors.some((error) => isPremiumRequiredError(error))) {
      router.push('/paywall');
    }
  }, [
    overviewQuery.error,
    muscleBalanceQuery.error,
    strengthGrowthQuery.error,
    prsQuery.error,
  ]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle}>Analytics</Text>

        <View style={styles.periodRow}>
          {[
            { label: 'Week', value: 'week' as const },
            { label: 'Month', value: 'month' as const },
            { label: '3M', value: '3m' as const },
            { label: 'All', value: 'all' as const },
          ].map((p) => (
            <TouchableOpacity
              key={p.value}
              style={[styles.periodBtn, range === p.value && styles.periodBtnActive]}
              onPress={() => setRange(p.value)}
              activeOpacity={0.8}
            >
              <Text style={[styles.periodText, range === p.value && styles.periodTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isLoading && (
          <View style={styles.card}>
            <Text style={styles.cardSub}>Loading analytics...</Text>
          </View>
        )}

        {hasError && (
          <View style={styles.card}>
            <Text style={[styles.cardSub, { color: colors.danger }]}>
              Failed to load analytics.
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Weekly Volume</Text>
          <Text style={styles.bigStat}>
            {overview ? `${Math.round(overview.totalVolume).toLocaleString()} kg` : '—'}
          </Text>
          <Text style={styles.bigStatSub}>
            {overview ? `${overview.workouts} workouts in range` : '—'}
          </Text>

          <View style={styles.volumeChart}>
            {(overview
              ? [
                  Math.min(100, (overview.totalVolume / 20000) * 100),
                  Math.min(100, (overview.totalSets / 150) * 100),
                  Math.min(100, (overview.totalMinutes / 600) * 100),
                  Math.min(100, (overview.workouts / 10) * 100),
                  Math.min(100, prCount * 8),
                  0,
                  0,
                ]
              : [0, 0, 0, 0, 0, 0, 0]
            ).map((h, i) => (
              <View key={i} style={styles.barCol}>
                <View
                  style={[
                    styles.volumeBar,
                    { height: h * 0.9 || 4 },
                    h === 0 && styles.volumeBarEmpty,
                    i === 4 && styles.volumeBarAccent,
                  ]}
                />
                <Text style={styles.dayLabel}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Muscle Group Balance</Text>
          <Text style={styles.cardSub}>% of optimal weekly volume</Text>
          <View style={styles.barList}>
            {muscleData.length === 0 ? (
              <Text style={styles.cardSub}>No muscle balance data yet.</Text>
            ) : (
              muscleData.map((item) => (
                <VolumeBar
                  key={item.muscle}
                  muscle={item.muscle}
                  volume={item.percentageOfMax}
                />
              ))
            )}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Strength Growth</Text>
          <Text style={styles.cardSub}>Last 12 weeks</Text>
          <View style={styles.gainsList}>
            {strengthGains.length === 0 ? (
              <Text style={styles.cardSub}>No strength growth data yet.</Text>
            ) : (
              strengthGains.map((item) => (
                <View key={item.exercise} style={styles.gainRow}>
                  <View style={styles.gainLeft}>
                    <Text style={styles.gainExercise}>{item.exercise}</Text>
                    <Text style={styles.gainRange}>
                      {item.start.toFixed(1)} kg → {item.current.toFixed(1)} kg
                    </Text>
                  </View>
                  <Text style={styles.gainPercent}>
                    {item.gainPercent >= 0 ? '+' : ''}
                    {item.gainPercent.toFixed(1)}%
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{overview?.workouts ?? 0}</Text>
            <Text style={styles.statLbl}>Workouts</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>
              {overview ? `${Math.round(overview.totalMinutes / 60)}h` : '0h'}
            </Text>
            <Text style={styles.statLbl}>Time Trained</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>
              {overview
                ? `${Math.round(overview.totalVolume / 1000).toLocaleString()}k`
                : '0k'}
            </Text>
            <Text style={styles.statLbl}>Total Volume</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: colors.pr }]}>{prCount}</Text>
            <Text style={styles.statLbl}>PRs Set</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 20 },
    screenTitle: { fontSize: 28, fontWeight: '800', color: c.textPrimary },
    periodRow: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: 10, padding: 4, gap: 4 },
    periodBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
    periodBtnActive: { backgroundColor: c.accent },
    periodText: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    periodTextActive: { color: c.black },
    card: { backgroundColor: c.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: c.border, gap: 12 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
    cardSub: { fontSize: 12, color: c.textSecondary, marginTop: -8 },
    bigStat: { fontSize: 36, fontWeight: '800', color: c.textPrimary },
    bigStatSub: { fontSize: 14, color: c.accent, marginTop: -8 },
    volumeChart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 90, marginTop: 8 },
    barCol: { flex: 1, alignItems: 'center', gap: 6 },
    volumeBar: { width: 26, backgroundColor: c.surfaceElevated, borderRadius: 6 },
    volumeBarAccent: { backgroundColor: c.accent },
    volumeBarEmpty: { backgroundColor: c.borderSubtle, opacity: 0.5 },
    dayLabel: { fontSize: 11, color: c.textTertiary, fontWeight: '600' },
    barList: { gap: 12 },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    barLabel: { width: 72, fontSize: 13, color: c.textSecondary, fontWeight: '500' },
    barTrack: { flex: 1, height: 8, backgroundColor: c.surfaceElevated, borderRadius: 4, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 4 },
    barValue: { width: 36, fontSize: 12, color: c.textSecondary, textAlign: 'right', fontWeight: '600' },
    gainsList: { gap: 14 },
    gainRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    gainLeft: { gap: 2 },
    gainExercise: { fontSize: 15, fontWeight: '600', color: c.textPrimary },
    gainRange: { fontSize: 12, color: c.textSecondary },
    gainPercent: { fontSize: 18, fontWeight: '700', color: c.accent },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    statBox: {
      flex: 1,
      minWidth: '45%',
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
    },
    statVal: { fontSize: 28, fontWeight: '800', color: c.textPrimary, marginBottom: 4 },
    statLbl: { fontSize: 12, color: c.textSecondary },
  });
