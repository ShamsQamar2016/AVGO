import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import mark from '../../assets/logo.png';
import { colors } from '@/theme';

/** The Garago mark (the website's icon.svg rendered to PNG); `ring` sets it off a blue background. */
export function Logo({ size = 32, ring = true }: { size?: number; ring?: boolean }) {
  const r = Math.round(size * 0.28);
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: r }, ring && styles.ring]}>
      <Image source={mark} style={{ width: size, height: size }} contentFit="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.brand600 },
  ring: { borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.55)' },
});
