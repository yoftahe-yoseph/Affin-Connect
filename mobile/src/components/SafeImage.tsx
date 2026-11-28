import { Image, type ImageContentFit } from 'expo-image';
import { Store } from 'lucide-react-native';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { AFFIN_THEME } from '../constants/theme';
import { API_BASE_URL } from '../services/api';
import { resolveAssetUri } from '../utils/shopDirectory';

interface SafeImageProps {
  uri?: string | null;
  fallbackLabel?: string;
  className?: string;
  contentFit?: ImageContentFit;
  accessibilityLabel?: string;
}

export function SafeImage({
  uri,
  fallbackLabel,
  className = 'w-full h-full',
  contentFit = 'cover',
  accessibilityLabel,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUri(uri, API_BASE_URL);

  if (!resolved || failed) {
    const initials = (fallbackLabel ?? 'AC')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');

    return (
      <View
        className={`${className} items-center justify-center bg-affin-mintTint`}
        accessibilityLabel={accessibilityLabel ?? fallbackLabel}
      >
        {initials ? (
          <Text className="text-sm font-bold text-affin-teal">{initials}</Text>
        ) : (
          <Store size={20} color={AFFIN_THEME.teal} />
        )}
      </View>
    );
  }

  return (
    <View className={`${className} overflow-hidden`}>
      <Image
        source={{ uri: resolved }}
        style={{ width: '100%', height: '100%' }}
        contentFit={contentFit}
        cachePolicy="memory-disk"
        transition={200}
        accessibilityLabel={accessibilityLabel ?? fallbackLabel}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
