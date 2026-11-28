import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  BadgeCheck,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Star,
  Store,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { ProductCard } from '../../src/components/ProductCard';
import { SafeImage } from '../../src/components/SafeImage';
import { AFFIN_THEME } from '../../src/constants/theme';
import { getLocalizedNeighborhood } from '../../src/constants/translations';
import { useApp } from '../../src/context/AppContext';
import { API_BASE_URL, fetchPublicShopById } from '../../src/services/api';
import { getShopCoordinates } from '../../src/utils/hawassaCoordinates';
import {
  buildShopChatThreadId,
  buildShopShareUrl,
  canStartShopChat,
  getShopAvailabilityStatus,
  getShopDirectoryCategoryLabel,
  inferShopMainCategory,
  isVerifiedMerchantShop,
  publicDirectoryItemToShop,
  resolveShopCallablePhone,
} from '../../src/utils/shopDirectory';

export default function ShopDetailScreen() {
  const router = useRouter();
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const {
    language,
    t,
    shopsById,
    products,
    firebaseUser,
    userProfile,
  } = useApp();

  const localShop = shopId ? shopsById[shopId] : undefined;

  const remoteShopQuery = useQuery({
    queryKey: ['public-shop', shopId],
    queryFn: () => fetchPublicShopById(shopId!),
    enabled: Boolean(shopId),
    retry: 1,
  });

  const shop = useMemo(() => {
    if (remoteShopQuery.data) return publicDirectoryItemToShop(remoteShopQuery.data);
    return localShop ?? null;
  }, [remoteShopQuery.data, localShop]);

  const shopProducts = useMemo(() => {
    if (!shop) return [];
    return products.filter(
      (p) => p.shopId === shop.shopId && p.status === 'active'
    );
  }, [products, shop]);

  if (!shop && remoteShopQuery.isLoading) {
    return (
      <View className="flex-1 bg-affin-canvas items-center justify-center">
        <ActivityIndicator size="large" color={AFFIN_THEME.teal} />
      </View>
    );
  }

  if (!shop) {
    return (
      <View className="flex-1 bg-affin-canvas items-center justify-center px-6">
        <Store size={36} color={AFFIN_THEME.muted} />
        <Text className="text-base font-bold text-affin-ink mt-3">
          Shop profile not found
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-4 min-h-[44px] px-5 rounded-xl bg-affin-teal items-center justify-center"
        >
          <Text className="text-xs font-semibold text-white">Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const availability = getShopAvailabilityStatus(shop);
  const verified = isVerifiedMerchantShop(shop);
  const mainCategorySlug = inferShopMainCategory(shop, shopProducts);
  const mainCategoryLabel = getShopDirectoryCategoryLabel(mainCategorySlug);
  const callablePhone = resolveShopCallablePhone(shop);
  const chatCheck = canStartShopChat({
    currentUid: firebaseUser?.uid,
    isSuspended: userProfile?.accountStatus === 'suspended',
    shop,
  });
  const isOwnShop = Boolean(firebaseUser?.uid && shop.ownerUid === firebaseUser.uid);

  const handleCallShop = async () => {
    if (!callablePhone.callable || !callablePhone.telHref) {
      Alert.alert(t('shopPhoneUnavailable'), callablePhone.reason || t('shopPhoneUnavailableHint'));
      return;
    }
    try {
      const canOpen = await Linking.canOpenURL(callablePhone.telHref);
      if (!canOpen) {
        Alert.alert(t('callShopBtn'), `Call ${callablePhone.displayPhone}`);
        return;
      }
      await Linking.openURL(callablePhone.telHref);
    } catch {
      Alert.alert(t('callShopBtn'), `Call ${callablePhone.displayPhone}`);
    }
  };

  const handleChatWithOwner = () => {
    if (!chatCheck.allowed) {
      if (chatCheck.code === 'AUTH_REQUIRED') {
        Alert.alert(t('chatWithOwnerBtn'), t('signInRequiredChat'), [
          { text: t('cancel'), style: 'cancel' },
          { text: t('signInOrRegister'), onPress: () => router.push('/auth') },
        ]);
      } else {
        Alert.alert(
          t('chatWithOwnerBtn'),
          chatCheck.reason || t('shopOwnProfileChatBlocked')
        );
      }
      return;
    }
    const threadId = buildShopChatThreadId(shop.shopId, firebaseUser!.uid);
    router.push({
      pathname: '/chat/[threadId]',
      params: { threadId, shopId: shop.shopId },
    });
  };

  const handleShareShop = async () => {
    const shareUrl = buildShopShareUrl(API_BASE_URL, shop.shopId);
    try {
      await Share.share({
        title: shop.name,
        message: `${shop.name} (${mainCategoryLabel}) in ${shop.neighborhood}, ${shop.city} — Discover on Affin Connect:\n${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // User canceled share sheet
    }
  };

  const handleDirections = async () => {
    const coords = getShopCoordinates(
      shop.shopId,
      shop.neighborhood,
      shop.latitude,
      shop.longitude
    );
    const label = encodeURIComponent(shop.name);
    const mapUrl =
      Platform.OS === 'ios'
        ? `maps:0,0?q=${label}@${coords.lat},${coords.lng}`
        : `geo:${coords.lat},${coords.lng}?q=${coords.lat},${coords.lng}(${label})`;
    const fallbackWeb = `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
    try {
      const supported = await Linking.canOpenURL(mapUrl);
      await Linking.openURL(supported ? mapUrl : fallbackWeb);
    } catch {
      await Linking.openURL(fallbackWeb);
    }
  };

  const preferredContactText =
    shop.preferredContactMethod === 'phone'
      ? 'Direct Phone Call'
      : shop.preferredContactMethod === 'chat'
        ? 'In-App Chat'
        : 'Phone Call & In-App Chat';

  return (
    <View className="flex-1 bg-affin-canvas">
      <Stack.Screen
        options={{
          title: shop.name,
          headerRight: () => (
            <Pressable
              onPress={handleShareShop}
              className="w-10 h-10 items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel={t('shareShopBtn')}
            >
              <Share2 size={20} color={AFFIN_THEME.teal} />
            </Pressable>
          ),
        }}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 112 }}>
        {/* Cover Image */}
        <View className="h-44 w-full bg-affin-teal relative">
          <SafeImage
            uri={shop.coverImageUrl || shop.logoUrl}
            fallbackLabel={shop.name}
            className="w-full h-44"
          />
        </View>

        {/* Identity Card */}
        <View className="mx-4 -mt-8 rounded-2xl bg-affin-surface border border-affin-border p-4">
          <View className="flex-row items-center">
            <View className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-affin-surface bg-affin-mintTint mr-3.5">
              <SafeImage
                uri={shop.logoUrl}
                fallbackLabel={shop.name}
                className="w-16 h-16"
              />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center">
                <Text className="text-lg font-extrabold text-affin-ink flex-shrink">
                  {shop.name}
                </Text>
                {verified && (
                  <View className="ml-1.5">
                    <BadgeCheck size={18} color={AFFIN_THEME.emerald} />
                  </View>
                )}
              </View>
              <Text className="text-xs font-medium text-affin-muted mt-0.5">
                {mainCategoryLabel} ·{' '}
                <Text
                  className={
                    availability === 'active'
                      ? 'text-affin-emerald font-bold'
                      : 'text-affin-honey font-bold'
                  }
                >
                  {availability === 'active'
                    ? t('shopStatusActive')
                    : availability === 'temporarily_closed'
                      ? t('shopStatusTempClosed')
                      : t('shopStatusInactive')}
                </Text>
              </Text>
              {shop.rating > 0 && (
                <View className="flex-row items-center mt-1">
                  <Star size={13} color={AFFIN_THEME.honey} fill={AFFIN_THEME.honey} />
                  <Text className="text-xs font-bold text-affin-ink ml-1">
                    {shop.rating.toFixed(1)}
                  </Text>
                  <Text className="text-xs text-affin-muted ml-1">
                    ({shop.reviewCount || 0} reviews)
                  </Text>
                </View>
              )}
            </View>
          </View>

          {!!shop.description && (
            <Text className="text-sm text-affin-ink mt-3.5 leading-5">
              {shop.description}
            </Text>
          )}

          {/* Product Types Offered */}
          {!!shop.productTypes?.length && (
            <View className="mt-4 pt-3.5 border-t border-affin-border">
              <Text className="text-xs font-bold text-affin-muted">
                {t('shopProductsOfferedLabel')}
              </Text>
              <Text className="text-sm font-medium text-affin-teal mt-1 leading-5">
                {shop.productTypes.join(' · ')}
              </Text>
            </View>
          )}

          {/* Location, Opening Hours & Preferred Contact */}
          <View className="mt-4 pt-3.5 border-t border-affin-border gap-2.5">
            <View className="flex-row items-start justify-between">
              <View className="flex-row items-start flex-1 pr-3">
                <MapPin size={16} color={AFFIN_THEME.teal} style={{ marginTop: 2 }} />
                <View className="ml-2 flex-1">
                  <Text className="text-sm font-semibold text-affin-ink">
                    {getLocalizedNeighborhood(shop.neighborhood, language)},{' '}
                    {shop.city || 'Hawassa'}
                  </Text>
                  <Text className="text-xs text-affin-muted mt-0.5">
                    {[shop.address, shop.subCity, shop.region].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={handleDirections}
                className="min-h-[38px] px-3 rounded-xl bg-affin-mintTint border border-affin-border flex-row items-center"
                accessibilityRole="button"
              >
                <Navigation size={13} color={AFFIN_THEME.teal} />
                <Text className="text-xs font-semibold text-affin-teal ml-1">
                  {t('directionsBtn')}
                </Text>
              </Pressable>
            </View>

            {!!shop.operatingHours && (
              <View className="flex-row items-center">
                <Clock size={16} color={AFFIN_THEME.teal} />
                <Text className="text-xs text-affin-ink ml-2">
                  <Text className="font-semibold">{t('shopOpeningHoursLabel')}: </Text>
                  {shop.operatingHours}
                </Text>
              </View>
            )}

            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-affin-muted">
                {t('shopPreferredContactLabel')}:{' '}
                <Text className="font-semibold text-affin-ink">
                  {preferredContactText}
                </Text>
              </Text>
              {callablePhone.callable && callablePhone.displayPhone && (
                <Text className="text-xs font-semibold text-affin-teal">
                  {callablePhone.displayPhone}
                </Text>
              )}
            </View>

            {!callablePhone.callable && (
              <Text className="text-xs text-affin-terracotta">
                {callablePhone.reason || t('shopPhoneUnavailableHint')}
              </Text>
            )}
          </View>
        </View>

        {/* Share Shop Secondary Action */}
        <View className="mx-4 mt-3">
          <Pressable
            onPress={handleShareShop}
            className="min-h-[44px] rounded-xl bg-affin-surface border border-affin-border flex-row items-center justify-center"
            accessibilityRole="button"
          >
            <Share2 size={16} color={AFFIN_THEME.teal} />
            <Text className="text-xs font-semibold text-affin-teal ml-2">
              {t('shareShopBtn')}
            </Text>
          </Pressable>
        </View>

        {/* Products OR Helpful Direct-Inquiry Fallback (No Empty Product Grid) */}
        <View className="mx-4 mt-5">
          {shopProducts.length > 0 ? (
            <>
              <Text className="text-base font-bold text-affin-ink mb-3">
                Products ({shopProducts.length})
              </Text>
              <View className="flex-row flex-wrap justify-between gap-y-3">
                {shopProducts.map((prod) => (
                  <View key={prod.productId} style={{ width: '48.5%' }}>
                    <ProductCard
                      product={prod}
                      onPressShop={() => {}}
                    />
                  </View>
                ))}
              </View>
            </>
          ) : (
            <View className="rounded-2xl bg-affin-surface border border-affin-border p-5">
              <Text className="text-sm font-bold text-affin-teal">
                {t('shopNoProductsHeadline')}
              </Text>
              <Text className="text-sm text-affin-muted mt-1.5 leading-5">
                {t('shopNoProductsMessage')}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky Bottom Contact Bar (Natural Thumb Zone) */}
      <View className="absolute bottom-0 left-0 right-0 bg-affin-surface border-t border-affin-border px-4 py-3 flex-row gap-2.5">
        <Pressable
          onPress={handleCallShop}
          disabled={!callablePhone.callable}
          className={`flex-1 min-h-[48px] rounded-xl flex-row items-center justify-center border ${
            callablePhone.callable
              ? 'bg-affin-mintTint border-affin-teal'
              : 'bg-affin-canvas border-affin-border opacity-50'
          }`}
          accessibilityRole="button"
          accessibilityLabel={t('callShopBtn')}
        >
          <Phone
            size={17}
            color={callablePhone.callable ? AFFIN_THEME.teal : AFFIN_THEME.muted}
          />
          <Text
            className={`text-sm font-bold ml-2 ${
              callablePhone.callable ? 'text-affin-teal' : 'text-affin-muted'
            }`}
          >
            {callablePhone.callable ? t('callShopBtn') : t('shopPhoneUnavailable')}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleChatWithOwner}
          disabled={isOwnShop}
          className={`flex-1 min-h-[48px] rounded-xl flex-row items-center justify-center ${
            isOwnShop ? 'bg-affin-border' : 'bg-affin-teal'
          }`}
          accessibilityRole="button"
          accessibilityLabel={t('chatWithOwnerBtn')}
        >
          <MessageCircle size={17} color={AFFIN_THEME.white} />
          <Text className="text-sm font-bold text-white ml-2">
            {isOwnShop ? 'Your Shop' : t('chatWithOwnerBtn')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
