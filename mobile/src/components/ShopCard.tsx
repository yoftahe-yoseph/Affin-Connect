import * as Linking from 'expo-linking';
import { BadgeCheck, MapPin, MessageCircle, Phone, Star } from 'lucide-react-native';
import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { AFFIN_THEME } from '../constants/theme';
import { getLocalizedNeighborhood } from '../constants/translations';
import { useApp } from '../context/AppContext';
import type { Shop } from '../types';
import { formatDistanceLabel } from '../utils/hawassaCoordinates';
import {
  getShopAvailabilityStatus,
  getShopDirectoryCategoryLabel,
  inferShopMainCategory,
  isVerifiedMerchantShop,
  resolveShopCallablePhone,
} from '../utils/shopDirectory';
import { SafeImage } from './SafeImage';

interface ShopCardProps {
  shop: Shop;
  distanceKm?: number;
  compact?: boolean;
  onPressShop: (shop: Shop) => void;
  onPressChat: (shop: Shop) => void;
}

export function ShopCard({
  shop,
  distanceKm,
  compact = false,
  onPressShop,
  onPressChat,
}: ShopCardProps) {
  const { language, t } = useApp();
  const availability = getShopAvailabilityStatus(shop);
  const categorySlug = inferShopMainCategory(shop);
  const categoryLabel = getShopDirectoryCategoryLabel(categorySlug);
  const verified = isVerifiedMerchantShop(shop);
  const callablePhone = resolveShopCallablePhone(shop);
  const localizedArea = getLocalizedNeighborhood(shop.neighborhood, language);

  const handleCall = async () => {
    if (!callablePhone.callable || !callablePhone.telHref) {
      Alert.alert(t('shopPhoneUnavailable'), callablePhone.reason || t('shopPhoneUnavailableHint'));
      return;
    }
    try {
      const supported = await Linking.canOpenURL(callablePhone.telHref);
      if (!supported) {
        Alert.alert(t('callShopBtn'), `Dial ${callablePhone.displayPhone}`);
        return;
      }
      await Linking.openURL(callablePhone.telHref);
    } catch {
      Alert.alert(t('callShopBtn'), `Dial ${callablePhone.displayPhone}`);
    }
  };

  return (
    <Pressable
      onPress={() => onPressShop(shop)}
      className={`rounded-2xl bg-affin-surface border border-affin-border p-4 ${
        compact ? 'w-72 mr-3' : 'mb-3'
      }`}
      accessibilityRole="button"
      accessibilityLabel={`View ${shop.name}`}
    >
      <View className="flex-row items-start">
        <View className="w-14 h-14 rounded-xl overflow-hidden border border-affin-border mr-3">
          <SafeImage uri={shop.logoUrl} fallbackLabel={shop.name} className="w-14 h-14" />
        </View>

        <View className="flex-1">
          <View className="flex-row items-center">
            <Text
              numberOfLines={1}
              className="text-base font-bold text-affin-ink flex-shrink"
            >
              {shop.name}
            </Text>
            {verified && (
              <View className="ml-1.5">
                <BadgeCheck size={16} color={AFFIN_THEME.emerald} />
              </View>
            )}
          </View>

          <Text numberOfLines={1} className="text-xs font-medium text-affin-muted mt-0.5">
            {categoryLabel} ·{' '}
            <Text
              className={
                availability === 'active'
                  ? 'text-affin-emerald font-semibold'
                  : 'text-affin-honey font-semibold'
              }
            >
              {availability === 'active'
                ? t('shopStatusActive')
                : t('shopStatusTempClosed')}
            </Text>
          </Text>

          <View className="flex-row items-center mt-1">
            <MapPin size={12} color={AFFIN_THEME.muted} />
            <Text numberOfLines={1} className="text-xs text-affin-muted ml-1 flex-1">
              {localizedArea}, {shop.city || 'Hawassa'}
              {typeof distanceKm === 'number' && Number.isFinite(distanceKm)
                ? ` · ${formatDistanceLabel(distanceKm)}`
                : ''}
            </Text>
            {shop.rating > 0 && (
              <View className="flex-row items-center ml-2">
                <Star size={12} color={AFFIN_THEME.honey} fill={AFFIN_THEME.honey} />
                <Text className="text-xs font-semibold text-affin-ink ml-0.5">
                  {shop.rating.toFixed(1)}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {!!shop.productTypes?.length && (
        <Text
          numberOfLines={1}
          className="text-xs text-affin-teal font-medium mt-2.5"
        >
          {shop.productTypes.slice(0, 3).join(' · ')}
        </Text>
      )}

      {!compact && !!shop.description && (
        <Text numberOfLines={2} className="text-xs text-affin-muted mt-1.5 leading-4">
          {shop.description}
        </Text>
      )}

      <View className="flex-row items-center gap-2 mt-3.5 pt-3 border-t border-affin-border/70">
        <Pressable
          onPress={() => onPressShop(shop)}
          className="flex-1 min-h-[44px] rounded-xl border border-affin-border bg-affin-canvas items-center justify-center px-3"
          accessibilityRole="button"
          accessibilityLabel={`${t('viewShopBtn')} ${shop.name}`}
        >
          <Text className="text-xs font-semibold text-affin-ink" numberOfLines={1}>
            {t('viewShopBtn')}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleCall}
          disabled={!callablePhone.callable}
          className={`min-h-[44px] min-w-[44px] rounded-xl items-center justify-center px-3.5 border ${
            callablePhone.callable
              ? 'border-affin-teal bg-affin-mintTint'
              : 'border-affin-border bg-affin-canvas opacity-50'
          }`}
          accessibilityRole="button"
          accessibilityLabel={`${t('callShopBtn')} ${shop.name}`}
        >
          <Phone
            size={16}
            color={callablePhone.callable ? AFFIN_THEME.teal : AFFIN_THEME.muted}
          />
        </Pressable>

        <Pressable
          onPress={() => onPressChat(shop)}
          className="flex-1 min-h-[44px] rounded-xl bg-affin-teal flex-row items-center justify-center px-3"
          accessibilityRole="button"
          accessibilityLabel={`${t('connectWithOwnerBtn')} ${shop.name}`}
        >
          <MessageCircle size={15} color={AFFIN_THEME.white} />
          <Text
            className="text-xs font-semibold text-white ml-1.5"
            numberOfLines={1}
          >
            {compact ? t('chatWithOwnerBtn') : t('connectWithOwnerBtn')}
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );
}
