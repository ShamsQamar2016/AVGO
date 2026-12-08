import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import { colors } from '@/theme';

/** **bold** inside a line. */
function inline(text: string, base: TextStyle): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <Text key={i} style={[base, styles.bold]}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      part
    ),
  );
}

/** Minimal Markdown for AI replies (the website's rules): paragraphs, "-"/"•"/"1." lists and bold. */
export function RichText({ text, color = colors.slate800 }: { text: string; color?: string }) {
  const base: TextStyle = { ...styles.text, color };
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push(
        <Text key={blocks.length} style={base}>
          {inline(para.join(' '), base)}
        </Text>,
      );
    }
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const ordered = list.ordered;
    blocks.push(
      <View key={blocks.length} style={styles.list}>
        {list.items.map((item, i) => (
          <View key={i} style={styles.item}>
            <Text style={[base, styles.marker]}>{ordered ? `${i + 1}.` : '•'}</Text>
            <Text style={[base, styles.itemText]}>{inline(item, base)}</Text>
          </View>
        ))}
      </View>,
    );
    list = null;
  };

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = /^[-•*]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushPara();
      const ordered = !!numbered;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]!.replace(/^#+\s*/, ''));
    } else if (!line) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line.replace(/^#+\s*/, ''));
    }
  }
  flushPara();
  flushList();
  return <View style={styles.root}>{blocks}</View>;
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  text: { fontSize: 15, lineHeight: 22 },
  bold: { fontWeight: '700' },
  list: { gap: 4 },
  item: { flexDirection: 'row', gap: 6 },
  marker: { minWidth: 16 },
  itemText: { flex: 1 },
});
