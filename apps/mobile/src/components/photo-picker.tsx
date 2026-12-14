import Ionicons from '@expo/vector-icons/Ionicons';
import type { MediaDto } from '@avgo/shared';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLatest } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { PermissionDeniedError, pickPhotos, uploadPhotos, type PhotoSource } from '@/lib/upload';
import { colors, radius } from '@/theme';
import { Alert, Button, Thumb } from './ui';

/**
 * Photos for a listing, a request or the AI: the camera or the gallery, uploaded at once so the form
 * only keeps media ids. `onBusyChange` lets the form wait for uploads before it submits.
 */
export function PhotoPicker({
  value,
  onChange,
  max = 6,
  onBusyChange,
  cameraFirst = true,
}: {
  value: MediaDto[];
  onChange(next: MediaDto[]): void;
  max?: number;
  onBusyChange?(busy: boolean): void;
  /** The camera is the main action (a part on the table); otherwise the gallery is. */
  cameraFirst?: boolean;
}) {
  const { t, errorText } = useLang();
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<{ text: string; settings: boolean } | null>(null);
  // The latest list, so a slow upload does not drop a photo removed or added meanwhile.
  const valueRef = useLatest(value);
  const room = max - value.length - uploading;

  async function add(source: PhotoSource) {
    setError(null);
    try {
      const picked = await pickPhotos(source, room);
      if (!picked.length) return;
      setUploading(picked.length);
      onBusyChange?.(true);
      const { uploaded, error: failed } = await uploadPhotos(picked);
      if (uploaded.length) onChange([...valueRef.current, ...uploaded].slice(0, max));
      if (failed) throw failed;
    } catch (err) {
      if (err instanceof PermissionDeniedError) setError({ text: t('photo.cameraDenied'), settings: true });
      else setError({ text: errorText(err), settings: false });
    } finally {
      setUploading(0);
      onBusyChange?.(false);
    }
  }

  const camera = (
    <Button
      key="camera"
      title={t('action.takePhoto')}
      icon="camera-outline"
      variant={cameraFirst ? 'primary' : 'secondary'}
      disabled={room < 1}
      onPress={() => void add('camera')}
      style={styles.flex}
    />
  );
  const library = (
    <Button
      key="library"
      title={t('photo.gallery')}
      icon="images-outline"
      variant={cameraFirst ? 'secondary' : 'primary'}
      disabled={room < 1}
      onPress={() => void add('library')}
      style={styles.flex}
    />
  );

  return (
    <View style={styles.root}>
      {(value.length > 0 || uploading > 0) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {value.map((photo, index) => (
            <View key={photo.id} style={styles.tile}>
              <Thumb uri={photo.thumbUrl} style={styles.photo} />
              {index === 0 && value.length > 1 && <View style={styles.mainDot} />}
              <Pressable
                onPress={() => onChange(valueRef.current.filter((p) => p.id !== photo.id))}
                style={styles.remove}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('action.delete')}
              >
                <Ionicons name="close" size={14} color={colors.white} />
              </Pressable>
            </View>
          ))}
          {Array.from({ length: uploading }, (_, i) => (
            <View key={`uploading-${i}`} style={[styles.tile, styles.photo, styles.pending]}>
              <ActivityIndicator color={colors.brand600} />
            </View>
          ))}
        </ScrollView>
      )}
      <View style={styles.actions}>{cameraFirst ? [camera, library] : [library, camera]}</View>
      {error && (
        <View style={styles.error}>
          <Alert text={error.text} icon="alert-circle-outline" />
          {error.settings && <Button title={t('photo.openSettings')} variant="ghost" size="sm" onPress={() => void Linking.openSettings()} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  flex: { flex: 1 },
  strip: { gap: 8 },
  tile: { width: 84, height: 84 },
  photo: { width: 84, height: 84, borderRadius: radius.md },
  pending: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.slate100 },
  mainDot: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent500,
    borderWidth: 2,
    borderColor: colors.white,
  },
  remove: {
    position: 'absolute',
    right: 4,
    top: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: 8 },
  error: { gap: 4, alignItems: 'flex-start' },
});
