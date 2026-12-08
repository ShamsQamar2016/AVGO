import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { forwardRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { mediaUrl } from '@/lib/config';
import { useLang } from '@/lib/i18n';
import { colors, radius, shadow } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/* ---------------------------------- text ---------------------------------- */

type TextVariant = 'title' | 'h2' | 'h3' | 'body' | 'label' | 'small' | 'caption' | 'price';

const TEXT: Record<TextVariant, TextStyle> = {
  title: { fontSize: 24, fontWeight: '800', color: colors.slate900, letterSpacing: -0.3 },
  h2: { fontSize: 18, fontWeight: '700', color: colors.slate900 },
  h3: { fontSize: 16, fontWeight: '700', color: colors.slate900 },
  body: { fontSize: 15, color: colors.slate700, lineHeight: 21 },
  label: { fontSize: 14, fontWeight: '600', color: colors.slate700 },
  small: { fontSize: 13, color: colors.slate500, lineHeight: 18 },
  caption: { fontSize: 12, color: colors.slate500 },
  price: { fontSize: 17, fontWeight: '800', color: colors.slate900 },
};

export function T({ variant = 'body', style, ...rest }: TextProps & { variant?: TextVariant }) {
  return <Text {...rest} style={[TEXT[variant], style]} />;
}

/* --------------------------------- buttons -------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost' | 'accent' | 'soft' | 'telegram';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.brand600, fg: colors.white },
  secondary: { bg: colors.white, fg: colors.slate800, border: colors.slate200 },
  ghost: { bg: 'transparent', fg: colors.slate700 },
  danger: { bg: colors.red600, fg: colors.white },
  dangerGhost: { bg: 'transparent', fg: colors.red600 },
  accent: { bg: colors.accent500, fg: colors.white },
  soft: { bg: colors.brand50, fg: colors.brand700 },
  telegram: { bg: colors.sky500, fg: colors.white },
};

const BUTTON_SIZE: Record<ButtonSize, { height: number; px: number; font: number; icon: number }> = {
  sm: { height: 36, px: 12, font: 14, icon: 16 },
  md: { height: 46, px: 16, font: 15, icon: 18 },
  lg: { height: 52, px: 20, font: 16, icon: 20 },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  block = false,
  style,
  accessibilityLabel,
}: {
  title?: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  block?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const v = BUTTON[variant];
  const s = BUTTON_SIZE[size];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          height: s.height,
          paddingHorizontal: title ? s.px : 0,
          width: title ? undefined : s.height,
          backgroundColor: v.bg,
          borderColor: v.border ?? 'transparent',
        },
        block && styles.block,
        inactive && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.fg} />
      ) : (
        icon && <Ionicons name={icon} size={s.icon} color={v.fg} />
      )}
      {!!title && (
        <Text numberOfLines={1} style={{ color: v.fg, fontSize: s.font, fontWeight: '700' }}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

/* ------------------------------ surfaces & tags ----------------------------- */

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && styles.pressedCard]}>
      {children}
    </Pressable>
  );
}

export type Tone = 'gray' | 'green' | 'blue' | 'yellow' | 'red' | 'orange';

const TONES: Record<Tone, { bg: string; fg: string }> = {
  gray: { bg: colors.slate100, fg: colors.slate700 },
  green: { bg: colors.green50, fg: colors.green700 },
  blue: { bg: colors.brand50, fg: colors.brand700 },
  yellow: { bg: colors.yellow50, fg: colors.yellow700 },
  red: { bg: colors.red50, fg: colors.red700 },
  orange: { bg: colors.orange50, fg: colors.orange700 },
};

export function Badge({ label, tone = 'gray', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const c = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      {icon && <Ionicons name={icon} size={12} color={c.fg} />}
      <Text numberOfLines={1} style={[styles.badgeText, { color: c.fg }]}>
        {label}
      </Text>
    </View>
  );
}

export function Chip({ label, active = false, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      {icon}
      <Text numberOfLines={1} style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------------------------------- forms --------------------------------- */

export const Input = forwardRef<TextInputInstance, TextInputProps & { invalid?: boolean }>(function Input({ style, invalid, multiline, ...rest }, ref) {
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.slate400}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      {...rest}
      style={[styles.input, multiline && styles.inputMultiline, invalid && styles.inputInvalid, style]}
    />
  );
});

export function Field({
  label,
  optional = false,
  hint,
  error,
  children,
  style,
}: {
  label: string;
  optional?: boolean;
  hint?: string | null;
  error?: string | null;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useLang();
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>
        {label}
        {optional && <Text style={styles.fieldOptional}>{`  (${t('common.optional')})`}</Text>}
      </Text>
      {children}
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
      {!error && !!hint && <Text style={styles.fieldHint}>{hint}</Text>}
    </View>
  );
}

