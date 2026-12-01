import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { autoMathText, hasMathMarkup, prepareMathText, splitDisplayMath, type TextSegment } from '../math/markup';
import MathRichTextDom from './MathRichText.dom';
import { theme } from './theme';

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
  /** Model prose writes formulas as plain text; wrap the unambiguous ones for KaTeX. */
  autoMath?: boolean;
}

export function MathRichText({ text: raw, style, autoMath = false }: Props) {
  const text = useMemo(() => (autoMath ? autoMathText(raw) : raw), [autoMath, raw]);
  const [height, setHeight] = useState(28);
  const flattened = StyleSheet.flatten(style) ?? {};
  const fontSize = typeof flattened.fontSize === 'number' ? flattened.fontSize : 15;
  const lineHeight = typeof flattened.lineHeight === 'number' ? flattened.lineHeight : Math.round(fontSize * 1.5);
  const color = typeof flattened.color === 'string' ? flattened.color : theme.ink;
  const segments = useMemo(() => splitDisplayMath(text), [text]);
  const hasDisplay = segments.some((segment) => segment.kind === 'display');
  const prose =
    segments.length === 1 && segments[0].kind === 'prose'
      ? segments[0].text
      : segments.length === 0
        ? ''
        : text;
  const prepared = useMemo(() => prepareMathText(prose), [prose]);

  const onHeightChange = useCallback(async (nextHeight: number) => {
    if (!Number.isFinite(nextHeight) || nextHeight <= 0) return;
    setHeight(Math.max(24, Math.min(Math.ceil(nextHeight), 600)));
  }, []);

  // Single newlines stay in `prose`. Text already shows them; the DOM path uses pre-line.
  if (!hasMathMarkup(text)) {
    return <Text style={style}>{prose}</Text>;
  }

  if (hasDisplay) {
    return (
      <View style={[styles.segmented, { gap: lineHeight }]}>
        {segments.map((segment, index) => (
          <MathTextSegmentView key={`${segment.kind}-${index}`} segment={segment} style={style} />
        ))}
      </View>
    );
  }

  return (
    <MathRichTextDom
      text={prepared}
      color={color}
      fontSize={fontSize}
      lineHeight={lineHeight}
      onHeightChange={onHeightChange}
      dom={{
        scrollEnabled: false,
        showsVerticalScrollIndicator: false,
        showsHorizontalScrollIndicator: false,
        style: { height, backgroundColor: 'transparent' },
      }}
    />
  );
}

function MathTextSegmentView({ segment, style }: { segment: TextSegment; style?: StyleProp<TextStyle> }) {
  if (segment.kind === 'prose') return <MathRichText text={segment.text} style={style} />;
  return <DisplayMath text={segment.text} style={style} />;
}

function DisplayMath({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const [height, setHeight] = useState(36);
  const flattened = StyleSheet.flatten(style) ?? {};
  const fontSize = typeof flattened.fontSize === 'number' ? flattened.fontSize : 15;
  const lineHeight = typeof flattened.lineHeight === 'number' ? flattened.lineHeight : Math.round(fontSize * 1.5);
  const color = typeof flattened.color === 'string' ? flattened.color : theme.ink;
  const prepared = useMemo(() => prepareMathText(text), [text]);

  const onHeightChange = useCallback(async (nextHeight: number) => {
    if (!Number.isFinite(nextHeight) || nextHeight <= 0) return;
    setHeight(Math.max(28, Math.min(Math.ceil(nextHeight), 600)));
  }, []);

  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      bounces={false}
      showsHorizontalScrollIndicator={false}
      style={{ width: '100%', height }}
      contentContainerStyle={styles.horizontalContent}
    >
      <MathRichTextDom
        text={prepared}
        color={color}
        fontSize={fontSize}
        lineHeight={lineHeight}
        displayOnly
        onHeightChange={onHeightChange}
        dom={{
          matchContents: true,
          scrollEnabled: false,
          showsVerticalScrollIndicator: false,
          showsHorizontalScrollIndicator: false,
          style: { height, backgroundColor: 'transparent' },
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  segmented: { width: '100%' },
  horizontalContent: { minWidth: '100%' },
});
