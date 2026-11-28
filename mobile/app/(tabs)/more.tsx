import { useRouter } from 'expo-router';
import {
  ChevronRight,
  Globe,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Store,
  UserCheck,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NeighborhoodPickerModal } from '../../src/components/NeighborhoodPickerModal';
import { AFFIN_THEME } from '../../src/constants/theme';
import {
  getLocalizedNeighborhood,
  LANGUAGE_OPTIONS,
} from '../../src/constants/translations';
import { useApp } from '../../src/context/AppContext';
import { API_BASE_URL } from '../../src/services/api';

export default function MoreScreen() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    t,
    neighborhood,
    firebaseUser,
    userProfile,
    signOut,
    tradeChatThreads,
  } = useApp();

  const [areaModalOpen, setAreaModalOpen] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut();
      Alert.alert(t('signOut'), 'You have signed out of Affin Connect.');
    } catch (error) {
      Alert.alert(
        t('signOut'),
        error instanceof Error ? error.message : 'Unable to sign out right now.'
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-affin-canvas" edges={['top']}>
      <View className="px-4 py-3.5 bg-affin-surface border-b border-affin-border">
        <Text className="text-xl font-extrabold text-affin-ink">
          {t('moreTitle')}
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      >
        {/* Account Card */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-4">
          {firebaseUser ? (
            <View>
              <View className="flex-row items-center">
                <View className="w-12 h-12 rounded-2xl bg-affin-mintTint items-center justify-center mr-3">
                  <UserCheck size={22} color={AFFIN_THEME.teal} />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-bold text-affin-ink">
                    {userProfile?.displayName || firebaseUser.displayName || 'Affin Member'}
                  </Text>
                  <Text className="text-xs text-affin-muted mt-0.5">
                    {firebaseUser.email || userProfile?.phoneNumber}
                  </Text>
                  <Text className="text-xs font-semibold text-affin-emerald mt-0.5 capitalize">
                    {userProfile?.role || 'customer'} account
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={handleSignOut}
                className="mt-4 min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border flex-row items-center justify-center"
                accessibilityRole="button"
              >
                <LogOut size={16} color={AFFIN_THEME.ink} />
                <Text className="text-xs font-semibold text-affin-ink ml-2">
                  {t('signOut')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View>
              <Text className="text-base font-bold text-affin-ink">
                Welcome to {t('appName')}
              </Text>
              <Text className="text-xs text-affin-muted mt-1 leading-4">
                Sign in to chat with verified Hawassa shop owners, manage a seller shop profile, and track orders.
              </Text>
              <Pressable
                onPress={() => router.push('/auth')}
                className="mt-4 min-h-[48px] rounded-xl bg-affin-teal flex-row items-center justify-center"
                accessibilityRole="button"
              >
                <LogIn size={16} color={AFFIN_THEME.white} />
                <Text className="text-sm font-semibold text-white ml-2">
                  {t('signInOrRegister')}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Primary Shortcuts */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border overflow-hidden mb-4">
          <Pressable
            onPress={() => router.push('/seller')}
            className="min-h-[64px] px-4 py-3 flex-row items-center border-b border-affin-border"
            accessibilityRole="button"
          >
            <View className="w-10 h-10 rounded-xl bg-affin-mintTint items-center justify-center mr-3">
              <Store size={18} color={AFFIN_THEME.teal} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-affin-ink">
                {t('sellerPortalTitle')}
              </Text>
              <Text className="text-xs text-affin-muted mt-0.5">
                {t('sellerPortalRowDesc')}
              </Text>
            </View>
            <ChevronRight size={18} color={AFFIN_THEME.muted} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/inbox')}
            className="min-h-[64px] px-4 py-3 flex-row items-center border-b border-affin-border"
            accessibilityRole="button"
          >
            <View className="w-10 h-10 rounded-xl bg-affin-mintTint items-center justify-center mr-3">
              <MessageSquare size={18} color={AFFIN_THEME.teal} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-affin-ink">
                {t('messagesInbox')}
              </Text>
              <Text className="text-xs text-affin-muted mt-0.5">
                {t('messagesInboxDesc')}
              </Text>
            </View>
            {tradeChatThreads.length > 0 && (
              <Text className="text-xs font-bold text-affin-emerald mr-2">
                {tradeChatThreads.length}
              </Text>
            )}
            <ChevronRight size={18} color={AFFIN_THEME.muted} />
          </Pressable>

          <Pressable
            onPress={() => setAreaModalOpen(true)}
            className="min-h-[64px] px-4 py-3 flex-row items-center"
            accessibilityRole="button"
          >
            <View className="w-10 h-10 rounded-xl bg-affin-mintTint items-center justify-center mr-3">
              <MapPin size={18} color={AFFIN_THEME.teal} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-affin-ink">
                {t('selectNeighborhood')}
              </Text>
              <Text className="text-xs text-affin-muted mt-0.5">
                {getLocalizedNeighborhood(neighborhood, language)}
              </Text>
            </View>
            <ChevronRight size={18} color={AFFIN_THEME.muted} />
          </Pressable>
        </View>

        {/* Multilingual Language Selector (persisted in AsyncStorage) */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-4">
          <View className="flex-row items-center mb-3">
            <Globe size={16} color={AFFIN_THEME.teal} />
            <Text className="text-sm font-bold text-affin-ink ml-2">
              {t('languageLabel')}
            </Text>
          </View>

          <View className="gap-2">
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = language === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  onPress={() => setLanguage(opt.code)}
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border flex-row items-center justify-between ${
                    selected
                      ? 'bg-affin-mintTint border-affin-emerald'
                      : 'bg-affin-canvas border-affin-border'
                  }`}
                  accessibilityRole="button"
                >
                  <View>
                    <Text
                      className={`text-sm ${
                        selected ? 'font-bold text-affin-teal' : 'font-semibold text-affin-ink'
                      }`}
                    >
                      {opt.label}
                    </Text>
                    <Text className="text-[11px] text-affin-muted">
                      {opt.nativeSubtitle}
                    </Text>
                  </View>
                  <Text
                    className={`text-xs font-bold ${
                      selected ? 'text-affin-emerald' : 'text-affin-muted'
                    }`}
                  >
                    {opt.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text className="text-[11px] text-affin-muted text-center mt-2">
          Affin Connect Mobile · Connected to {API_BASE_URL}
        </Text>
      </ScrollView>

      <NeighborhoodPickerModal
        visible={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
      />
    </SafeAreaView>
  );
}
