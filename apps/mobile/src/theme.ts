/** The website's palette (Tailwind brand/accent/slate), so both apps look like one product. */
export const colors = {
  brand50: '#eef4ff',
  brand100: '#dbe7ff',
  brand200: '#bfd4ff',
  brand500: '#3a66fb',
  brand600: '#2347ef',
  brand700: '#1b36d6',
  brand900: '#1d2e88',
  accent50: '#fff4e8',
  accent400: '#ffa24c',
  accent500: '#ff8a1f',
  accent600: '#f06d06',
  white: '#ffffff',
  slate50: '#f8fafc',
  slate100: '#f1f5f9',
  slate200: '#e2e8f0',
  slate300: '#cbd5e1',
  slate400: '#94a3b8',
  slate500: '#64748b',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1e293b',
  slate900: '#0f172a',
  green50: '#ecfdf5',
  green600: '#059669',
  green700: '#047857',
  red50: '#fef2f2',
  red600: '#dc2626',
  red700: '#b91c1c',
  yellow50: '#fefce8',
  yellow700: '#a16207',
  orange50: '#fff7ed',
  orange700: '#c2410c',
  blue50: '#eff6ff',
  blue700: '#1d4ed8',
  sky500: '#0ea5e9',
  amber400: '#fbbf24',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, full: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

export const shadow = {
  shadowColor: '#0f172a',
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
} as const;
