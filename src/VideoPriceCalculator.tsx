import { useEffect, useRef } from 'react';
import quotePage from './video-quote.html?raw';
import { exportVideoQuotePackages } from './video-quote-export';

// Isolate the supplied document's global styles from the package workspace.
export function VideoPriceCalculator() {
  const frame = useRef<HTMLIFrameElement>(null);
  const stopObserving = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => stopObserving.current?.(), []);
  useEffect(() => {
    const receive = async (event: MessageEvent) => {
      const target = frame.current?.contentWindow;
      if (!target || event.source !== target || event.origin !== window.location.origin
        || event.data?.type !== 'video-quote:export') return;
      try {
        await exportVideoQuotePackages(event.data.rows);
        target.postMessage({ type: 'video-quote:export-result', ok: true }, window.location.origin);
      } catch {
        target.postMessage({ type: 'video-quote:export-result', ok: false }, window.location.origin);
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  function resizeToContent() {
    stopObserving.current?.();
    const iframe = frame.current;
    const page = iframe?.contentDocument?.querySelector<HTMLElement>('.page');
    if (!iframe || !page) return;

    const resize = () => {
      iframe.style.height = Math.ceil(page.getBoundingClientRect().height) + 'px';
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(page);
    stopObserving.current = () => observer.disconnect();
  }

  return <iframe ref={frame} className="video-quote-frame" title="Wan 3.0 视频套餐报价测算"
    srcDoc={quotePage} onLoad={resizeToContent} />;
}
