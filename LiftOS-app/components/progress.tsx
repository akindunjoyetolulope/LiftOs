import { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from 'heroui-native/button';
import { useTheme } from '@/contexts/ThemeContext';
import type { ColorScheme } from '@/constants/colors';

const BODY_WEIGHT_DATA = [
  { week: 'W1', kg: 88.5 },
  { week: 'W2', kg: 88.1 },
  { week: 'W3', kg: 87.8 },
  { week: 'W4', kg: 87.4 },
  { week: 'W5', kg: 87.6 },
  { week: 'W6', kg: 87.1 },
  { week: 'W7', kg: 86.8 },
  { week: 'W8', kg: 86.5 },
];

const MEASUREMENTS = [
  { label: 'Chest', value: '104 cm', change: '+1.5 cm' },
  { label: 'Waist', value: '82 cm', change: '-2 cm' },
  { label: 'Hips', value: '97 cm', change: '-1 cm' },
  { label: 'Arms', value: '38 cm', change: '+0.5 cm' },
  { label: 'Thighs', value: '60 cm', change: '+1 cm' },
];

const MAX_KG = Math.max(...BODY_WEIGHT_DATA.map((d) => d.kg));
const MIN_KG = Math.min(...BODY_WEIGHT_DATA.map((d) => d.kg));
const RANGE = MAX_KG - MIN_KG || 1;

export default function ProgressScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle}>Progress</Text>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Body Weight</Text>
              <Text style={styles.bigWeight}>86.5 kg</Text>
              <Text style={styles.weightChange}>▼ 2 kg in 8 weeks</Text>
            </View>
            <Button variant="outline" size="sm" onPress={() => {}}>
              <Button.Label>+ Log</Button.Label>
            </Button>
          </View>

          <View style={styles.miniChart}>
            {BODY_WEIGHT_DATA.map((d, i) => {
              const barHeight = 40 + ((d.kg - MIN_KG) / RANGE) * 50;
              const isLast = i === BODY_WEIGHT_DATA.length - 1;
              return (
                <View key={d.week} style={styles.miniBarCol}>
                  <View style={[styles.miniBar, { height: barHeight }, isLast && styles.miniBarAccent]} />
                  <Text style={styles.miniBarLabel}>{d.week}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Progress Photos</Text>
            <Button variant="outline" size="sm" onPress={() => {}}>
              <Button.Label>+ Add</Button.Label>
            </Button>
          </View>
          <View style={styles.photoGrid}>
            {['Feb 1', 'Feb 8', 'Feb 15', 'Feb 22'].map((date) => (
              <View key={date} style={styles.photoPlaceholder}>
                <Text style={styles.photoIcon}>📷</Text>
                <Text style={styles.photoDate}>{date}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Measurements</Text>
            <Button variant="outline" size="sm" onPress={() => {}}>
              <Button.Label>+ Log</Button.Label>
            </Button>
          </View>
          <View style={styles.measurementsList}>
            {MEASUREMENTS.map((m) => (
              <View key={m.label} style={styles.measurementRow}>
                <Text style={styles.measurementLabel}>{m.label}</Text>
                <Text style={styles.measurementValue}>{m.value}</Text>
                <Text
                  style={[
                    styles.measurementChange,
                    m.change.startsWith('-') && styles.changeGreen,
                    m.change.startsWith('+') && styles.changeAccent,
                  ]}
                >
                  {m.change}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Body Fat %</Text>
          <View style={styles.bfRow}>
            <View style={styles.bfItem}>
              <Text style={styles.bfLabel}>Start</Text>
              <Text style={styles.bfValue}>18.5%</Text>
            </View>
            <View style={styles.bfArrow}>
              <Text style={styles.bfArrowText}>→</Text>
            </View>
            <View style={styles.bfItem}>
              <Text style={styles.bfLabel}>Current</Text>
              <Text style={[styles.bfValue, { color: colors.accent }]}>16.2%</Text>
            </View>
            <View style={styles.bfChange}>
              <Text style={styles.bfChangeText}>-2.3%</Text>
            </View>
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
    card: { backgroundColor: c.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: c.border, gap: 16 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary, marginBottom: 4 },
    bigWeight: { fontSize: 36, fontWeight: '800', color: c.textPrimary },
    weightChange: { fontSize: 13, color: c.accent },
    miniChart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 100 },
    miniBarCol: { flex: 1, alignItems: 'center', gap: 4 },
    miniBar: { width: '100%', backgroundColor: c.surfaceElevated, borderRadius: 4 },
    miniBarAccent: { backgroundColor: c.accent },
    miniBarLabel: { fontSize: 10, color: c.textTertiary, fontWeight: '500' },
    photoGrid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
    photoPlaceholder: {
      width: '46%',
      aspectRatio: 0.8,
      backgroundColor: c.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    photoIcon: { fontSize: 32 },
    photoDate: { fontSize: 12, color: c.textSecondary },
    measurementsList: { gap: 14 },
    measurementRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    measurementLabel: { flex: 1, fontSize: 14, color: c.textSecondary },
    measurementValue: { fontSize: 15, fontWeight: '600', color: c.textPrimary, marginRight: 16 },
    measurementChange: { fontSize: 13, fontWeight: '600', minWidth: 52, textAlign: 'right' },
    changeGreen: { color: c.accent },
    changeAccent: { color: c.pr },
    bfRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    bfItem: { alignItems: 'center' },
    bfLabel: { fontSize: 12, color: c.textSecondary, marginBottom: 4 },
    bfValue: { fontSize: 24, fontWeight: '800', color: c.textPrimary },
    bfArrow: { flex: 1, alignItems: 'center' },
    bfArrowText: { fontSize: 20, color: c.textTertiary },
    bfChange: { backgroundColor: c.accentMuted, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
    bfChangeText: { fontSize: 14, fontWeight: '700', color: c.accent },
  });
