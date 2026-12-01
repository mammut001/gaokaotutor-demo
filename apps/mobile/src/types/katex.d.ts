declare module 'katex/contrib/auto-render' {
  interface Delimiter {
    left: string;
    right: string;
    display: boolean;
  }

  interface AutoRenderOptions {
    delimiters?: Delimiter[];
    throwOnError?: boolean;
    trust?: boolean;
    strict?: boolean | 'ignore' | 'warn' | 'error';
    maxExpand?: number;
  }

  export default function renderMathInElement(
    element: HTMLElement,
    options?: AutoRenderOptions,
  ): void;
}

declare module '*.css';
