'use dom';

import { useEffect, useRef } from 'react';
import { IS_DOM } from 'expo/dom';
import renderMathInElement from 'katex/contrib/auto-render';
import 'katex/dist/katex.min.css';

interface Props {
  text: string;
  color: string;
  fontSize: number;
  lineHeight: number;
  displayOnly?: boolean;
  onHeightChange: (height: number) => Promise<void>;
  dom?: import('expo/dom').DOMProps;
}

export default function MathRichTextDom({
  text,
  color,
  fontSize,
  lineHeight,
  displayOnly = false,
  onHeightChange,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Treat all model/student content as text first. KaTeX's trusted renderer
    // then replaces only recognized math delimiters. We never inject raw HTML.
    root.textContent = text;
    renderMathInElement(root, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false },
        { left: '$', right: '$', display: false },
      ],
      throwOnError: false,
      trust: false,
      strict: 'warn',
      maxExpand: 500,
    });

    let lastHeight = 0;
    const reportHeight = () => {
      const next = Math.ceil(root.getBoundingClientRect().height + 2);
      if (next > 0 && Math.abs(next - lastHeight) >= 1) {
        lastHeight = next;
        void onHeightChange(next);
      }
    };

    reportHeight();
    const observer = new ResizeObserver(reportHeight);
    observer.observe(root);
    document.fonts?.ready.then(reportHeight).catch(() => undefined);
    return () => observer.disconnect();
  }, [text, onHeightChange]);

  // On web the component renders inline in the page, not in its own webview document: the
  // html/body rule would narrow the whole page, and a root stretched to the horizontal
  // ScrollView's height would report that height back and grow it to the 600px clamp.
  return (
    <>
      <style>{`
        html, body {
          margin: 0;
          padding: 0;
          background: transparent;
          ${displayOnly && IS_DOM ? 'width: max-content;' : ''}
        }
        #math-root {
          color: ${color};
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: ${fontSize}px;
          line-height: ${lineHeight}px;
          overflow-wrap: anywhere;
          /* A typed newline is a line of its own (each choice). Spaces still collapse.
             KaTeX consumes newlines inside a formula before this can split it. */
          white-space: pre-line;
          padding: 0;
          align-self: flex-start;
          ${displayOnly ? 'width: max-content;' : 'width: 100%; min-width: 0;'}
        }
        .katex-display {
          margin: 0.45em 0;
          ${displayOnly ? 'width: max-content;' : 'max-width: 100%;'}
          overflow-x: ${displayOnly ? 'visible' : 'auto'};
          overflow-y: hidden;
          ${displayOnly ? 'text-align: left;' : ''}
        }
        .katex { font-size: 1.04em; white-space: nowrap; }
      `}</style>
      <div id="math-root" ref={rootRef} />
    </>
  );
}
