import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Camera,
  Eye,
  LocateFixed,
  Plus,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeImage } from '../../src/components/SafeImage';
import { AFFIN_THEME } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import {
  createShopProfileApi,
  MobileApiError,
  updateShopProfileApi,
} from '../../src/services/api';
import type { PreferredContactMethod, ShopAvailabilityStatus } from '../../src/types';
import {
  HAWASSA_NEIGHBORHOODS,
  resolveClosestNeighborhood,
} from '../../src/utils/hawassaCoordinates';
import {
  getShopDirectoryCategoryLabel,
  MAX_IMAGE_UPLOAD_DATA_URL_LENGTH,
  SHOP_DIRECTORY_CATEGORIES,
  validateShopProfilePayload,
} from '../../src/utils/shopDirectory';

export default function SellerShopProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { shopId } = useLocalSearchParams<{ shopId?: string }>();
  const { t, shopsById, firebaseUser, userProfile } = useApp();

  const existingShop = shopId ? shopsById[shopId] : undefined;
  const isEditing = Boolean(existingShop);

  const [name, setName] = useState(existingShop?.name ?? '');
  const [mainCategory, setMainCategory] = useState(existingShop?.mainCategory ?? 'coffee');
  const [productTypes, setProductTypes] = useState<string[]>(
    existingShop?.productTypes ?? []
  );
  const [productTypeInput, setProductTypeInput] = useState('');
  const [description, setDescription] = useState(existingShop?.description ?? '');
  const [region, setRegion] = useState(existingShop?.region ?? 'Sidama Region');
  const [city, setCity] = useState(existingShop?.city ?? 'Hawassa');
  const [subCity, setSubCity] = useState(existingShop?.subCity ?? '');
  const [neighborhood, setNeighborhood] = useState(existingShop?.neighborhood ?? 'Piazza');
  const [address, setAddress] = useState(existingShop?.address ?? '');
  const [operatingHours, setOperatingHours] = useState(
    existingShop?.operatingHours ?? 'Mon–Sat · 8:00 AM – 7:00 PM'
  );
  const [latitude, setLatitude] = useState<number | null>(existingShop?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(existingShop?.longitude ?? null);

  const accountPhoneDefault =
    existingShop?.phoneNumber ||
    userProfile?.phoneNumber ||
    firebaseUser?.phoneNumber ||
    '';
  const [phoneNumber, setPhoneNumber] = useState(accountPhoneDefault);
  const [publishBusinessPhone, setPublishBusinessPhone] = useState(
    Boolean(existingShop?.publishBusinessPhone)
  );
  const [businessPhoneNumber, setBusinessPhoneNumber] = useState(
    existingShop?.businessPhoneNumber ?? ''
  );
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>(existingShop?.preferredContactMethod ?? 'both');
  const [availabilityStatus, setAvailabilityStatus] =
    useState<ShopAvailabilityStatus>(existingShop?.availabilityStatus ?? 'active');

  const [logoUrl, setLogoUrl] = useState(existingShop?.logoUrl ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(existingShop?.coverImageUrl ?? '');
  const [showPreview, setShowPreview] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const addProductType = () => {
    const clean = productTypeInput.trim();
    if (clean.length < 2) return;
    if (productTypes.length >= 12) {
      Alert.alert('Limit Reached', 'You can add up to 12 product types.');
      return;
    }
    if (!productTypes.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setProductTypes((prev) => [...prev, clean]);
    }
    setProductTypeInput('');
  };

  const pickImageAsset = async (target: 'logo' | 'cover') => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Needed', 'Allow photo library access to upload your shop photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'logo' ? [1, 1] : [16, 9],
      quality: 0.35,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      Alert.alert('Image Error', 'Could not read image data.');
      return;
    }
    const dataUrl = `data:image/jpeg;base64,${asset.base64}`;
    if (dataUrl.length > MAX_IMAGE_UPLOAD_DATA_URL_LENGTH) {
      Alert.alert(
        'Image Too Large',
        'Please pick a smaller photo (under 150 KB compressed) or paste an HTTPS image URL.'
      );
      return;
    }
    if (target === 'logo') setLogoUrl(dataUrl);
    else setCoverImageUrl(dataUrl);
  };

  const captureGpsCoordinates = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Denied', 'Allow location permission to tag your shop GPS coordinates.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      setLatitude(lat);
      setLongitude(lng);
      const nearest = resolveClosestNeighborhood(lat, lng);
      setNeighborhood(nearest.neighborhood);
    } catch {
      Alert.alert('GPS Error', 'Could not read current GPS coordinates.');
    } finally {
      setLocating(false);
    }
  };

  const handleSave = async () => {
    const payload = {
      name,
      mainCategory,
      productTypes,
      description,
      region,
      city,
      subCity,
      neighborhood,
      address,
      operatingHours,
      latitude,
      longitude,
      phoneNumber,
      businessPhoneNumber: publishBusinessPhone ? businessPhoneNumber : undefined,
      publishBusinessPhone,
      preferredContactMethod,
      availabilityStatus,
      logoUrl: logoUrl.trim() || undefined,
      coverImageUrl: coverImageUrl.trim() || undefined,
    };

    const validation = validateShopProfilePayload(payload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      const firstErr = Object.values(validation.errors)[0];
      Alert.alert('Please Check Form', firstErr || 'Review the highlighted fields.');
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      if (isEditing && existingShop) {
        await updateShopProfileApi(existingShop.shopId, payload);
        Alert.alert('Shop Updated', 'Your shop profile has been updated.');
      } else {
        const res = await createShopProfileApi(payload);
        Alert.alert(
          'Shop Profile Created',
          res.verificationRequired
            ? 'Your shop profile was saved! Complete seller verification to publish publicly in Discover Shops.'
            : 'Your shop profile is now live in Discover Shops.'
        );
      }
      queryClient.invalidateQueries({ queryKey: ['my-shops'] });
      queryClient.invalidateQueries({ queryKey: ['discover-shops'] });
      router.back();
    } catch (error) {
      if (error instanceof MobileApiError && error.fieldErrors) {
        setFieldErrors(error.fieldErrors);
      }
      Alert.alert(
        'Save Failed',
        error instanceof Error ? error.message : 'Unable to save shop profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  const previewCategoryLabel = useMemo(
    () => getShopDirectoryCategoryLabel(mainCategory),
    [mainCategory]
  );

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-affin-canvas"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen
        options={{
          title: isEditing ? t('editShopProfileBtn') : t('createShopProfileBtn'),
          headerRight: () => (
            <Pressable
              onPress={() => setShowPreview((p) => !p)}
              className="px-2 py-1 flex-row items-center"
            >
              <Eye size={16} color={AFFIN_THEME.teal} />
              <Text className="text-xs font-bold text-affin-teal ml-1">
                {showPreview ? t('hideShopPreviewBtn') : t('previewShopProfileBtn')}
              </Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 44 }}>
        {/* Live Customer Directory Preview */}
        {showPreview && (
          <View className="rounded-2xl bg-affin-surface border border-affin-emerald p-4 mb-4">
            <Text className="text-xs font-bold text-affin-emerald mb-2">
              Customer Directory Preview
            </Text>
            <View className="flex-row items-center">
              <View className="w-12 h-12 rounded-xl overflow-hidden bg-affin-mintTint mr-3">
                <SafeImage
                  uri={logoUrl}
                  fallbackLabel={name || 'Shop'}
                  className="w-12 h-12"
                />
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold text-affin-ink">
                  {name || 'Your Shop Name'}
                </Text>
                <Text className="text-xs text-affin-muted">
                  {previewCategoryLabel} · {neighborhood}, {city}
                </Text>
              </View>
            </View>
            {!!productTypes.length && (
              <Text className="text-xs font-medium text-affin-teal mt-2">
                {productTypes.join(' · ')}
              </Text>
            )}
            {!!description && (
              <Text className="text-xs text-affin-muted mt-1.5" numberOfLines={2}>
                {description}
              </Text>
            )}
          </View>
        )}

        {/* Branding Photos (expo-image-picker) */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-4">
          <Text className="text-sm font-bold text-affin-ink mb-3">
            Shop Branding Photos
          </Text>
          <View className="flex-row gap-3">
            <Pressable
              onPress={() => pickImageAsset('logo')}
              className="flex-1 min-h-[96px] rounded-xl bg-affin-canvas border border-affin-border items-center justify-center p-3"
            >
              {logoUrl ? (
                <SafeImage uri={logoUrl} className="w-16 h-16 rounded-xl" />
              ) : (
                <Camera size={22} color={AFFIN_THEME.teal} />
              )}
              <Text className="text-xs font-semibold text-affin-teal mt-2">
                Pick Shop Logo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => pickImageAsset('cover')}
              className="flex-1 min-h-[96px] rounded-xl bg-affin-canvas border border-affin-border items-center justify-center p-3"
            >
              {coverImageUrl ? (
                <SafeImage uri={coverImageUrl} className="w-24 h-16 rounded-xl" />
              ) : (
                <Camera size={22} color={AFFIN_THEME.muted} />
              )}
              <Text className="text-xs font-semibold text-affin-ink mt-2">
                Pick Cover (Optional)
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Core Identity & Category */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-4">
          <Text className="text-xs font-bold text-affin-muted mb-1.5">Shop Name *</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Sidama Heritage Roasters"
            placeholderTextColor={AFFIN_THEME.muted}
            className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
          />
          {!!fieldErrors.name && (
            <Text className="text-xs text-affin-danger mt-1">{fieldErrors.name}</Text>
          )}

          <Text className="text-xs font-bold text-affin-muted mt-4 mb-2">
            Main Shop Category *
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {SHOP_DIRECTORY_CATEGORIES.map((cat) => {
              const selected = mainCategory === cat.slug;
              return (
                <Pressable
                  key={cat.slug}
                  onPress={() => setMainCategory(cat.slug)}
                  className={`min-h-[38px] px-3 rounded-xl items-center justify-center border ${
                    selected
                      ? 'bg-affin-teal border-affin-teal'
                      : 'bg-affin-canvas border-affin-border'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      selected ? 'text-white' : 'text-affin-ink'
                    }`}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Types of Products Sold */}
          <Text className="text-xs font-bold text-affin-muted mt-4 mb-1.5">
            Types of Products Sold * (No individual listings required)
          </Text>
          <View className="flex-row gap-2">
            <TextInput
              value={productTypeInput}
              onChangeText={setProductTypeInput}
              onSubmitEditing={addProductType}
              placeholder="e.g. Roasted Coffee, Chargers, Netela..."
              placeholderTextColor={AFFIN_THEME.muted}
              className="flex-1 min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
            />
            <Pressable
              onPress={addProductType}
              className="min-h-[44px] px-4 rounded-xl bg-affin-mintTint border border-affin-teal flex-row items-center justify-center"
            >
              <Plus size={15} color={AFFIN_THEME.teal} />
              <Text className="text-xs font-bold text-affin-teal ml-1">Add</Text>
            </Pressable>
          </View>
          {!!fieldErrors.productTypes && (
            <Text className="text-xs text-affin-danger mt-1">{fieldErrors.productTypes}</Text>
          )}

          {productTypes.length > 0 && (
            <View className="flex-row flex-wrap gap-2 mt-2.5">
              {productTypes.map((item) => (
                <Pressable
                  key={item}
                  onPress={() =>
                    setProductTypes((prev) => prev.filter((x) => x !== item))
                  }
                  className="flex-row items-center px-3 py-1.5 rounded-lg bg-affin-mintTint border border-affin-border"
                >
                  <Text className="text-xs font-semibold text-affin-teal mr-1.5">
                    {item}
                  </Text>
                  <X size={13} color={AFFIN_THEME.teal} />
                </Pressable>
              ))}
            </View>
          )}

          <Text className="text-xs font-bold text-affin-muted mt-4 mb-1.5">
            Shop Description *
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Tell Hawassa customers what your shop specializes in..."
            placeholderTextColor={AFFIN_THEME.muted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="min-h-[96px] rounded-xl bg-affin-canvas border border-affin-border p-3.5 text-sm text-affin-ink"
          />
          {!!fieldErrors.description && (
            <Text className="text-xs text-affin-danger mt-1">{fieldErrors.description}</Text>
          )}
        </View>

        {/* Location & Optional GPS */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-sm font-bold text-affin-ink">
              Shop Location
            </Text>
            <Pressable
              onPress={captureGpsCoordinates}
              disabled={locating}
              className="min-h-[36px] px-3 rounded-xl bg-affin-mintTint border border-affin-border flex-row items-center"
            >
              {locating ? (
                <ActivityIndicator size="small" color={AFFIN_THEME.teal} />
              ) : (
                <LocateFixed size={14} color={AFFIN_THEME.teal} />
              )}
              <Text className="text-xs font-semibold text-affin-teal ml-1.5">
                Tag GPS
              </Text>
            </Pressable>
          </View>

          <Text className="text-xs font-bold text-affin-muted mb-1.5">Neighborhood *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
          >
            {HAWASSA_NEIGHBORHOODS.map((area) => (
              <Pressable
                key={area}
                onPress={() => setNeighborhood(area)}
                className={`min-h-[36px] px-3 rounded-xl items-center justify-center border ${
                  neighborhood === area
                    ? 'bg-affin-teal border-affin-teal'
                    : 'bg-affin-canvas border-affin-border'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    neighborhood === area ? 'text-white' : 'text-affin-ink'
                  }`}
                >
                  {area}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text className="text-xs font-bold text-affin-muted mt-3 mb-1.5">
            Street / Building / Stall Location *
          </Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="e.g. Near St. Gabriel Cathedral, Ground Floor Shop 4"
            placeholderTextColor={AFFIN_THEME.muted}
            className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
          />
          {!!fieldErrors.address && (
            <Text className="text-xs text-affin-danger mt-1">{fieldErrors.address}</Text>
          )}

          <View className="flex-row gap-2.5 mt-3">
            <View className="flex-1">
              <Text className="text-xs font-bold text-affin-muted mb-1">City</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                className="min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border px-3 text-sm text-affin-ink"
              />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-bold text-affin-muted mb-1">Sub-City</Text>
              <TextInput
                value={subCity}
                onChangeText={setSubCity}
                placeholder="Optional"
                placeholderTextColor={AFFIN_THEME.muted}
                className="min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border px-3 text-sm text-affin-ink"
              />
            </View>
          </View>

          <Text className="text-xs font-bold text-affin-muted mt-3 mb-1">Region</Text>
          <TextInput
            value={region}
            onChangeText={setRegion}
            className="min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border px-3 text-sm text-affin-ink"
          />

          <Text className="text-xs font-bold text-affin-muted mt-3 mb-1">
            Opening Hours (Optional)
          </Text>
          <TextInput
            value={operatingHours}
            onChangeText={setOperatingHours}
            placeholder="Mon–Sat · 8:00 AM – 7:00 PM"
            placeholderTextColor={AFFIN_THEME.muted}
            className="min-h-[44px] rounded-xl bg-affin-canvas border border-affin-border px-3 text-sm text-affin-ink"
          />

          {latitude !== null && longitude !== null && (
            <Text className="text-xs text-affin-emerald font-medium mt-2">
              GPS tagged: {latitude}, {longitude}
            </Text>
          )}
        </View>

        {/* Contact Phone & Availability Status */}
        <View className="rounded-2xl bg-affin-surface border border-affin-border p-4 mb-5">
          <Text className="text-sm font-bold text-affin-ink mb-3">
            Contact & Availability
          </Text>

          <Text className="text-xs font-bold text-affin-muted mb-1">
            Registered Owner Phone (Default for Call Shop) *
          </Text>
          <TextInput
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            placeholder="+251911234567 or 0911234567"
            placeholderTextColor={AFFIN_THEME.muted}
            keyboardType="phone-pad"
            className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
          />
          {!!fieldErrors.phoneNumber && (
            <Text className="text-xs text-affin-danger mt-1">{fieldErrors.phoneNumber}</Text>
          )}

          <View className="flex-row items-center justify-between mt-4">
            <Text className="text-xs font-semibold text-affin-ink flex-1 pr-3">
              Publish a separate business contact number
            </Text>
            <Switch
              value={publishBusinessPhone}
              onValueChange={setPublishBusinessPhone}
              trackColor={{ false: AFFIN_THEME.border, true: AFFIN_THEME.emerald }}
            />
          </View>

          {publishBusinessPhone && (
            <View className="mt-2.5">
              <TextInput
                value={businessPhoneNumber}
                onChangeText={setBusinessPhoneNumber}
                placeholder="Business phone (e.g. +251916000111)"
                placeholderTextColor={AFFIN_THEME.muted}
                keyboardType="phone-pad"
                className="min-h-[46px] rounded-xl bg-affin-canvas border border-affin-border px-3.5 text-sm text-affin-ink"
              />
              {!!fieldErrors.businessPhoneNumber && (
                <Text className="text-xs text-affin-danger mt-1">
                  {fieldErrors.businessPhoneNumber}
                </Text>
              )}
            </View>
          )}

          <Text className="text-xs font-bold text-affin-muted mt-4 mb-2">
            Preferred Contact Method
          </Text>
          <View className="flex-row gap-2">
            {(
              [
                ['both', 'Phone & Chat'],
                ['phone', 'Phone Call'],
                ['chat', 'In-App Chat'],
              ] as const
            ).map(([method, label]) => (
              <Pressable
                key={method}
                onPress={() => setPreferredContactMethod(method)}
                className={`flex-1 min-h-[40px] rounded-xl items-center justify-center border ${
                  preferredContactMethod === method
                    ? 'bg-affin-teal border-affin-teal'
                    : 'bg-affin-canvas border-affin-border'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    preferredContactMethod === method ? 'text-white' : 'text-affin-ink'
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="text-xs font-bold text-affin-muted mt-4 mb-2">
            Shop Status
          </Text>
          <View className="flex-row gap-2">
            {(
              [
                ['active', 'Active'],
                ['temporarily_closed', 'Temp. Closed'],
                ['inactive', 'Inactive'],
              ] as const
            ).map(([st, label]) => (
              <Pressable
                key={st}
                onPress={() => setAvailabilityStatus(st)}
                className={`flex-1 min-h-[40px] rounded-xl items-center justify-center border ${
                  availabilityStatus === st
                    ? 'bg-affin-teal border-affin-teal'
                    : 'bg-affin-canvas border-affin-border'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    availabilityStatus === st ? 'text-white' : 'text-affin-ink'
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Submit Button */}
        <Pressable
          onPress={handleSave}
          disabled={saving}
          className="min-h-[52px] rounded-xl bg-affin-teal items-center justify-center"
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator color={AFFIN_THEME.white} />
          ) : (
            <Text className="text-sm font-bold text-white">
              {t('saveProfileBtn')}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
