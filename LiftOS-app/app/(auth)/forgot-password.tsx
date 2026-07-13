import { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "heroui-native/button";
import { TextField } from "heroui-native/text-field";
import { Input } from "heroui-native/input";
import { Label } from "heroui-native/label";
import { useTheme } from "@/contexts/ThemeContext";
import type { ColorScheme } from "@/constants/colors";
import { forgotPasswordSchema, type ForgotPasswordFields } from "@/lib/schemas/auth";

export default function ForgotPasswordScreen() {
  const [sent, setSent] = useState(false);
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFields>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async () => {
    await new Promise((r) => setTimeout(r, 1000));
    setSent(true);
  });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.inner}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        {!sent ? (
          <>
            <View style={styles.headerSection}>
              <Text style={styles.title}>Reset Password</Text>
              <Text style={styles.subtitle}>
                Enter your email and we'll send you a reset link.
              </Text>
            </View>

            <View style={styles.field}>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextField isInvalid={!!errors.email}>
                    <Label>Email</Label>
                    <Input
                      className={`focus:border-[#E5E5E7]`}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="you@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                      returnKeyType="done"
                      onSubmitEditing={onSubmit}
                    />
                  </TextField>
                )}
              />
              {errors.email && <Text style={styles.errorText}>{errors.email.message}</Text>}
            </View>

            <Button
              variant="primary"
              size="lg"
              onPress={onSubmit}
              isDisabled={isSubmitting}
              style={styles.sendBtn}
            >
              <Button.Label>
                {isSubmitting ? "Sending..." : "Send Reset Link"}
              </Button.Label>
            </Button>
          </>
        ) : (
          <View style={styles.successSection}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.successTitle}>Check your email</Text>
            <Text style={styles.successSubtitle}>
              We sent a reset link to{"\n"}
              <Text style={styles.emailHighlight}>{getValues("email")}</Text>
            </Text>
            <Button
              variant="outline"
              size="lg"
              onPress={() => router.replace("/(auth)/login")}
              style={styles.backToLoginBtn}
            >
              <Button.Label>Back to Sign In</Button.Label>
            </Button>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: ColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    inner: { flex: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
    backBtn: { marginBottom: 40 },
    backText: { color: c.textSecondary, fontSize: 16 },
    headerSection: { marginBottom: 36 },
    title: { fontSize: 32, fontWeight: "700", color: c.textPrimary, marginBottom: 12 },
    subtitle: { fontSize: 15, color: c.textSecondary, lineHeight: 22 },
    field: { marginBottom: 28 },
    errorText: { color: c.danger, fontSize: 12, marginTop: 4, marginLeft: 2 },
    sendBtn: { backgroundColor: c.accent },
    successSection: { flex: 1, alignItems: "center", justifyContent: "center" },
    successIcon: { fontSize: 56, color: c.accent, marginBottom: 24 },
    successTitle: { fontSize: 28, fontWeight: "700", color: c.textPrimary, marginBottom: 12 },
    successSubtitle: {
      fontSize: 15,
      color: c.textSecondary,
      textAlign: "center",
      lineHeight: 24,
      marginBottom: 40,
    },
    emailHighlight: { color: c.textPrimary, fontWeight: "600" },
    backToLoginBtn: { width: "100%" },
  });
