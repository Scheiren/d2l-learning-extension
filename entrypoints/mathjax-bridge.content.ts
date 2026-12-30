export default defineContentScript({
  matches: ['https://d2l.ai/*', 'https://*.d2l.ai/*'],
  world: 'MAIN',
  runAt: 'document_end',
  main() {
    interface MathJaxItem {
      math?: string;
      display?: boolean;
      typesetRoot?: HTMLElement;
    }
    interface MathJaxGlobal {
      startup?: {
        promise?: Promise<unknown>;
        document?: {
          math?: Iterable<MathJaxItem>;
        };
      };
    }

    const syncMathJaxAttributes = () => {
      const mj = (window as unknown as { MathJax?: MathJaxGlobal }).MathJax;
      const items = mj?.startup?.document?.math;
      if (!items) return;

      let idx = 0;
      for (const item of items) {
        const root = item.typesetRoot;
        if (!root || !item.math) continue;
        idx += 1;
        const hostSpan = root.closest<HTMLElement>('span.math') ?? root;
        if (!hostSpan.dataset.d2lTex) {
          hostSpan.dataset.d2lTex = item.math;
        }
        if (!hostSpan.dataset.d2lEqId) {
          const parentEq = hostSpan.closest('[id^="eq-"]');
          hostSpan.dataset.d2lEqId = parentEq?.id || `d2l-mjx-${idx}`;
        }
        hostSpan.dataset.d2lDisplay = String(Boolean(item.display));
      }
      window.dispatchEvent(new CustomEvent('d2l-mathjax-stamped'));
    };

    const tryAttach = () => {
      const mj = (window as unknown as { MathJax?: MathJaxGlobal }).MathJax;
      if (mj?.startup?.promise) {
        void mj.startup.promise.then(syncMathJaxAttributes);
      } else {
        syncMathJaxAttributes();
      }
    };

    tryAttach();
    window.addEventListener('load', tryAttach, { once: true });
  },
});
