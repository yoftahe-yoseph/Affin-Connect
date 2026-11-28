import { useRouter } from 'expo-router';
import { ChevronRight, MessageSquare } from 'lucide-react-native';
import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeImage } from '../src/components/SafeImage';
import { AFFIN_THEME } from '../src/constants/theme';
import { useApp } from '../src/context/AppContext';

export default function InboxScreen() {
  const router = useRouter();
  const { t, firebaseUser, tradeChatThreads, shopsById } = useApp();

  if (!firebaseUser) {
    return (
      <View className="flex-1 bg-affin-canvas items-center justify-center px-6">
        <MessageSquare size={32} color={AFFIN_THEME.muted} />
        <Text className="text-base font-bold text-affin-ink mt-3 text-center">
          Sign in to view your buyer–seller conversations
        </Text>
        <Pressable
          onPress={() => router.push('/auth')}
          className="mt-4 min-h-[48px] px-6 rounded-xl bg-affin-teal items-center justify-center"
        >
          <Text className="text-sm font-semibold text-white">
            {t('signInOrRegister')}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-affin-canvas">
      <FlatList
        data={tradeChatThreads}
        keyExtractor={(item) => item.threadId}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-16 px-6">
            <MessageSquare size={34} color={AFFIN_THEME.muted} />
            <Text className="text-base font-bold text-affin-ink mt-3">
              No conversations yet
            </Text>
            <Text className="text-xs text-affin-muted text-center mt-1.5 leading-4">
              Open any shop in Discover Shops and tap Chat with Owner to message them live.
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/shops')}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-affin-teal items-center justify-center"
            >
              <Text className="text-xs font-semibold text-white">
                {t('discoverShopsTitle')}
              </Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const shop = shopsById[item.shopId];
          const isSellerView = item.sellerUid === firebaseUser.uid;
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/chat/[threadId]',
                  params: { threadId: item.threadId, shopId: item.shopId },
                })
              }
              className="flex-row items-center rounded-2xl bg-affin-surface border border-affin-border p-3.5 mb-2.5"
              accessibilityRole="button"
            >
              <View className="w-12 h-12 rounded-xl overflow-hidden bg-affin-mintTint border border-affin-border mr-3">
                <SafeImage
                  uri={shop?.logoUrl}
                  fallbackLabel={item.shopName}
                  className="w-12 h-12"
                />
              </View>
              <View className="flex-1 mr-2">
                <Text numberOfLines={1} className="text-sm font-bold text-affin-ink">
                  {isSellerView ? `${item.buyerName} · ${item.shopName}` : item.shopName}
                </Text>
                <Text numberOfLines={1} className="text-xs text-affin-muted mt-1">
                  {item.lastMessage || 'Open conversation'}
                </Text>
              </View>
              <ChevronRight size={18} color={AFFIN_THEME.muted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}
