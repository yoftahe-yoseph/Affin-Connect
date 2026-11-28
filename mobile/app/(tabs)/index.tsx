import { useRouter } from 'expo-router';
import {
  ArrowRight,
  ChevronDown,
  Coffee,
  Home as HomeIcon,
  LocateFixed,
  MapPin,
  Package,
  Search,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Sprout,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NeighborhoodPickerModal } from '../../src/components/NeighborhoodPickerModal';
import { ProductCard } from '../../src/components/ProductCard';
import { ShopCard } from '../../src/components/ShopCard';
import { AFFIN_THEME } from '../../src/constants/theme';
import {
  getLocalizedNeighborhood,
  LANGUAGE_OPTIONS,
} from '../../src/constants/translations';
import { useApp } from '../../src/context/AppContext';
import type { Shop } from '../../src/types';
import {
  buildShopChatThreadId,
  canStartShopChat,
  filterAndPaginateDiscoverShops,
  SHOP_DIRECTORY_CATEGORIES,
} from '../../src/utils/shopDirectory';

function CategoryIcon({ name, color }: { name: string; color: string }) {
  switch (name) {
    case 'Coffee':
      return <Coffee size={18} color={color} />;
    case 'Smartphone':
      return <Smartphone size={18} color={color} />;
    case 'Shirt':
      return <Shirt size={18} color={color} />;
    case 'ShoppingBasket':
      return <ShoppingBasket size={18} color={color} />;
    case 'Sparkles':
      return <Sparkles size={18} color={color} />;
    case 'Home':
      return <HomeIcon size={18} color={color} />;
    case 'Sprout':
      return <Sprout size={18} color={color} />;
    default:
      return <Package size={18} color={color} />;
  }
}

