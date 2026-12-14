import type { MediaDto } from '@avgo/shared';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { api } from './api';

/** Same limit as the website: phones shoot 4000+ px, the API keeps at most 2000. */
const MAX_SIDE = 2000;

export type PhotoSource = 'camera' | 'library';

export interface PickedPhoto {
  uri: string;
  mimeType: string;
}

export class PermissionDeniedError extends Error {
  code = 'PERMISSION_DENIED';
}

async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<PickedPhoto> {
  const side = Math.max(asset.width, asset.height);
  if (side <= MAX_SIDE) return { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' };
  const resized = await ImageManipulator.manipulate(asset.uri)
    .resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE })
    .renderAsync();
  const saved = await resized.saveAsync({ compress: 0.86, format: SaveFormat.JPEG });
  return { uri: saved.uri, mimeType: 'image/jpeg' };
}

/** Opens the camera or the system photo picker. Returns nothing when the user cancels. */
export async function pickPhotos(source: PhotoSource, max: number): Promise<PickedPhoto[]> {
  if (max < 1) return [];
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new PermissionDeniedError('camera');
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
  } else {
    // The system picker needs no gallery permission on current Android and iOS.
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: max > 1,
      selectionLimit: max,
      orderedSelection: true,
      quality: 0.85,
    });
  }
  if (result.canceled) return [];
  return Promise.all(result.assets.slice(0, max).map(shrink));
}

/**
 * Sends local photos to the API one per request: each stays within what the website's server passes on to the
 * API, and a photo that fails does not lose the ones before it. Returns the stored images and the error that
 * stopped it.
 */
export async function uploadPhotos(photos: PickedPhoto[]): Promise<{ uploaded: MediaDto[]; error: unknown }> {
  const uploaded: MediaDto[] = [];
  for (const [i, photo] of photos.entries()) {
    try {
      const ext = photo.mimeType === 'image/png' ? 'png' : photo.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const name = `photo-${i + 1}.${ext}`;
      const form = new FormData();
      if (Platform.OS === 'web') {
        form.append('file', await (await fetch(photo.uri)).blob(), name);
      } else {
        // React Native's FormData reads the file from the URI itself.
        form.append('file', { uri: photo.uri, name, type: photo.mimeType } as unknown as Blob);
      }
      uploaded.push(...(await api.uploads.images(form)));
    } catch (error) {
      return { uploaded, error };
    }
  }
  return { uploaded, error: null };
}
