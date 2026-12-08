import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet } from 'react-native';
import type { IconName } from './ui';
import { colors } from '@/theme';

/** An icon button for a screen header (`headerRight`). */
export function HeaderButton({ icon, label, onPress, color = colors.slate800, size = 22 }: { icon: IconName; label: string; onPress(): void; color?: string; size?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={label} style={styles.button}>
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Native headers inset their buttons from the edge; the web header (the browser preview) does not.
  button: Platform.OS === 'web' ? { marginHorizontal: 16 } : {},
});
