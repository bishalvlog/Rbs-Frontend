import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePrintStore } from '@/stores/printStore';

/**
 * Hidden iframe that prints receipts and KOTs at 80 mm (FR-BIL-08). The React document is portalled into the
 * iframe with public/print.css, then window.print() runs; Chrome kiosk printing removes the dialog.
 */
export function PrintFrame() {
  const doc = usePrintStore((s) => s.doc);
  const done = usePrintStore((s) => s.done);
  const frame = useRef<HTMLIFrameElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const iframe = frame.current;
    if (!iframe?.contentDocument) return;
    const d = iframe.contentDocument;
    if (!d.getElementById('print-css')) {
      const link = d.createElement('link');
      link.id = 'print-css';
      link.rel = 'stylesheet';
      link.href = '/print.css';
      d.head.appendChild(link);
    }
    setBody(d.body);
  }, []);

  useEffect(() => {
    if (!doc || !frame.current?.contentWindow) return;
    const win = frame.current.contentWindow;
    win.document.title = doc.title;
    const id = setTimeout(() => {
      win.focus();
      win.print();
      done();
    }, 150);
    return () => clearTimeout(id);
  }, [doc, done]);

  return (
    <>
      <iframe
        ref={frame}
        title="print"
        aria-hidden
        tabIndex={-1}
        className="pointer-events-none fixed -left-[9999px] h-0 w-0 border-0"
      />
      {body && doc && createPortal(doc.content, body)}
    </>
  );
}
