import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AFFIN_THEME } from '../src/constants/theme';
import { useApp } from '../src/context/AppContext';

export default function AuthModalScreen() {
  const router = useRouter();
  const { signInWithEmail, registerWithEmail, isFirebaseConfigured } = useApp();

  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [role, setRole] = useState<'customer' | 'seller'>('customer');
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Check Inputs', 'Enter a valid email address and password (6+ characters).');
      return;
    }
    if (mode === 'register' && displayName.trim().length < 2) {
      Alert.alert('Full Name Required', 'Please enter your full name.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await registerWithEmail({
          displayName,
          email,
          password,
          phoneNumber,
          role,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert(
        mode === 'signin' ? 'Sign In Failed' : 'Registration Failed',
        error instanceof Error ? error.message : 'Unable to complete authentication.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-affin-canvas"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-5">
          <Text className="text-xl font-extrabold text-affin-teal">
            Affin Connect
          </Text>
          <Text className="text-xs text-affin-muted mt-1">
            Hawassa, Sidama · Verified Local Marketplace
          </Text>

          {!isFirebaseConfigured && (
            <View className="mt-4 rounded-xl bg-affin-honeyTint p-3">
              <Text className="text-xs text-affin-ink">
                Configure EXPO_PUBLIC_FIREBASE_* values in mobile/.env to enable live Firebase sign-in.
              </Text>
            </View>
          )}

          {/* Mode Toggle */}
          <View className="flex-row bg-affin-canvas rounded-xl p-1 border border-affin-border mt-5">
            {(['signin', 'register'] as const).map((tab) => (
              <Pressable
                key={tab}
                onPress={() => setMode(tab)}
                className={`flex-1 min-h-[40px] rounded-lg items-center justify-center ${
                  mode === tab ? 'bg-affin-surface' : ''
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    mode === tab ? 'text-affin-teal' : 'text-affin-muted'
                  }`}
                >
                  {tab === 'signin' ? 'Sign In' : 'Create Account'}
                </Text>
              </Pressable>
            ))}
          </View>

          {mode === 'register' && (
            <>
              <Text className="text-xs font-bold text-affin-muted mt-4 mb-1.5">
                Account Type
              </Text>
              <View className="flex-row gap-2">
                {(['customer', 'seller'] as const).map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => setRole(r)}
                    className={`flex-1 min-h-[44px] rounded-xl items-center justify-center border ${
                      role === r
                        ? 'bg-affin-mintTint border-affin-emerald'
                        : 'bg-affin-canvas border-affin-border'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold capitalize ${
                        role === r ? 'text-affin-teal' : 'text-affin-ink'
                      }`}
                    >
                      {r === 'seller' ? 'Merchant / Seller' : 'Customer'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text className="text-xs font-bold text-affin-muted mt-4 mb-1.5">
                Full Name
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="e.g. Selamawit Bekele"
                placeholderTextColor={AFFIN_THEME.muted}
                className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
              />

              <Text className="text-xs font-bold text-affin-muted mt-3.5 mb-1.5">
                Mobile Phone (Ethiopian / International)
              </Text>
              <TextInput
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="0911 234 567 or +251911234567"
                placeholderTextColor={AFFIN_THEME.muted}
                keyboardType="phone-pad"
                className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
              />
            </>
          )}

          <Text className="text-xs font-bold text-affin-muted mt-4 mb-1.5">
            Email Address
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={AFFIN_THEME.muted}
            autoCapitalize="none"
            keyboardType="email-address"
            className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
          />

          <Text className="text-xs font-bold text-affin-muted mt-3.5 mb-1.5">
            Password
          </Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            placeholderTextColor={AFFIN_THEME.muted}
            secureTextEntry
            className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
          />

          <Pressable
            onPress={handleSubmit}
            disabled={busy}
            className="mt-6 min-h-[50px] rounded-xl bg-affin-teal items-center justify-center"
            accessibilityRole="button"
          >
            {busy ? (
              <ActivityIndicator color={AFFIN_THEME.white} />
            ) : (
              <Text className="text-sm font-bold text-white">
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
