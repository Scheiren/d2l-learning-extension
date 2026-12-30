import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import type { LanguageCode } from '../../types/settings';
import type { MermaidDiagramSpec } from '../../types/visual-spec';
import { t } from '../../i18n/messages';

let mermaidInitialized = false;

function ensureMermaidInit() {
  if (mermaidInitialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    themeVariables: {
      darkMode: true,
      background: '#1e1f1c',
      primaryColor: '#2e2f28',
      primaryTextColor: '#f8f8f2',
      primaryBorderColor: '#a6e22e',
      lineColor: '#66d9ef',
      secondaryColor: '#3a3b32',
      tertiaryColor: '#272822',
      fontFamily: 'JetBrains Mono, Segoe UI, sans-serif',
      fontSize: '12px',
    },
  });
  mermaidInitialized = true;
}

interface MermaidDiagramProps {
  spec: MermaidDiagramSpec;
  lang: LanguageCode;
}

export const MermaidDiagram: React.FC<MermaidDiagramProps> = ({ spec, lang }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [renderErr, setRenderErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    ensureMermaidInit();
    const renderId = `d2l-mmd-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    void mermaid
      .render(renderId, spec.code)
      .then(({ svg }) => {
        if (cancelled) return;
        setSvgContent(svg);
        setRenderErr(null);
        const host = containerRef.current;
        if (host) {
          const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
          const svgEl = parsed.documentElement;
          if (svgEl && svgEl.tagName.toLowerCase() === 'svg') {
            svgEl.style.maxWidth = '100%';
            svgEl.style.height = 'auto';
            host.replaceChildren(document.importNode(svgEl, true));
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRenderErr(err instanceof Error ? err.message : 'Invalid Mermaid syntax');
      });

    return () => {
      cancelled = true;
    };
  }, [spec.code]);

  const exportSvg = () => {
    if (!svgContent) return;
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `d2l-diagram-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
        <button
          type="button"
          className="mk-btn"
          style={{ padding: '2px 8px', fontSize: 11 }}
          onClick={exportSvg}
          disabled={!svgContent}
        >
          ⬇ {t(lang, 'exportSvg')}
        </button>
      </div>

      {renderErr ? (
        <pre
          className="mk-mono"
          style={{
            background: '#1b1c18',
            padding: 10,
            borderRadius: 8,
            color: '#fd971f',
            whiteSpace: 'pre-wrap',
            fontSize: 11.5,
          }}
        >
          {spec.code}
        </pre>
      ) : (
        <div
          ref={containerRef}
          style={{
            background: '#1e1f1c',
            borderRadius: 8,
            padding: 12,
            border: '1px solid rgba(248,248,242,0.1)',
            overflowX: 'auto',
          }}
        />
      )}

      <div style={{ marginTop: 6, fontSize: 11.5, color: '#b8b4a0' }}>
        {lang === 'vi' ? spec.captionVi : spec.captionEn}
      </div>
    </div>
  );
};
