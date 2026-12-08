import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { colors } from '@/theme';

type GlyphName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Icon keys of the shared category list → car-specific glyphs. */
const CATEGORY_ICONS: Record<string, GlyphName> = {
  ac: 'air-conditioner',
  accessories: 'shape-outline',
  battery: 'car-battery',
  body: 'car-door',
  brakes: 'car-brake-alert',
  cooling: 'coolant-temperature',
  diagnostics: 'stethoscope',
  electrical: 'flash',
  engine: 'engine',
  exhaust: 'pipe',
  filters: 'filter-outline',
  fuel: 'gas-station',
  gas: 'gas-cylinder',
  glass: 'car-windshield-outline',
  interior: 'car-seat',
  lighting: 'car-light-high',
  oils: 'oil',
  other: 'dots-horizontal-circle-outline',
  paint: 'spray',
  sparkle: 'auto-fix',
  steering: 'steering',
  suspension: 'car-cog',
  tires: 'tire',
  towing: 'tow-truck',
  transmission: 'car-shift-pattern',
  wash: 'car-wash',
};

export function CategoryIcon({ icon, size = 22, color = colors.brand600 }: { icon: string; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={CATEGORY_ICONS[icon] ?? 'dots-horizontal-circle-outline'} size={size} color={color} />;
}
