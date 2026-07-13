import { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Button } from 'heroui-native/button';
import { TextField } from 'heroui-native/text-field';
import { Input } from 'heroui-native/input';
import { Label } from 'heroui-native/label';
import { useTheme } from '@/contexts/ThemeContext';
import type { ColorScheme } from '@/constants/colors';
import { registerSchema, type RegisterFields } from '@/lib/schemas/auth';
import { apiRequest } from '@/lib/api';
import { useAuthStore, type AuthResponse } from '@/store/auth';

export default function RegisterScreen() {
  const { setSession } = useAuthStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const registerMutation = useMutation({
    mutationFn: (payload: { name: string; email: string; password: string }) =>
      apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFields>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const result = await registerMutation.mutateAsync({
        name: data.name,
        email: data.email,
        password: data.password,
      });
      setSession(result);
      router.replace('/(onboarding)/goal');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to create account';
      Alert.alert('Sign Up Failed', message);
    }
  });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.headerSection}>
          <Text style={styles.logoText}>LIFTOS</Text>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Start your performance journey today.</Text>
        </View>

        <View style={styles.fields}>
          <View>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField isInvalid={!!errors.name}>
                  <Label>Full Name</Label>
                  <Input
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="John Smith"
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="next"
                  />
                </TextField>
              )}
            />
            {errors.name && <Text style={styles.errorText}>{errors.name.message}</Text>}
          </View>

          <View>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField isInvalid={!!errors.email}>
                  <Label>Email</Label>
                  <Input
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    returnKeyType="next"
                  />
                </TextField>
              )}
            />
            {errors.email && <Text style={styles.errorText}>{errors.email.message}</Text>}
          </View>

          <View>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField isInvalid={!!errors.password}>
                  <Label>Password</Label>
                  <Input
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Min. 8 characters"
                    secureTextEntry
                    autoComplete="new-password"
                    returnKeyType="next"
                  />
                </TextField>
              )}
            />
            {errors.password && <Text style={styles.errorText}>{errors.password.message}</Text>}
          </View>

          <View>
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField isInvalid={!!errors.confirmPassword}>
                  <Label>Confirm Password</Label>
                  <Input
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Re-enter password"
                    secureTextEntry
                    returnKeyType="done"
                    onSubmitEditing={onSubmit}
                  />
                </TextField>
              )}
            />
            {errors.confirmPassword && (
              <Text style={styles.errorText}>{errors.confirmPassword.message}</Text>
            )}
          </View>
        </View>

        <Button
          variant="primary"
          size="lg"
          onPress={onSubmit}
          isDisabled={registerMutation.isPending}
          style={styles.createBtn}
        >
          <Button.Label>
            {registerMutation.isPending ? 'Creating account...' : 'Create Account'}
          </Button.Label>
        </Button>

        <Text style={styles.terms}>
          By creating an account, you agree to our{' '}
          <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
          <Text style={styles.termsLink}>Privacy Policy</Text>.
        </Text>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
            <Text style={styles.footerLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
    backBtn: { marginBottom: 24 },
    backText: { color: c.textSecondary, fontSize: 16 },
    headerSection: { marginBottom: 36 },
    logoText: {
      fontSize: 20,
      fontWeight: '900',
      color: c.accent,
      letterSpacing: 4,
      marginBottom: 16,
    },
    title: { fontSize: 32, fontWeight: '700', color: c.textPrimary, marginBottom: 8 },
    subtitle: { fontSize: 15, color: c.textSecondary },
    fields: { gap: 20, marginBottom: 32 },
    errorText: { color: c.danger, fontSize: 12, marginTop: 4, marginLeft: 2 },
    createBtn: { marginBottom: 20, backgroundColor: c.accent },
    terms: {
      fontSize: 13,
      color: c.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 32,
    },
    termsLink: { color: c.accent, fontWeight: '500' },
    footer: { flexDirection: 'row', justifyContent: 'center' },
    footerText: { color: c.textSecondary, fontSize: 15 },
    footerLink: { color: c.accent, fontSize: 15, fontWeight: '600' },
  });
