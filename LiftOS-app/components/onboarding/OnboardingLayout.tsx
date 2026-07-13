import { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Button } from 'heroui-native/button';
import { useTheme } from '@/contexts/ThemeContext';
import type { ColorScheme } from '@/constants/colors';

interface Props {
  step: number;
  totalSteps: number;
  title: string;
  subtitle?: string;
  onNext: () => void;
  onBack?: () => void;
  nextLabel?: string;
  isNextDisabled?: boolean;
  children: React.ReactNode;
}

export function OnboardingLayout({
  step,
  totalSteps,
  title,
  subtitle,
  onNext,
  onBack,
  nextLabel = 'Continue',
  isNextDisabled = false,
  children,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const progress = step / totalSteps;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` as `${number}%` }]} />
        </View>
        <Text style={styles.stepLabel}>
          {step} of {totalSteps}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        <View style={styles.optionsContainer}>{children}</View>
      </ScrollView>

      <View style={styles.footer}>
        {onBack && (
          <Button variant="ghost" size="lg" onPress={onBack} style={styles.backBtn}>
            <Button.Label>Back</Button.Label>
          </Button>
        )}
        <Button
          variant="primary"
          size="lg"
          onPress={onNext}
          isDisabled={isNextDisabled}
          style={[styles.nextBtn, !onBack && styles.nextBtnFull]}
        >
          <Button.Label>{nextLabel}</Button.Label>
        </Button>
      </View>
    </View>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 8, gap: 8 },
    progressTrack: {
      height: 3,
      backgroundColor: c.border,
      borderRadius: 2,
      overflow: 'hidden',
    },
    progressFill: { height: '100%', backgroundColor: c.accent, borderRadius: 2 },
    stepLabel: { fontSize: 13, color: c.textTertiary, letterSpacing: 0.5 },
    scroll: { flex: 1 },
    scrollContent: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24 },
    title: {
      fontSize: 28,
      fontWeight: '700',
      color: c.textPrimary,
      marginBottom: 10,
      lineHeight: 36,
    },
    subtitle: { fontSize: 15, color: c.textSecondary, marginBottom: 32, lineHeight: 22 },
    optionsContainer: { gap: 12 },
    footer: {
      flexDirection: 'row',
      paddingHorizontal: 24,
      paddingBottom: 40,
      paddingTop: 16,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: c.borderSubtle,
    },
    backBtn: { flex: 1 },
    nextBtn: { flex: 2, backgroundColor: c.accent },
    nextBtnFull: { flex: 1 },
  });
