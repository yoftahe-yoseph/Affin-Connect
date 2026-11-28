import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  Edit3,
  Eye,
  PlusCircle,
  ShieldAlert,
  Store,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeImage } from '../../src/components/SafeImage';
import { AFFIN_THEME } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import {
  fetchMyShops,
  updateShopAvailabilityApi,
} from '../../src/services/api';
import type { Shop, ShopAvailabilityStatus } from '../../src/types';
import {
  getShopAvailabilityStatus,
  getShopDirectoryCategoryLabel,
  inferShopMainCategory,
  isVerifiedMerchantShop,
} from '../../src/utils/shopDirectory';

export default function SellerPortalScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, firebaseUser, userProfile, shops: allShops } = useApp();

  const myShopsQuery = useQuery({
    queryKey: ['my-shops', firebaseUser?.uid],
    queryFn: fetchMyShops,
    enabled: Boolean(firebaseUser?.uid),
    retry: 1,
  });

  const ownedShops = useMemo<Shop[]>(() => {
    if (myShopsQuery.data?.shops?.length) return myShopsQuery.data.shops;
    if (!firebaseUser?.uid) return [];
    if (userProfile?.role === 'admin') return allShops;
    return allShops.filter((s) => s.ownerUid === firebaseUser.uid);
  }, [myShopsQuery.data, firebaseUser?.uid, userProfile?.role, allShops]);

  const statusMutation = useMutation({
    mutationFn: ({
      shopId,
      availabilityStatus,
    }: {
      shopId: string;
      availabilityStatus: ShopAvailabilityStatus;
    }) =>
      updateShopAvailabilityApi(
        shopId,
        availabilityStatus,
        availabilityStatus !== 'inactive'
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-shops'] });
      queryClient.invalidateQueries({ queryKey: ['discover-shops'] });
      Alert.alert('Status Updated', 'Your shop availability status has been updated.');
    },
    onError: (err) => {
      Alert.alert(
        'Status Update Blocked',
        err instanceof Error ? err.message : 'Unable to update shop status.'
      );
    },
  });

  if (!firebaseUser) {
    return (
      <View className="flex-1 bg-affin-canvas items-center justify-center px-6">
        <Store size={36} color={AFFIN_THEME.teal} />
        <Text className="text-lg font-bold text-affin-ink mt-3 text-center">
          {t('sellerPortalTitle')}
        </Text>
        <Text className="text-sm text-affin-muted text-center mt-1.5 leading-5">
          Sign in with your seller account to create and manage your Discover Shops profile.
        </Text>
        <Pressable
          onPress={() => router.push('/auth')}
          className="mt-5 min-h-[48px] px-6 rounded-xl bg-affin-teal items-center justify-center"
        >
          <Text className="text-sm font-semibold text-white">
            {t('signInOrRegister')}
          </Text>
        </Pressable>
      </View>
    );
  }

  const isEligibleSeller =
    userProfile?.role === 'seller' ||
    userProfile?.role === 'admin' ||
    ownedShops.length > 0;

  return (
    <ScrollView
      className="flex-1 bg-affin-canvas"
      contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
      refreshControl={
        <RefreshControl
          refreshing={myShopsQuery.isRefetching}
          onRefresh={() => myShopsQuery.refetch()}
          tintColor={AFFIN_THEME.teal}
        />
      }
    >
      {/* Header Banner */}
      <View className="rounded-2xl bg-affin-teal p-5 mb-4">
        <Text className="text-xs font-semibold text-affin-emeraldBright">
          Affin Connect Merchant Directory
        </Text>
        <Text className="text-lg font-extrabold text-white mt-1">
          {t('sellerPortalTitle')}
        </Text>
        <Text className="text-xs text-white/80 mt-1 leading-5">
          {t('sellerPortalSubtitle')}
        </Text>

        {isEligibleSeller && (
          <Pressable
            onPress={() => router.push('/seller/shop-profile')}
            className="mt-4 min-h-[46px] rounded-xl bg-affin-surface flex-row items-center justify-center px-4"
            accessibilityRole="button"
          >
            <PlusCircle size={17} color={AFFIN_THEME.teal} />
            <Text className="text-xs font-bold text-affin-teal ml-2">
              {t('createShopProfileBtn')}
            </Text>
          </Pressable>
        )}
      </View>

      {!isEligibleSeller && (
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-4">
          <View className="flex-row items-center">
            <ShieldAlert size={18} color={AFFIN_THEME.honey} />
            <Text className="text-sm font-bold text-affin-ink ml-2">
              Seller Account Required
            </Text>
          </View>
          <Text className="text-xs text-affin-muted mt-1.5 leading-5">
            Your current account role is Customer. Register a Merchant / Seller account to publish a shop profile in Discover Shops.
          </Text>
        </View>
      )}

      {myShopsQuery.isLoading && ownedShops.length === 0 ? (
        <ActivityIndicator size="large" color={AFFIN_THEME.teal} style={{ marginTop: 32 }} />
      ) : ownedShops.length === 0 ? (
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-6 items-center">
          <Store size={32} color={AFFIN_THEME.muted} />
          <Text className="text-base font-bold text-affin-ink mt-3">
            No shop profile yet
          </Text>
          <Text className="text-xs text-affin-muted text-center mt-1 leading-5">
            Create your shop profile with your category, product types, Hawassa location, and contact phone—no individual product upload required.
          </Text>
          {isEligibleSeller && (
            <Pressable
              onPress={() => router.push('/seller/shop-profile')}
              className="mt-4 min-h-[46px] px-5 rounded-xl bg-affin-teal items-center justify-center"
            >
              <Text className="text-xs font-bold text-white">
                {t('createShopProfileBtn')}
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        ownedShops.map((shop) => {
          const verified = isVerifiedMerchantShop(shop);
          const availability = getShopAvailabilityStatus(shop);
          const categoryLabel = getShopDirectoryCategoryLabel(
            inferShopMainCategory(shop)
          );

          return (
            <View
              key={shop.shopId}
              className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-3.5"
            >
              <View className="flex-row items-center">
                <View className="w-14 h-14 rounded-xl overflow-hidden bg-affin-mintTint border border-affin-border mr-3">
                  <SafeImage
                    uri={shop.logoUrl}
                    fallbackLabel={shop.name}
                    className="w-14 h-14"
                  />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center">
                    <Text className="text-base font-bold text-affin-ink flex-shrink">
                      {shop.name}
                    </Text>
                    {verified && (
                      <View className="ml-1.5">
                        <BadgeCheck size={16} color={AFFIN_THEME.emerald} />
                      </View>
                    )}
                  </View>
                  <Text className="text-xs text-affin-muted mt-0.5">
                    {categoryLabel} · {shop.neighborhood}, {shop.city}
                  </Text>
                  <Text
                    className={`text-xs font-semibold mt-0.5 ${
                      verified ? 'text-affin-emerald' : 'text-affin-honey'
                    }`}
                  >
                    {verified
                      ? `Verified · ${availability.replace('_', ' ')}`
                      : `Verification: ${shop.verificationStatus || shop.status}`}
                  </Text>
                </View>
              </View>

              {!verified && (
                <View className="mt-3 rounded-xl bg-affin-honeyTint p-3">
                  <Text className="text-xs text-affin-ink leading-4">
                    {t('verificationPendingNotice')}
                  </Text>
                </View>
              )}

              {/* Quick Status Actions */}
              <View className="flex-row gap-2 mt-3.5">
                {(
                  [
                    ['active', t('shopActivateBtn')],
                    ['temporarily_closed', t('shopTempCloseBtn')],
                    ['inactive', t('shopDeactivateBtn')],
                  ] as const
                ).map(([st, label]) => {
                  const isCurrent = availability === st;
                  return (
                    <Pressable
                      key={st}
                      disabled={statusMutation.isPending}
                      onPress={() =>
                        statusMutation.mutate({
                          shopId: shop.shopId,
                          availabilityStatus: st,
                        })
                      }
                      className={`flex-1 min-h-[40px] rounded-xl items-center justify-center border ${
                        isCurrent
                          ? 'bg-affin-teal border-affin-teal'
                          : 'bg-affin-canvas border-affin-border'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          isCurrent ? 'text-white' : 'text-affin-ink'
                        }`}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Edit & View Actions */}
              <View className="flex-row gap-2 mt-2.5 pt-3 border-t border-affin-border">
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/seller/shop-profile',
                      params: { shopId: shop.shopId },
                    })
                  }
                  className="flex-1 min-h-[44px] rounded-xl bg-affin-mintTint border border-affin-teal flex-row items-center justify-center"
                >
                  <Edit3 size={15} color={AFFIN_THEME.teal} />
                  <Text className="text-xs font-bold text-affin-teal ml-1.5">
                    {t('editShopProfileBtn')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/shop/[shopId]',
                      params: { shopId: shop.shopId },
                    })
                  }
                  className="flex-1 min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border flex-row items-center justify-center"
                >
                  <Eye size={15} color={AFFIN_THEME.ink} />
                  <Text className="text-xs font-semibold text-affin-ink ml-1.5">
                    {t('viewShopBtn')}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
