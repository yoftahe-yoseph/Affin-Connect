import { Plus, Star } from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AFFIN_THEME } from '../constants/theme';
import { useApp } from '../context/AppContext';
import type { Product } from '../types';
import { formatETB } from '../utils/shopDirectory';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  onPressShop: (shopId: string) => void;
}

export function ProductCard({ product, onPressShop }: ProductCardProps) {
  const { addToCart, cart, t } = useApp();
  const inCart = cart.some((item) => item.product.productId === product.productId);

  return (
    <View className="flex-1 rounded-2xl bg-affin-surface border border-affin-border overflow-hidden">
      <Pressable
        onPress={() => onPressShop(product.shopId)}
        accessibilityRole="button"
        accessibilityLabel={`View ${product.name}`}
      >
        <View className="h-32 w-full bg-affin-mintTint">
          <SafeImage
            uri={product.imageUrl}
            fallbackLabel={product.name}
            className="w-full h-32"
          />
        </View>

        <View className="p-3">
          <Text numberOfLines={1} className="text-[11px] font-medium text-affin-muted">
            {product.shopName}
          </Text>
          <Text
            numberOfLines={2}
            className="text-sm font-bold text-affin-ink mt-0.5 leading-5 min-h-[40px]"
          >
            {product.name}
          </Text>

          <View className="flex-row items-center justify-between mt-2">
            <View>
              <Text className="text-sm font-bold text-affin-teal">
                {formatETB(product.price)}
              </Text>
              {typeof product.previousPrice === 'number' &&
                product.previousPrice > product.price && (
                  <Text className="text-[11px] text-affin-muted line-through">
                    {formatETB(product.previousPrice)}
                  </Text>
                )}
            </View>
            {typeof product.rating === 'number' && (
              <View className="flex-row items-center">
                <Star size={12} color={AFFIN_THEME.honey} fill={AFFIN_THEME.honey} />
                <Text className="text-xs font-semibold text-affin-ink ml-0.5">
                  {product.rating.toFixed(1)}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>

      <View className="px-3 pb-3">
        <Pressable
          onPress={() => addToCart(product, 1)}
          className={`min-h-[40px] rounded-xl flex-row items-center justify-center px-3 ${
            inCart
              ? 'bg-affin-mintTint border border-affin-emerald'
              : 'bg-affin-teal'
          }`}
          accessibilityRole="button"
          accessibilityLabel={`Add ${product.name} to cart`}
        >
          <Plus size={14} color={inCart ? AFFIN_THEME.emerald : AFFIN_THEME.white} />
          <Text
            className={`text-xs font-semibold ml-1 ${
              inCart ? 'text-affin-emerald' : 'text-white'
            }`}
          >
            {inCart ? t('addedToCart') : t('addToCart')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
