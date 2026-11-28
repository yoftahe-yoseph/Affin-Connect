import '../global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AFFIN_THEME } from '../src/constants/theme';
import { AppProvider } from '../src/context/AppContext';

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            retry: 1,
          },
        },
      })
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <StatusBar style="dark" backgroundColor={AFFIN_THEME.canvas} />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: AFFIN_THEME.surface },
              headerTintColor: AFFIN_THEME.ink,
              headerTitleStyle: { fontWeight: '700', fontSize: 16 },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: AFFIN_THEME.canvas },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="shop/[shopId]"
              options={{ title: 'Shop Profile', headerBackTitle: 'Back' }}
            />
            <Stack.Screen
              name="chat/[threadId]"
              options={{ title: 'Chat with Owner', headerBackTitle: 'Back' }}
            />
            <Stack.Screen
              name="seller/index"
              options={{ title: 'Seller Portal', headerBackTitle: 'Back' }}
            />
            <Stack.Screen
              name="seller/shop-profile"
              options={{ title: 'Shop Profile', headerBackTitle: 'Back' }}
            />
            <Stack.Screen
              name="inbox"
              options={{ title: 'Messages', headerBackTitle: 'Back' }}
            />
            <Stack.Screen
              name="auth"
              options={{
                title: 'Sign In',
                presentation: 'modal',
              }}
            />
          </Stack>
        </AppProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
