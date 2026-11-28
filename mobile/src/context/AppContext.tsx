import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translate } from '../constants/translations';
import { SEED_PRODUCTS, SEED_SHOPS } from '../data/seedData';
import { auth, isFirebaseConfigured, testFirestoreConnection } from '../services/firebase';
import {
  getUserProfileFromFirestore,
  saveUserProfileInFirestore,
  subscribeToProducts,
  subscribeToShops,
  subscribeToUserTradeChats,
} from '../services/firestore';
import type {
  CartItem,
  Coordinates,
  Product,
  Shop,
  SupportedLanguage,
  TradeChatThread,
  UserProfile,
  UserRole,
} from '../types';
import {
  calculateDistanceKm,
  getNeighborhoodCoordinates,
  getShopCoordinates,
  HAWASSA_CENTER,
  resolveClosestNeighborhood,
} from '../utils/hawassaCoordinates';

const STORAGE_KEYS = {
  LANGUAGE: 'affin_mobile_lang_v1',
  NEIGHBORHOOD: 'affin_mobile_neighborhood_v1',
  CART: 'affin_mobile_cart_v1',
} as const;

interface AppContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  t: (key: string, params?: Record<string, string | number>) => string;

  neighborhood: string;
  setNeighborhood: (area: string) => Promise<void>;
  userCoords: Coordinates;
  locationSource: 'gps' | 'neighborhood' | 'default';
  detectingLocation: boolean;
  detectGpsNeighborhood: () => Promise<{ neighborhood: string; ok: boolean; error?: string }>;
  shopDistanceById: Record<string, number>;

  shops: Shop[];
  products: Product[];
  shopsById: Record<string, Shop>;
  catalogLoading: boolean;

  firebaseUser: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  isFirebaseConfigured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    phoneNumber?: string;
    role: Extract<UserRole, 'customer' | 'seller'>;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  addToCart: (product: Product, quantity?: number) => void;
  updateCartQuantity: (productId: string, delta: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: (shopId?: string) => void;

  tradeChatThreads: TradeChatThread[];
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>('en');
  const [neighborhood, setNeighborhoodState] = useState<string>('All Hawassa');
  const [userCoords, setUserCoords] = useState<Coordinates>(HAWASSA_CENTER);
  const [locationSource, setLocationSource] = useState<'gps' | 'neighborhood' | 'default'>('default');
  const [detectingLocation, setDetectingLocation] = useState(false);

  const [shops, setShops] = useState<Shop[]>(SEED_SHOPS);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [tradeChatThreads, setTradeChatThreads] = useState<TradeChatThread[]>([]);

  // Restore persisted preferences & cart from AsyncStorage
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [savedLang, savedArea, savedCart] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.LANGUAGE),
          AsyncStorage.getItem(STORAGE_KEYS.NEIGHBORHOOD),
          AsyncStorage.getItem(STORAGE_KEYS.CART),
        ]);
        if (!active) return;
        if (savedLang === 'en' || savedLang === 'am' || savedLang === 'om' || savedLang === 'sid') {
          setLanguageState(savedLang);
        }
        if (savedArea && savedArea.trim()) {
          setNeighborhoodState(savedArea);
          if (savedArea !== 'All Hawassa') {
            setUserCoords(getNeighborhoodCoordinates(savedArea));
            setLocationSource('neighborhood');
          }
        }
        if (savedCart) {
          const parsed = JSON.parse(savedCart) as CartItem[];
          if (Array.isArray(parsed)) setCart(parsed);
        }
      } catch (err) {
        console.warn('AsyncStorage hydration skipped:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist cart changes
  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart)).catch(() => {});
  }, [cart]);

  // Firestore startup connection check + live catalog listeners
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    const unsubShops = subscribeToShops((nextShops) => {
      setShops(nextShops);
      setCatalogLoading(false);
    });
    const unsubProducts = subscribeToProducts((nextProducts) => {
      setProducts(nextProducts);
    });
    return () => {
      unsubShops();
      unsubProducts();
    };
  }, []);

  const loadOrSyncUserProfile = useCallback(async (user: User) => {
    const existing = await getUserProfileFromFirestore(user.uid).catch(() => null);
    if (existing) {
      setUserProfile(existing);
      return;
    }
    const now = new Date().toISOString();
    const fallbackProfile: UserProfile = {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'Affin Member',
      email: (user.email || '').toLowerCase(),
      phoneNumber: user.phoneNumber || undefined,
      role: 'customer',
      accountStatus: 'active',
      preferredLanguage: 'en',
      neighborhood: 'Piazza',
      createdAt: now,
      updatedAt: now,
    };
    setUserProfile(fallbackProfile);
    await saveUserProfileInFirestore(fallbackProfile).catch(() => {});
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadOrSyncUserProfile(user);
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadOrSyncUserProfile]);

  // Real-time Trade Chat threads subscription when signed in
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setTradeChatThreads([]);
      return;
    }
    return subscribeToUserTradeChats(firebaseUser.uid, setTradeChatThreads);
  }, [firebaseUser?.uid]);

  const setLanguage = useCallback(async (lang: SupportedLanguage) => {
    setLanguageState(lang);
    await AsyncStorage.setItem(STORAGE_KEYS.LANGUAGE, lang).catch(() => {});
  }, []);

  const setNeighborhood = useCallback(async (area: string) => {
    const clean = area.trim() || 'All Hawassa';
    setNeighborhoodState(clean);
    setUserCoords(getNeighborhoodCoordinates(clean));
    setLocationSource(clean === 'All Hawassa' ? 'default' : 'neighborhood');
    await AsyncStorage.setItem(STORAGE_KEYS.NEIGHBORHOOD, clean).catch(() => {});
  }, []);

  const detectGpsNeighborhood = useCallback(async () => {
    setDetectingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return {
          neighborhood,
          ok: false,
          error: 'Location permission denied. Choose your Hawassa neighborhood manually.',
        };
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords: Coordinates = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      const closest = resolveClosestNeighborhood(coords.lat, coords.lng);
      setUserCoords(coords);
      setNeighborhoodState(closest.neighborhood);
      setLocationSource('gps');
      await AsyncStorage.setItem(STORAGE_KEYS.NEIGHBORHOOD, closest.neighborhood).catch(() => {});
      return { neighborhood: closest.neighborhood, ok: true };
    } catch (error) {
      return {
        neighborhood,
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to detect GPS location right now.',
      };
    } finally {
      setDetectingLocation(false);
    }
  }, [neighborhood]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) {
      throw new Error('Firebase Auth is not configured. Add EXPO_PUBLIC_FIREBASE_* values in mobile/.env.');
    }
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await loadOrSyncUserProfile(cred.user);
  }, [loadOrSyncUserProfile]);

  const registerWithEmail = useCallback(
    async (params: {
      displayName: string;
      email: string;
      password: string;
      phoneNumber?: string;
      role: Extract<UserRole, 'customer' | 'seller'>;
    }) => {
      if (!auth) {
        throw new Error('Firebase Auth is not configured. Add EXPO_PUBLIC_FIREBASE_* values in mobile/.env.');
      }
      const cred = await createUserWithEmailAndPassword(
        auth,
        params.email.trim(),
        params.password
      );
      if (params.displayName.trim()) {
        await updateProfile(cred.user, { displayName: params.displayName.trim() }).catch(() => {});
      }
      const now = new Date().toISOString();
      const profile: UserProfile = {
        uid: cred.user.uid,
        displayName: params.displayName.trim(),
        email: params.email.trim().toLowerCase(),
        ...(params.phoneNumber?.trim() ? { phoneNumber: params.phoneNumber.trim() } : {}),
        role: params.role,
        accountStatus: 'active',
        preferredLanguage: language,
        neighborhood: neighborhood === 'All Hawassa' ? 'Piazza' : neighborhood,
        createdAt: now,
        updatedAt: now,
      };
      await saveUserProfileInFirestore(profile);
      setUserProfile(profile);
    },
    [language, neighborhood]
  );

  const signOut = useCallback(async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
    setUserProfile(null);
  }, []);

  const refreshUserProfile = useCallback(async () => {
    if (!firebaseUser) return;
    await loadOrSyncUserProfile(firebaseUser);
  }, [firebaseUser, loadOrSyncUserProfile]);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.productId === product.productId);
      if (existing) {
        return prev.map((item) =>
          item.product.productId === product.productId
            ? { ...item, quantity: Math.min(product.stock || 99, item.quantity + quantity) }
            : item
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: Math.max(1, quantity),
          shopId: product.shopId,
          unitPrice: product.price,
        },
      ];
    });
  }, []);

  const updateCartQuantity = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.productId !== productId));
  }, []);

  const clearCart = useCallback((shopId?: string) => {
    if (!shopId) {
      setCart([]);
      return;
    }
    setCart((prev) => prev.filter((item) => item.shopId !== shopId));
  }, []);

  const shopsById = useMemo(() => {
    const map: Record<string, Shop> = {};
    for (const s of shops) {
      map[s.shopId] = s;
    }
    return map;
  }, [shops]);

  const shopDistanceById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const shop of shops) {
      const coords = getShopCoordinates(
        shop.shopId,
        shop.neighborhood,
        shop.latitude,
        shop.longitude
      );
      map[shop.shopId] = calculateDistanceKm(userCoords, coords);
    }
    return map;
  }, [shops, userCoords]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      t,
      neighborhood,
      setNeighborhood,
      userCoords,
      locationSource,
      detectingLocation,
      detectGpsNeighborhood,
      shopDistanceById,
      shops,
      products,
      shopsById,
      catalogLoading,
      firebaseUser,
      userProfile,
      authReady,
      isFirebaseConfigured,
      signInWithEmail,
      registerWithEmail,
      signOut,
      refreshUserProfile,
      cart,
      cartCount,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      tradeChatThreads,
    }),
    [
      language,
      setLanguage,
      t,
      neighborhood,
      setNeighborhood,
      userCoords,
      locationSource,
      detectingLocation,
      detectGpsNeighborhood,
      shopDistanceById,
      shops,
      products,
      shopsById,
      catalogLoading,
      firebaseUser,
      userProfile,
      authReady,
      signInWithEmail,
      registerWithEmail,
      signOut,
      refreshUserProfile,
      cart,
      cartCount,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      tradeChatThreads,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
