import Ionicons from '@expo/vector-icons/Ionicons';
import type { MediaDto } from '@garago/shared';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mediaUrl } from '@/lib/config';
import { colors } from '@/theme';

/** Swipeable photos with a counter; a tap opens them full screen. */
export function Gallery({ images, placeholder, aspectRatio = 4 / 3 }: { images: MediaDto[]; placeholder: ReactNode; aspectRatio?: number }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const height = Math.round(width / aspectRatio);

  if (images.length === 0) {
    return <View style={[styles.empty, { width, height }]}>{placeholder}</View>;
  }

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} scrollEventThrottle={16}>
        {images.map((img, i) => (
          <Pressable key={img.id} onPress={() => setViewer(i)} accessibilityRole="imagebutton">
            <Image source={{ uri: mediaUrl(img.url) ?? undefined }} placeholder={{ uri: mediaUrl(img.thumbUrl) ?? undefined }} style={{ width, height }} contentFit="cover" transition={150} />
          </Pressable>
        ))}
      </ScrollView>
      {images.length > 1 && (
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {index + 1} / {images.length}
          </Text>
        </View>
      )}
      <Viewer images={images} start={viewer} onClose={() => setViewer(null)} />
    </View>
  );
}

function Viewer({ images, start, onClose }: { images: MediaDto[]; start: number | null; onClose(): void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={start !== null} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.viewer}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: (start ?? 0) * width, y: 0 }}>
          {images.map((img) => (
            <Image key={img.id} source={{ uri: mediaUrl(img.url) ?? undefined }} style={{ width, height }} contentFit="contain" />
          ))}
        </ScrollView>
        <Pressable onPress={onClose} style={[styles.close, { top: insets.top + 8 }]} hitSlop={10} accessibilityRole="button" accessibilityLabel="×">
          <Ionicons name="close" size={26} color={colors.white} />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  empty: { backgroundColor: colors.slate100, alignItems: 'center', justifyContent: 'center' },
  counter: { position: 'absolute', right: 12, bottom: 12, backgroundColor: 'rgba(15, 23, 42, 0.6)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  counterText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  viewer: { flex: 1, backgroundColor: '#000' },
  close: { position: 'absolute', right: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.15)', alignItems: 'center', justifyContent: 'center' },
});