/* ---------------------------------- states --------------------------------- */

export function Loading({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.center, style]}>
      <ActivityIndicator color={colors.brand600} size="large" />
    </View>
  );
}

export function EmptyState({ icon = 'search-outline', title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.slate500} />
      </View>
      <T variant="h3" style={styles.centerText}>
        {title}
      </T>
      {!!text && (
        <T variant="small" style={styles.centerText}>
          {text}
        </T>
      )}
      {action}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t, errorText } = useLang();
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title={errorText(error)}
      action={onRetry ? <Button title={t('action.retry')} variant="secondary" icon="refresh" onPress={onRetry} /> : undefined}
    />
  );
}

export function Alert({ text, tone = 'red', icon }: { text: string; tone?: Tone; icon?: IconName }) {
  const c = TONES[tone];
  return (
    <View style={[styles.alert, { backgroundColor: c.bg }]}>
      {icon && <Ionicons name={icon} size={18} color={c.fg} style={styles.alertIcon} />}
      <Text style={[styles.alertText, { color: c.fg }]}>{text}</Text>
    </View>
  );
}

/* ---------------------------------- misc ---------------------------------- */

export function Stars({ value, size = 14, onChange }: { value: number; size?: number; onChange?: (value: number) => void }) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = (
          <Ionicons key={n} name={n <= Math.round(value) ? 'star' : 'star-outline'} size={size} color={n <= Math.round(value) ? colors.amber400 : colors.slate300} />
        );
        return onChange ? (
          <Pressable key={n} onPress={() => onChange(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n}`}>
            {icon}
          </Pressable>
        ) : (
          icon
        );
      })}
    </View>
  );
}

/** A photo from the API, or a grey tile with an icon when there is none. */
export function Thumb({ uri, style, icon, iconSize = 28 }: { uri: string | null | undefined; style?: StyleProp<ViewStyle>; icon?: ReactNode; iconSize?: number }) {
  const src = mediaUrl(uri);
  return (
    <View style={[styles.thumb, style]}>
      {src ? (
        <Image source={{ uri: src }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} cachePolicy="memory-disk" />
      ) : (
        (icon ?? <Ionicons name="image-outline" size={iconSize} color={colors.slate400} />)
      )}
    </View>
  );
}

export function SectionHeader({ title, actionLabel, onAction, style }: { title: string; actionLabel?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <T variant="h2" style={styles.flex}>
        {title}
      </T>
      {!!actionLabel && (
        <Pressable onPress={onAction} hitSlop={8} style={styles.row}>
          <Text style={styles.link}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.brand700} />
        </Pressable>
      )}
    </View>
  );
}

/** A tappable row with an icon, text and an arrow (profile menus, settings). */
export function ListRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
  danger = false,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: ReactNode;
  /** Red, for an action that destroys something. */
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listRow, pressed && styles.pressedRow]} accessibilityRole="button">
      {icon && (
        <View style={[styles.listRowIcon, danger && styles.listRowIconDanger]}>
          <Ionicons name={icon} size={20} color={danger ? colors.red600 : colors.brand600} />
        </View>
      )}
      <View style={styles.flex}>
        <T variant="label" style={[styles.listRowTitle, danger && styles.listRowTitleDanger]} numberOfLines={1}>
          {title}
        </T>
        {!!subtitle && (
          <T variant="caption" numberOfLines={1}>
            {subtitle}
          </T>
        )}
      </View>
      {right}
      {onPress && <Ionicons name="chevron-forward" size={18} color={colors.slate400} />}
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  centerText: { textAlign: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.md, borderWidth: 1 },
  block: { alignSelf: 'stretch' },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.slate200, ...shadow },
  pressedCard: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
  },
  chipActive: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.slate700 },
  chipTextActive: { color: colors.white },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.slate900,
  },
  inputMultiline: { minHeight: 96 },
  inputInvalid: { borderColor: colors.red600 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: colors.slate700 },
  fieldOptional: { fontSize: 12, fontWeight: '400', color: colors.slate400 },
  fieldHint: { fontSize: 12, color: colors.slate500 },
  fieldError: { fontSize: 12, fontWeight: '600', color: colors.red600 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 24 },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.slate100, alignItems: 'center', justifyContent: 'center' },
  alert: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: radius.md, padding: 12 },
  alertIcon: { marginTop: 1 },
  alertText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  thumb: { backgroundColor: colors.slate100, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  link: { fontSize: 14, fontWeight: '700', color: colors.brand700 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13, backgroundColor: colors.white },
  pressedRow: { backgroundColor: colors.slate50 },
  listRowIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  listRowTitle: { color: colors.slate900 },
  listRowIconDanger: { backgroundColor: colors.red50 },
  listRowTitleDanger: { color: colors.red600 },
});
