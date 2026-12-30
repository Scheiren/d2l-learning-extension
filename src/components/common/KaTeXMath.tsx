import React, { useEffect, useRef } from 'react';
import katex from 'katex';

interface KaTeXMathProps {
  tex: string;
  display?: boolean;
  className?: string;
}

export const KaTeXMath: React.FC<KaTeXMathProps> = ({
  tex,
  display = false,
  className,
}) => {
  const hostRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    try {
      katex.render(tex || '\\text{—}', el, {
        displayMode: display,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      });
    } catch {
      el.textContent = tex;
    }
  }, [tex, display]);

  return <span ref={hostRef} className={className} />;
};
