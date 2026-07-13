import { useState, useMemo } from 'react';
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
import { loginSchema, type LoginFields } from '@/lib/schemas/auth';
import { apiRequest } from '@/lib/api';
import { useAuthStore, type AuthResponse } from '@/store/auth';

export default function LoginScreen() {
  const [showPassword, setShowPassword] = useState(false);
  const { setSession } = useAuthStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const loginMutation = useMutation({
    mutationFn: (payload: { email: string; password: string }) =>
      apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFields>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const result = await loginMutation.mutateAsync({
        email: data.email,
        password: data.password,
      });
      setSession(result);
      router.replace(
        result.user.hasCompletedOnboarding ? '/(tabs)' : '/(onboarding)/goal'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign in';
      Alert.alert('Sign In Failed', message);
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
        <View style={styles.header}>
          <Text style={styles.wordmark}>LIFTOS</Text>
          <Text style={styles.tagline}>Your performance operating system.</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.title}>Sign In</Text>

          <View style={styles.fields}>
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
                      placeholder="••••••••"
                      secureTextEntry={!showPassword}
                      autoComplete="password"
                      returnKeyType="done"
                      onSubmitEditing={onSubmit}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword((v) => !v)}
                      style={styles.showToggle}
                    >
                      <Text style={styles.showToggleText}>
                        {showPassword ? 'Hide' : 'Show'}
                      </Text>
                    </TouchableOpacity>
                  </TextField>
                )}
              />
              {errors.password && <Text style={styles.errorText}>{errors.password.message}</Text>}
            </View>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/(auth)/forgot-password')}
            style={styles.forgotLink}
          >
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          <Button
            variant="primary"
            size="lg"
            onPress={onSubmit}
            isDisabled={loginMutation.isPending}
            style={styles.signInBtn}
          >
            <Button.Label>
              {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
            </Button.Label>
          </Button>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <Button variant="outline" size="lg" onPress={() => {}} style={styles.socialBtn}>
            <Button.Label>Continue with Google</Button.Label>
          </Button>

          <Button variant="outline" size="lg" onPress={() => {}} style={styles.socialBtn}>
            <Button.Label>Continue with Apple</Button.Label>
          </Button>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to LiftOS? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
            <Text style={styles.footerLink}>Create account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 80, paddingBottom: 40 },
    header: { alignItems: 'center', marginBottom: 48 },
    wordmark: { fontSize: 36, fontWeight: '900', color: c.accent, letterSpacing: 6 },
    tagline: { fontSize: 14, color: c.textSecondary, marginTop: 8, letterSpacing: 0.5 },
    form: { flex: 1 },
    title: { fontSize: 28, fontWeight: '700', color: c.textPrimary, marginBottom: 32 },
    fields: { gap: 20, marginBottom: 12 },
    errorText: { color: c.danger, fontSize: 12, marginTop: 4, marginLeft: 2 },
    showToggle: { position: 'absolute', right: 16, top: 36 },
    showToggleText: { color: c.textSecondary, fontSize: 14 },
    forgotLink: { alignSelf: 'flex-end', marginBottom: 28, marginTop: 4 },
    forgotText: { color: c.accent, fontSize: 14, fontWeight: '500' },
    signInBtn: { marginBottom: 24, backgroundColor: c.accent },
    dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 12 },
    dividerLine: { flex: 1, height: 1, backgroundColor: c.border },
    dividerText: { color: c.textSecondary, fontSize: 13 },
    socialBtn: { marginBottom: 12 },
    footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
    footerText: { color: c.textSecondary, fontSize: 15 },
    footerLink: { color: c.accent, fontSize: 15, fontWeight: '600' },
  });
