import { Check, LocateFixed, MapPin, X } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { AFFIN_THEME } from '../constants/theme';
import { getLocalizedNeighborhood } from '../constants/translations';
import { useApp } from '../context/AppContext';
import { HAWASSA_NEIGHBORHOODS } from '../utils/hawassaCoordinates';

interface NeighborhoodPickerModalProps {
  visible: boolean;
  onClose: () => void;
}

export function NeighborhoodPickerModal({
  visible,
  onClose,
}: NeighborhoodPickerModalProps) {
  const {
    language,
    t,
    neighborhood,
    setNeighborhood,
    detectingLocation,
    detectGpsNeighborhood,
  } = useApp();

  const areas = ['All Hawassa', ...HAWASSA_NEIGHBORHOODS];

  const handleGps = async () => {
    const res = await detectGpsNeighborhood();
    if (res.ok) {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/45">
        <View className="bg-affin-surface rounded-t-3xl max-h-[82%] border-t border-affin-border">
          <View className="items-center pt-3 pb-1">
            <View className="w-10 h-1.5 rounded-full bg-affin-border" />
          </View>

          <View className="flex-row items-center justify-between px-5 py-3 border-b border-affin-border">
            <View>
              <Text className="text-base font-bold text-affin-ink">
                {t('selectNeighborhood')}
              </Text>
              <Text className="text-xs text-affin-muted mt-0.5">
                {t('location')}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="w-11 h-11 rounded-xl items-center justify-center bg-affin-canvas"
              accessibilityRole="button"
              accessibilityLabel="Close neighborhood picker"
            >
              <X size={20} color={AFFIN_THEME.ink} />
            </Pressable>
          </View>

          <View className="px-5 pt-4 pb-2">
            <Pressable
              onPress={handleGps}
              disabled={detectingLocation}
              className="min-h-[48px] rounded-xl bg-affin-teal flex-row items-center justify-center px-4"
              accessibilityRole="button"
              accessibilityLabel={t('detectMyLocation')}
            >
              {detectingLocation ? (
                <ActivityIndicator size="small" color={AFFIN_THEME.white} />
              ) : (
                <LocateFixed size={18} color={AFFIN_THEME.white} />
              )}
              <Text className="text-sm font-semibold text-white ml-2">
                {detectingLocation
                  ? t('detectingLocation')
                  : `${t('detectMyLocation')} · Hawassa GPS`}
              </Text>
            </Pressable>
          </View>

          <ScrollView className="px-5 py-2" contentContainerStyle={{ paddingBottom: 32 }}>
            {areas.map((area) => {
              const selected = neighborhood === area;
              return (
                <Pressable
                  key={area}
                  onPress={async () => {
                    await setNeighborhood(area);
                    onClose();
                  }}
                  className={`min-h-[52px] flex-row items-center justify-between px-4 py-3 mb-2 rounded-xl border ${
                    selected
                      ? 'bg-affin-mintTint border-affin-emerald'
                      : 'bg-affin-canvas border-affin-border'
                  }`}
                  accessibilityRole="button"
                  accessibilityLabel={area}
                >
                  <View className="flex-row items-center flex-1">
                    <MapPin
                      size={16}
                      color={selected ? AFFIN_THEME.emerald : AFFIN_THEME.muted}
                    />
                    <Text
                      className={`text-sm ml-2.5 ${
                        selected
                          ? 'font-bold text-affin-teal'
                          : 'font-medium text-affin-ink'
                      }`}
                    >
                      {getLocalizedNeighborhood(area, language)}
                    </Text>
                  </View>
                  {selected && <Check size={18} color={AFFIN_THEME.emerald} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
