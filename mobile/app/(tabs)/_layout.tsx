import { Tabs } from 'expo-router';
import { Home, Menu, ShoppingBag, Store } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { AFFIN_THEME } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';

export default function TabLayout() {
  const { t, cartCount } = useApp();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: AFFIN_THEME.teal,
        tabBarInactiveTintColor: AFFIN_THEME.muted,
        tabBarStyle: {
          backgroundColor: AFFIN_THEME.surface,
          borderTopColor: AFFIN_THEME.border,
          borderTopWidth: 1,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('navHome'),
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="shops"
        options={{
          title: t('navDiscoverShops'),
          tabBarIcon: ({ color, size }) => <Store size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: t('navCart'),
          tabBarIcon: ({ color, size }) => (
            <View className="relative">
              <ShoppingBag size={size} color={color} />
              {cartCount > 0 && (
                <View className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-affin-emerald items-center justify-center">
                  <Text className="text-[10px] font-bold text-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </Text>
                </View>
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('navMore'),
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
