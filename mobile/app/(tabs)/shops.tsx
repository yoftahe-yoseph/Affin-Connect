import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LocateFixed, MapPin, Search, Store, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NeighborhoodPickerModal } from '../../src/components/NeighborhoodPickerModal';
import { ShopCard } from '../../src/components/ShopCard';
import { AFFIN_THEME } from '../../src/constants/theme';
import { getLocalizedNeighborhood } from '../../src/constants/translations';
import { useApp } from '../../src/context/AppContext';
import { fetchPublicShops } from '../../src/services/api';
import type { Shop } from '../../src/types';
import {
  buildShopChatThreadId,
  canStartShopChat,
  filterAndPaginateDiscoverShops,
  publicDirectoryItemToShop,
  SHOP_DIRECTORY_CATEGORIES,
} from '../../src/utils/shopDirectory';

const PAGE_SIZE = 10;

export default function DiscoverShopsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const {
    language,
    t,
    neighborhood,
    shops: localShops,
    products,
    shopDistanceById,
    detectGpsNeighborhood,
    detectingLocation,
    firebaseUser,
    userProfile,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState(params.q ?? '');
  const [selectedCategory, setSelectedCategory] = useState(params.category ?? 'all');
  const [availability, setAvailability] = useState<'all' | 'active' | 'temporarily_closed'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'nearest' | 'rating'>('featured');
  const [page, setPage] = useState(1);
  const [areaModalOpen, setAreaModalOpen] = useState(false);

  useEffect(() => {
    if (typeof params.category === 'string' && params.category.trim()) {
      setSelectedCategory(params.category.trim());
      setPage(1);
    }
  }, [params.category]);

  const apiQuery = useQuery({
    queryKey: ['discover-shops', searchQuery, selectedCategory, neighborhood, availability],
    queryFn: () =>
      fetchPublicShops({
        q: searchQuery.trim() || undefined,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        location: neighborhood !== 'All Hawassa' ? neighborhood : undefined,
        availability,
        page: 1,
        pageSize: 50,
      }),
    retry: 1,
  });

  // Merge deployed backend API results with live Firestore/seed catalog for resilience offline
  const mergedSourceShops = useMemo<Shop[]>(() => {
    const byId = new Map<string, Shop>();
    for (const shop of localShops) {
      byId.set(shop.shopId, shop);
    }
    for (const apiItem of apiQuery.data?.shops ?? []) {
      byId.set(apiItem.shopId, publicDirectoryItemToShop(apiItem));
    }
    return Array.from(byId.values());
  }, [localShops, apiQuery.data]);

  const filteredResult = useMemo(() => {
    return filterAndPaginateDiscoverShops(mergedSourceShops, products, {
      searchQuery,
      category: selectedCategory,
      location: neighborhood,
      availability,
      strictShopVerification: true,
      sortBy,
      shopDistanceById,
      page: 1,
      pageSize: page * PAGE_SIZE,
    });
  }, [
    mergedSourceShops,
    products,
    searchQuery,
    selectedCategory,
    neighborhood,
    availability,
    sortBy,
    shopDistanceById,
    page,
  ]);

  const handleOpenChat = (shop: Shop) => {
    const check = canStartShopChat({
      currentUid: firebaseUser?.uid,
      isSuspended: userProfile?.accountStatus === 'suspended',
      shop,
    });
    if (!check.allowed) {
      if (check.code === 'AUTH_REQUIRED') {
        Alert.alert(t('chatWithOwnerBtn'), t('signInRequiredChat'), [
          { text: t('cancel'), style: 'cancel' },
          { text: t('signInOrRegister'), onPress: () => router.push('/auth') },
        ]);
      } else {
        Alert.alert(t('chatWithOwnerBtn'), check.reason || t('shopOwnProfileChatBlocked'));
      }
      return;
    }
    const threadId = buildShopChatThreadId(shop.shopId, firebaseUser!.uid);
    router.push({
      pathname: '/chat/[threadId]',
      params: { threadId, shopId: shop.shopId },
    });
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setAvailability('all');
    setSortBy('featured');
    setPage(1);
  };

  return (
    <SafeAreaView className="flex-1 bg-affin-canvas" edges={['top']}>
      {/* Header */}
      <View className="px-4 pt-3 pb-3 bg-affin-surface border-b border-affin-border">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 mr-3">
            <Text className="text-xl font-extrabold text-affin-ink">
              {t('discoverShopsTitle')}
            </Text>
            <Text className="text-xs text-affin-muted mt-0.5" numberOfLines={1}>
              {t('discoverShopsSubtitle')}
            </Text>
          </View>

          <Pressable
            onPress={() => setAreaModalOpen(true)}
            className="min-h-[40px] px-3 rounded-xl bg-affin-mintTint border border-affin-border flex-row items-center"
            accessibilityRole="button"
            accessibilityLabel={t('selectNeighborhood')}
          >
            <MapPin size={14} color={AFFIN_THEME.teal} />
            <Text className="text-xs font-semibold text-affin-teal ml-1" numberOfLines={1}>
              {getLocalizedNeighborhood(neighborhood, language)}
            </Text>
          </Pressable>
        </View>

        {/* Search Input */}
        <View className="mt-3 flex-row items-center rounded-xl bg-affin-canvas border border-affin-border px-3 min-h-[44px]">
          <Search size={16} color={AFFIN_THEME.muted} />
          <TextInput
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setPage(1);
            }}
            placeholder={t('discoverShopsSearchPlaceholder')}
            placeholderTextColor={AFFIN_THEME.muted}
            className="flex-1 text-sm text-affin-ink ml-2 py-2"
            returnKeyType="search"
            accessibilityLabel={t('discoverShopsSearchPlaceholder')}
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setPage(1);
              }}
              className="p-1.5"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={16} color={AFFIN_THEME.muted} />
            </Pressable>
          )}
        </View>

        {/* Category Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-3"
          contentContainerStyle={{ gap: 8 }}
        >
          <Pressable
            onPress={() => {
              setSelectedCategory('all');
              setPage(1);
            }}
            className={`min-h-[38px] px-3.5 rounded-xl items-center justify-center border ${
              selectedCategory === 'all'
                ? 'bg-affin-teal border-affin-teal'
                : 'bg-affin-canvas border-affin-border'
            }`}
            accessibilityRole="button"
          >
            <Text
              className={`text-xs font-semibold ${
                selectedCategory === 'all' ? 'text-white' : 'text-affin-ink'
              }`}
            >
              {t('shopDirCatAll')}
            </Text>
          </Pressable>

          {SHOP_DIRECTORY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <Pressable
                key={cat.slug}
                onPress={() => {
                  setSelectedCategory(cat.slug);
                  setPage(1);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl items-center justify-center border ${
                  active
                    ? 'bg-affin-teal border-affin-teal'
                    : 'bg-affin-canvas border-affin-border'
                }`}
                accessibilityRole="button"
              >
                <Text
                  className={`text-xs font-semibold ${
                    active ? 'text-white' : 'text-affin-ink'
                  }`}
                >
                  {t(cat.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Availability + Sort Bar */}
        <View className="mt-2.5 flex-row items-center justify-between gap-2">
          <View className="flex-row items-center bg-affin-canvas rounded-xl p-1 border border-affin-border">
            {(
              [
                ['all', t('shopFilterStatusAll')],
                ['active', t('shopFilterStatusActive')],
                ['temporarily_closed', t('shopFilterStatusTempClosed')],
              ] as const
            ).map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => {
                  setAvailability(key);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg ${
                  availability === key ? 'bg-affin-surface' : ''
                }`}
                accessibilityRole="button"
              >
                <Text
                  className={`text-[11px] font-semibold ${
                    availability === key ? 'text-affin-teal' : 'text-affin-muted'
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={async () => {
              if (sortBy === 'nearest') {
                setSortBy('featured');
              } else {
                await detectGpsNeighborhood();
                setSortBy('nearest');
              }
            }}
            className={`min-h-[34px] px-3 rounded-xl flex-row items-center border ${
              sortBy === 'nearest'
                ? 'bg-affin-mintTint border-affin-emerald'
                : 'bg-affin-canvas border-affin-border'
            }`}
            accessibilityRole="button"
          >
            {detectingLocation ? (
              <ActivityIndicator size="small" color={AFFIN_THEME.teal} />
            ) : (
              <LocateFixed
                size={13}
                color={sortBy === 'nearest' ? AFFIN_THEME.emerald : AFFIN_THEME.muted}
              />
            )}
            <Text
              className={`text-[11px] font-semibold ml-1 ${
                sortBy === 'nearest' ? 'text-affin-teal' : 'text-affin-ink'
              }`}
            >
              {t('sortNearest')}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Shop Directory List */}
      <FlatList
        data={filteredResult.items}
        keyExtractor={(item) => item.shopId}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={apiQuery.isRefetching}
            onRefresh={() => apiQuery.refetch()}
            tintColor={AFFIN_THEME.teal}
          />
        }
        ListHeaderComponent={
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-xs font-medium text-affin-muted">
              {t('showingShopsCount', {
                shown: filteredResult.items.length,
                total: filteredResult.total,
              })}
            </Text>
            {apiQuery.isLoading && (
              <ActivityIndicator size="small" color={AFFIN_THEME.teal} />
            )}
          </View>
        }
        renderItem={({ item }) => (
          <ShopCard
            shop={item}
            distanceKm={shopDistanceById[item.shopId]}
            onPressShop={(shop) =>
              router.push({
                pathname: '/shop/[shopId]',
                params: { shopId: shop.shopId },
              })
            }
            onPressChat={handleOpenChat}
          />
        )}
        ListEmptyComponent={
          <View className="rounded-2xl bg-affin-surface border border-affin-border p-8 items-center mt-4">
            <Store size={32} color={AFFIN_THEME.muted} />
            <Text className="text-sm font-bold text-affin-ink mt-3 text-center">
              {t('noShopsFound')}
            </Text>
            <Pressable
              onPress={resetAllFilters}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-affin-teal items-center justify-center"
              accessibilityRole="button"
            >
              <Text className="text-xs font-semibold text-white">
                {t('resetFilters')}
              </Text>
            </Pressable>
          </View>
        }
        ListFooterComponent={
          filteredResult.hasMore ? (
            <Pressable
              onPress={() => setPage((p) => p + 1)}
              className="mt-2 min-h-[48px] rounded-xl bg-affin-surface border border-affin-border items-center justify-center"
              accessibilityRole="button"
            >
              <Text className="text-sm font-semibold text-affin-teal">
                {t('loadMoreShopsBtn')}
              </Text>
            </Pressable>
          ) : null
        }
      />

      <NeighborhoodPickerModal
        visible={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
      />
    </SafeAreaView>
  );
}
