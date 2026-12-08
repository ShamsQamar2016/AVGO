import * as Location from 'expo-location';
import { PermissionDeniedError } from './upload';

/**
 * The phone's position. For "near me" a recent fix is enough; `precise` (placing a business on the map)
 * always asks for a fresh, accurate one.
 */
export async function currentPosition({ precise = false }: { precise?: boolean } = {}): Promise<{ lat: number; lng: number }> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new PermissionDeniedError('location');
  let position: Location.LocationObject | null = null;
  if (!precise) {
    try {
      position = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000, requiredAccuracy: 2000 });
    } catch {
      // Not available on every platform; a fresh fix follows.
    }
  }
  position ??= await Location.getCurrentPositionAsync({ accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced });
  return { lat: position.coords.latitude, lng: position.coords.longitude };
}