export default function HomeScreen() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    t,
    neighborhood,
    locationSource,
    detectingLocation,
    detectGpsNeighborhood,
    shops,
    products,
    shopDistanceById,
    firebaseUser,
    userProfile,
  } = useApp();

  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const featuredShops = useMemo(() => {
    const result = filterAndPaginateDiscoverShops(shops, products, {
      location: neighborhood,
      sortBy: locationSource === 'gps' ? 'nearest' : 'featured',
      shopDistanceById,
      page: 1,
      pageSize: 8,
    });
    if (result.items.length > 0) return result.items;
    return filterAndPaginateDiscoverShops(shops, products, {
      sortBy: 'featured',
      page: 1,
      pageSize: 8,
    }).items;
  }, [shops, products, neighborhood, locationSource, shopDistanceById]);

  const coffeeTradersCount = useMemo(() => {
    return filterAndPaginateDiscoverShops(shops, products, {
      category: 'coffee',
      page: 1,
      pageSize: 50,
    }).total;
  }, [shops, products]);

  const popularProducts = useMemo(() => {
    const active = products.filter((p) => p.status === 'active');
    return active.slice(0, 6);
  }, [products]);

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

  const handleRefresh = async () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 500);
  };

  const cycleLanguage = () => {
    const idx = LANGUAGE_OPTIONS.findIndex((o) => o.code === language);
    const next = LANGUAGE_OPTIONS[(idx + 1) % LANGUAGE_OPTIONS.length];
    setLanguage(next.code);
  };

  const currentLangOption =
    LANGUAGE_OPTIONS.find((o) => o.code === language) ?? LANGUAGE_OPTIONS[0];

  return (
    <SafeAreaView className="flex-1 bg-affin-canvas" edges={['top']}>
      {/* Compact Editorial Top Bar */}
      <View className="px-4 py-3 bg-affin-surface border-b border-affin-border flex-row items-center justify-between">
        <View className="flex-1 mr-3">
          <Text className="text-lg font-extrabold text-affin-teal tracking-tight">
            {t('appName')}
          </Text>
          <Pressable
            onPress={() => setAreaModalOpen(true)}
            className="flex-row items-center mt-0.5"
            accessibilityRole="button"
            accessibilityLabel={t('selectNeighborhood')}
          >
            <MapPin size={13} color={AFFIN_THEME.emerald} />
            <Text numberOfLines={1} className="text-xs font-semibold text-affin-ink ml-1">
              {getLocalizedNeighborhood(neighborhood, language)}
            </Text>
            <ChevronDown size={14} color={AFFIN_THEME.muted} />
          </Pressable>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={async () => {
              const res = await detectGpsNeighborhood();
              if (!res.ok && res.error) {
                Alert.alert('Hawassa GPS', res.error);
              }
            }}
            className="min-h-[40px] px-3 rounded-xl bg-affin-mintTint border border-affin-border flex-row items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel={t('detectMyLocation')}
          >
            <LocateFixed size={15} color={AFFIN_THEME.teal} />
            <Text className="text-xs font-semibold text-affin-teal ml-1">
              {detectingLocation ? '...' : t('detectMyLocation')}
            </Text>
          </Pressable>

          <Pressable
            onPress={cycleLanguage}
            className="min-h-[40px] min-w-[44px] px-2.5 rounded-xl bg-affin-canvas border border-affin-border items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Switch language"
          >
            <Text className="text-xs font-bold text-affin-ink">
              {currentLangOption.shortLabel}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={AFFIN_THEME.teal}
          />
        }
      >
        {/* Editorial Hero & Quick Search Trigger */}
        <View className="mx-4 mt-4 rounded-2xl bg-affin-teal p-5">
          <Text className="text-xs font-semibold text-affin-emeraldBright">
            {t('location')}
          </Text>
          <Text className="text-xl font-extrabold text-white mt-1 leading-7">
            {t('heroTitle')}
          </Text>
          <Text className="text-xs text-white/80 mt-1.5 leading-5">
            {t('heroSubtitle')}
          </Text>

          <Pressable
            onPress={() => router.push('/(tabs)/shops')}
            className="mt-4 min-h-[46px] rounded-xl bg-affin-surface px-3.5 flex-row items-center"
            accessibilityRole="button"
            accessibilityLabel={t('discoverShopsSearchPlaceholder')}
          >
            <Search size={16} color={AFFIN_THEME.muted} />
            <Text
              numberOfLines={1}
              className="text-xs text-affin-muted ml-2.5 flex-1"
            >
              {t('discoverShopsSearchPlaceholder')}
            </Text>
          </Pressable>
        </View>

        {/* Categories Horizontal Rail */}
        <View className="mt-6">
          <View className="px-4 flex-row items-center justify-between mb-3">
            <Text className="text-base font-bold text-affin-ink">
              {t('categories')}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/shops')}
              className="py-1"
              accessibilityRole="button"
            >
              <Text className="text-xs font-semibold text-affin-emerald">
                {t('viewAll')}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
          >
            {SHOP_DIRECTORY_CATEGORIES.map((cat) => (
              <Pressable
                key={cat.slug}
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/shops',
                    params: { category: cat.slug },
                  })
                }
                className="w-24 rounded-2xl bg-affin-surface border border-affin-border p-3 items-center"
                accessibilityRole="button"
                accessibilityLabel={t(cat.labelKey)}
              >
                <View className="w-10 h-10 rounded-xl bg-affin-mintTint items-center justify-center mb-2">
                  <CategoryIcon name={cat.iconName} color={AFFIN_THEME.teal} />
                </View>
                <Text
                  numberOfLines={1}
                  className="text-[11px] font-semibold text-affin-ink text-center"
                >
                  {t(cat.labelKey)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Sidama Coffee Traders Hub */}
        <View className="mx-4 mt-6 rounded-2xl bg-affin-surface border border-affin-border p-4">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-xs font-semibold text-affin-honey">
                Sidama Single-Origin · {coffeeTradersCount} Verified
              </Text>
              <Text className="text-base font-bold text-affin-ink mt-1">
                {t('coffeeHubTitle')}
              </Text>
              <Text className="text-xs text-affin-muted mt-1 leading-4">
                {t('coffeeHubSubtitle')}
              </Text>
            </View>
            <View className="w-12 h-12 rounded-2xl bg-affin-honeyTint items-center justify-center">
              <Coffee size={24} color={AFFIN_THEME.honey} />
            </View>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(tabs)/shops',
                params: { category: 'coffee' },
              })
            }
            className="mt-3.5 min-h-[44px] rounded-xl bg-affin-mintTint border border-affin-border flex-row items-center justify-center px-4"
            accessibilityRole="button"
            accessibilityLabel={t('exploreCoffeeHub')}
          >
            <Text className="text-xs font-bold text-affin-teal">
              {t('exploreCoffeeHub')}
            </Text>
            <ArrowRight size={15} color={AFFIN_THEME.teal} style={{ marginLeft: 6 }} />
          </Pressable>
        </View>

        {/* Featured Verified Shops Carousel */}
        <View className="mt-6">
          <View className="px-4 flex-row items-center justify-between mb-3">
            <Text className="text-base font-bold text-affin-ink">
              {t('featuredShops')}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/shops')}
              className="py-1"
              accessibilityRole="button"
            >
              <Text className="text-xs font-semibold text-affin-emerald">
                {t('viewAll')}
              </Text>
            </Pressable>
          </View>

          <FlatList
            horizontal
            data={featuredShops}
            keyExtractor={(item) => item.shopId}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16 }}
            renderItem={({ item }) => (
              <ShopCard
                shop={item}
                compact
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
          />
        </View>

        {/* Popular Products in Hawassa */}
        <View className="mt-6 px-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-base font-bold text-affin-ink">
              {t('popularProducts')}
            </Text>
          </View>

          <View className="flex-row flex-wrap justify-between gap-y-3">
            {popularProducts.map((product) => (
              <View key={product.productId} style={{ width: '48.5%' }}>
                <ProductCard
                  product={product}
                  onPressShop={(shopId) =>
                    router.push({
                      pathname: '/shop/[shopId]',
                      params: { shopId },
                    })
                  }
                />
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <NeighborhoodPickerModal
        visible={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
      />
    </SafeAreaView>
  );
}
