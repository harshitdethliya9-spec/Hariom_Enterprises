import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LabeledInput, PrimaryButton, SegmentedControl } from '@/components/ui';
import { useSite } from '@/context/SiteContext';
import { COLORS } from '@/theme/colors';

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthScreen() {
  const {
    supabaseConfigured,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useSite();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      const res = await sendPasswordReset(trimmedEmail);
      setBusy(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setInfoMsg('Password reset link sent. Please check your email inbox.');
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your name.');
        return;
      }
      if (!phone.trim()) {
        setErrorMsg('Please enter your mobile number.');
        return;
      }
      setBusy(true);
      const res = await signUpWithEmail({
        fullName,
        phone,
        email: trimmedEmail,
        password,
      });
      setBusy(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.needsEmailConfirmation) {
        setInfoMsg(
          'Account created! Please open the verification link sent to your email, then come back and Sign In.'
        );
        setMode('signin');
      }
      return;
    }

    setBusy(true);
    const res = await signInWithEmail(trimmedEmail, password);
    setBusy(false);
    if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandBox}>
            <View style={styles.logoBadge}>
              <Ionicons name="construct" size={30} color={COLORS.navy} />
            </View>
            <Text style={styles.brandTitle}>Hariom Site Manager</Text>
            <Text style={styles.brandSub}>
              Cloud-synced construction logbook. Sign in from any phone to access your sites,
              attendance, pipe meters, JCB logs & cashbook.
            </Text>
          </View>

          {!supabaseConfigured ? (
            <View style={styles.card}>
              <View style={styles.warnHeader}>
                <Ionicons name="cloud-offline-outline" size={22} color={COLORS.amber} />
                <Text style={styles.warnTitle}>Cloud Backend Setup Required</Text>
              </View>
              <Text style={styles.warnBody}>
                Supabase URL and Publishable Key are not configured yet. Run{' '}
                <Text style={styles.codeText}>eas integrations:supabase:connect</Text> or set{' '}
                <Text style={styles.codeText}>EXPO_PUBLIC_SUPABASE_URL</Text> and{' '}
                <Text style={styles.codeText}>EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Text> in{' '}
                <Text style={styles.codeText}>.env.local</Text>.
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              {mode !== 'reset' ? (
                <SegmentedControl
                  value={mode}
                  onChange={(v) => switchMode(v)}
                  options={[
                    { label: 'Sign In', value: 'signin' },
                    { label: 'Create Account', value: 'signup' },
                  ]}
                />
              ) : (
                <View style={styles.resetHeader}>
                  <Text style={styles.resetTitle}>Reset Password</Text>
                  <Pressable onPress={() => switchMode('signin')}>
                    <Text style={styles.linkText}>Back to Sign In</Text>
                  </Pressable>
                </View>
              )}

              {mode === 'signup' ? (
                <>
                  <LabeledInput
                    label="Full Name *"
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="e.g., Harshit Dethliya"
                    autoCapitalize="words"
                  />
                  <LabeledInput
                    label="Mobile Number *"
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="e.g., 9876543210"
                    keyboardType="phone-pad"
                  />
                </>
              ) : null}

              <LabeledInput
                label="Email Address *"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />

              {mode !== 'reset' ? (
                <View style={styles.fieldWrap}>
                  <Text style={styles.inputLabel}>Password *</Text>
                  <View style={styles.passRow}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Minimum 6 characters"
                      placeholderTextColor={COLORS.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      style={styles.passInput}
                    />
                    <Pressable
                      onPress={() => setShowPassword((s) => !s)}
                      hitSlop={10}
                      style={styles.eyeBtn}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={COLORS.textSecondary}
                      />
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color={COLORS.red} />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {infoMsg ? (
                <View style={styles.infoBox}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
                  <Text style={styles.infoText}>{infoMsg}</Text>
                </View>
              ) : null}

              <PrimaryButton
                label={
                  busy
                    ? 'Please wait...'
                    : mode === 'signin'
                    ? 'Sign In & Sync Data'
                    : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Email'
                }
                icon={
                  mode === 'signin'
                    ? 'log-in-outline'
                    : mode === 'signup'
                    ? 'person-add-outline'
                    : 'mail-outline'
                }
                disabled={busy}
                onPress={handleSubmit}
              />

              {busy ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.amber}
                  style={{ marginTop: 10 }}
                />
              ) : null}

              {mode === 'signin' ? (
                <Pressable onPress={() => switchMode('reset')} style={styles.forgotBtn}>
                  <Text style={styles.linkText}>Forgot Password?</Text>
                </Pressable>
              ) : null}
            </View>
          )}

          <View style={styles.featureStrip}>
            <View style={styles.featureItem}>
              <Ionicons name="cloud-done-outline" size={16} color="#FBBF24" />
              <Text style={styles.featureText}>Auto Cloud Backup</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="wifi-outline" size={16} color="#FBBF24" />
              <Text style={styles.featureText}>Works Offline on Site</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="phone-portrait-outline" size={16} color="#FBBF24" />
              <Text style={styles.featureText}>Multi-Device Sync</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 18,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: COLORS.white,
  },
  brandSub: {
    fontSize: 13,
    color: '#CBD5E1',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  fieldWrap: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  passRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
  },
  passInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  eyeBtn: {
    paddingHorizontal: 12,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.redBg,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.red,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.greenBg,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.green,
  },
  forgotBtn: {
    alignItems: 'center',
    marginTop: 14,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.blue,
  },
  resetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  resetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  warnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  warnTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  warnBody: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  codeText: {
    fontWeight: '700',
    color: COLORS.navy,
  },
  featureStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 18,
    flexWrap: 'wrap',
    gap: 10,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  featureText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
  },
});
