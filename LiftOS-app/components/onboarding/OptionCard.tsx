import { useMemo } from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import type { ColorScheme } from '@/constants/colors';

interface Props {
  label: string;
  description?: string;
  icon?: string;
  isSelected: boolean;
  onPress: () => void;
}

export function OptionCard({ label, description, icon, isSelected, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.card, isSelected && styles.cardSelected]}
    >
      <View style={styles.left}>
        {icon && <Text style={styles.icon}>{icon}</Text>}
        <View style={styles.textGroup}>
          <Text style={[styles.label, isSelected && styles.labelSelected]}>
            {label}
          </Text>
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
      </View>
      <View style={[styles.check, isSelected && styles.checkSelected]}>
        {isSelected && <Text style={styles.checkMark}>✓</Text>}
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 18,
      paddingHorizontal: 20,
      backgroundColor: c.surface,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.border,
    },
    cardSelected: {
      borderColor: c.accent,
      backgroundColor: c.accentMuted,
    },
    left: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
    icon: { fontSize: 24 },
    textGroup: { flex: 1 },
    label: { fontSize: 16, fontWeight: '600', color: c.textPrimary, marginBottom: 2 },
    labelSelected: { color: c.accent },
    description: { fontSize: 13, color: c.textSecondary, lineHeight: 18 },
    check: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
    },
    checkSelected: { backgroundColor: c.accent, borderColor: c.accent },
    checkMark: { fontSize: 12, color: c.black, fontWeight: '700' },
  });
