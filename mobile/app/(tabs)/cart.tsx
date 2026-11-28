import { useRouter } from 'expo-router';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SafeImage } from '../../src/components/SafeImage';
import { AFFIN_THEME } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { saveOrderInFirestore } from '../../src/services/firestore';
import type { Order } from '../../src/types';
import { calculateMobileCartTotals, formatETB } from '../../src/utils/shopDirectory';

export default function CartScreen() {
  const router = useRouter();
  const {
    t,
    cart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    shopsById,
    neighborhood,
    firebaseUser,
    userProfile,
  } = useApp();

  const [fulfillment, setFulfillment] = useState<'delivery' | 'pickup'>('delivery');
  const [promoInput, setPromoInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const summary = useMemo(
    () => calculateMobileCartTotals(cart, fulfillment, appliedCode),
    [cart, fulfillment, appliedCode]
  );

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (!firebaseUser) {
      Alert.alert(t('placeOrder'), 'Please sign in to place your Hawassa order.', [
        { text: t('cancel'), style: 'cancel' },
        { text: t('signInOrRegister'), onPress: () => router.push('/auth') },
      ]);
      return;
    }

    setSubmitting(true);
    try {
      const primaryShopId = cart[0].shopId;
      const primaryShop = shopsById[primaryShopId];
      const now = new Date().toISOString();
      const pin = String(Math.floor(1000 + Math.random() * 9000));
      const order: Order = {
        orderId: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        customerUid: firebaseUser.uid,
        customerName: userProfile?.displayName || firebaseUser.displayName || 'Customer',
        customerPhone: userProfile?.phoneNumber || '+251911000000',
        shopId: primaryShopId,
        shopOwnerUid: primaryShop?.ownerUid,
        shopName: primaryShop?.name || cart[0].product.shopName,
        items: cart.map((item) => ({
          productId: item.product.productId,
          name: item.product.name,
          price: item.unitPrice ?? item.product.price,
          quantity: item.quantity,
          imageUrl: item.product.imageUrl,
        })),
        subtotal: summary.subtotal,
        discountAmount: summary.discountAmount,
        ...(summary.appliedPromo ? { promoCode: summary.appliedPromo } : {}),
        deliveryFee: summary.deliveryFee,
        totalAmount: summary.totalAmount,
        currency: 'ETB',
        fulfillmentMethod: fulfillment,
        neighborhood: neighborhood === 'All Hawassa' ? 'Piazza' : neighborhood,
        paymentMethod: fulfillment === 'delivery' ? 'cash_on_delivery' : 'pay_at_pickup',
        paymentStatus: 'pending',
        deliveryPin: pin,
        orderStatus: 'pending',
        createdAt: now,
        updatedAt: now,
      };
      await saveOrderInFirestore(order);
      clearCart();
      Alert.alert(
        t('orderSuccessTitle'),
        `${t('orderSuccessBody')}\n\nDelivery PIN: ${pin}`
      );
    } catch (error) {
      Alert.alert(
        'Order Error',
        error instanceof Error ? error.message : 'Unable to submit your order right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-affin-canvas" edges={['top']}>
      <View className="px-4 py-3.5 bg-affin-surface border-b border-affin-border flex-row items-center justify-between">
        <Text className="text-xl font-extrabold text-affin-ink">
          {t('cartTitle')}
        </Text>
        {cart.length > 0 && (
          <Pressable
            onPress={() => clearCart()}
            className="min-h-[36px] px-3 rounded-lg bg-affin-canvas border border-affin-border items-center justify-center"
            accessibilityRole="button"
          >
            <Text className="text-xs font-semibold text-affin-muted">Clear</Text>
          </Pressable>
        )}
      </View>

      {cart.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <View className="w-16 h-16 rounded-2xl bg-affin-mintTint items-center justify-center mb-4">
            <ShoppingBag size={30} color={AFFIN_THEME.teal} />
          </View>
          <Text className="text-lg font-bold text-affin-ink text-center">
            {t('cartEmpty')}
          </Text>
          <Text className="text-sm text-affin-muted text-center mt-2 leading-5">
            {t('cartEmptyDesc')}
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/shops')}
            className="mt-6 min-h-[48px] px-6 rounded-xl bg-affin-teal items-center justify-center"
            accessibilityRole="button"
          >
            <Text className="text-sm font-semibold text-white">
              {t('startShopping')}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        >
          {cart.map((item) => (
            <View
              key={item.product.productId}
              className="flex-row items-center rounded-2xl bg-affin-surface border border-affin-border p-3 mb-3"
            >
              <View className="w-16 h-16 rounded-xl overflow-hidden bg-affin-mintTint mr-3">
                <SafeImage
                  uri={item.product.imageUrl}
                  fallbackLabel={item.product.name}
                  className="w-16 h-16"
                />
              </View>
              <View className="flex-1 mr-2">
                <Text numberOfLines={1} className="text-xs text-affin-muted">
                  {item.product.shopName}
                </Text>
                <Text numberOfLines={2} className="text-sm font-bold text-affin-ink">
                  {item.product.name}
                </Text>
                <Text className="text-sm font-bold text-affin-teal mt-1">
                  {formatETB((item.unitPrice ?? item.product.price) * item.quantity)}
                </Text>
              </View>

              <View className="items-end justify-between">
                <Pressable
                  onPress={() => removeFromCart(item.product.productId)}
                  className="p-2"
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.product.name}`}
                >
                  <Trash2 size={16} color={AFFIN_THEME.muted} />
                </Pressable>
                <View className="flex-row items-center bg-affin-canvas rounded-xl border border-affin-border mt-2">
                  <Pressable
                    onPress={() => updateCartQuantity(item.product.productId, -1)}
                    className="w-9 h-9 items-center justify-center"
                    accessibilityRole="button"
                  >
                    <Minus size={14} color={AFFIN_THEME.ink} />
                  </Pressable>
                  <Text className="text-xs font-bold text-affin-ink px-2">
                    {item.quantity}
                  </Text>
                  <Pressable
                    onPress={() => updateCartQuantity(item.product.productId, 1)}
                    className="w-9 h-9 items-center justify-center"
                    accessibilityRole="button"
                  >
                    <Plus size={14} color={AFFIN_THEME.ink} />
                  </Pressable>
                </View>
              </View>
            </View>
          ))}

          {/* Fulfillment Method */}
          <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mt-1">
            <Text className="text-xs font-bold text-affin-muted mb-2.5">
              {t('fulfillment')}
            </Text>
            <View className="flex-row gap-2">
              {(['delivery', 'pickup'] as const).map((mode) => (
                <Pressable
                  key={mode}
                  onPress={() => setFulfillment(mode)}
                  className={`flex-1 min-h-[44px] rounded-xl items-center justify-center border ${
                    fulfillment === mode
                      ? 'bg-affin-teal border-affin-teal'
                      : 'bg-affin-canvas border-affin-border'
                  }`}
                  accessibilityRole="button"
                >
                  <Text
                    className={`text-xs font-semibold ${
                      fulfillment === mode ? 'text-white' : 'text-affin-ink'
                    }`}
                  >
                    {mode === 'delivery' ? t('deliveryShort') : t('pickupShort')}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Promo Code */}
            <View className="flex-row items-center gap-2 mt-4">
              <TextInput
                value={promoInput}
                onChangeText={setPromoInput}
                placeholder={t('promoPlaceholder')}
                placeholderTextColor={AFFIN_THEME.muted}
                autoCapitalize="characters"
                className="flex-1 min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border px-3 text-xs text-affin-ink"
              />
              <Pressable
                onPress={() => setAppliedCode(promoInput.trim())}
                className="min-h-[44px] px-4 rounded-xl bg-affin-mintTint border border-affin-teal items-center justify-center"
                accessibilityRole="button"
              >
                <Text className="text-xs font-bold text-affin-teal">
                  {t('applyCode')}
                </Text>
              </Pressable>
            </View>
            {!!summary.promoError && (
              <Text className="text-xs text-affin-terracotta mt-1.5">
                {summary.promoError}
              </Text>
            )}
          </View>

          {/* Totals */}
          <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mt-3">
            <View className="flex-row justify-between py-1">
              <Text className="text-sm text-affin-muted">{t('subtotal')}</Text>
              <Text className="text-sm font-semibold text-affin-ink">
                {formatETB(summary.subtotal)}
              </Text>
            </View>
            {summary.discountAmount > 0 && (
              <View className="flex-row justify-between py-1">
                <Text className="text-sm text-affin-emerald">{t('discount')}</Text>
                <Text className="text-sm font-semibold text-affin-emerald">
                  -{formatETB(summary.discountAmount)}
                </Text>
              </View>
            )}
            <View className="flex-row justify-between py-1">
              <Text className="text-sm text-affin-muted">{t('deliveryFee')}</Text>
              <Text className="text-sm font-semibold text-affin-ink">
                {summary.deliveryFee === 0 ? t('free') : formatETB(summary.deliveryFee)}
              </Text>
            </View>
            <View className="flex-row justify-between pt-3 mt-2 border-t border-affin-border">
              <Text className="text-base font-bold text-affin-ink">{t('total')}</Text>
              <Text className="text-lg font-extrabold text-affin-teal">
                {formatETB(summary.totalAmount)}
              </Text>
            </View>

            <Pressable
              onPress={handlePlaceOrder}
              disabled={submitting}
              className="mt-4 min-h-[50px] rounded-xl bg-affin-teal items-center justify-center flex-row"
              accessibilityRole="button"
            >
              {submitting ? (
                <ActivityIndicator color={AFFIN_THEME.white} />
              ) : (
                <Text className="text-sm font-bold text-white">
                  {t('placeOrder')} · {formatETB(summary.totalAmount)}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
