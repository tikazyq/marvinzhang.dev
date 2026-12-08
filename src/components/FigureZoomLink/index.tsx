import React from 'react';
import styles from './styles.module.css';

type Locale = 'en' | 'zh';

interface Props {
  src: string;
  alt: string;
  locale: Locale;
}

const LABELS = {
  en: { view: 'View full-size', dialog: 'Full-size image', zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Reset', open: 'Open image', close: 'Close', scrollable: 'Scrollable full-size figure' },
  zh: { view: '查看原图', dialog: '原图', zoomIn: '放大', zoomOut: '缩小', reset: '重置', open: '打开原图', close: '关闭', scrollable: '可滚动的完整图像' },
};

const getBaseWidth = () => window.innerWidth < 768 ? 738 : Math.min(1100, Math.floor(window.innerWidth * 0.92));
const MAX_SCALE = 2.5;
const MIN_SCALE = 0.5;

export default function FigureZoomLink({ src, alt, locale }: Props): React.ReactElement {
  const t = LABELS[locale];
  const triggerRef = React.useRef<HTMLAnchorElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const [baseWidth, setBaseWidth] = React.useState(1100);

  const openDialog = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setBaseWidth(getBaseWidth());
    setZoom(1);
    setOpen(true);
  };

  const closeDialog = React.useCallback(() => setOpen(false), []);

  React.useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const scrollY = window.scrollY;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onResize = () => setBaseWidth(getBaseWidth());
    window.addEventListener('resize', onResize);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
        return;
      }
      const viewport = viewportRef.current;
      if (viewport && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) {
        const dialog = closeRef.current?.closest('[role="dialog"]');
        if (dialog?.contains(document.activeElement)) {
          event.preventDefault();
          switch (event.key) {
            case 'Home': viewport.scrollTop = 0; break;
            case 'End': viewport.scrollTop = viewport.scrollHeight; break;
            case 'ArrowDown': viewport.scrollTop += 40; break;
            case 'ArrowUp': viewport.scrollTop -= 40; break;
            case 'PageDown': viewport.scrollTop += viewport.clientHeight; break;
            case 'PageUp': viewport.scrollTop -= viewport.clientHeight; break;
          }
          return;
        }
      }
      if (event.key !== 'Tab') return;
      const dialog = closeRef.current?.closest('[role="dialog"]');
      const focusable = dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = previousOverflow;
      window.scrollTo(0, scrollY);
      triggerRef.current?.focus();
    };
  }, [open, closeDialog]);

  const changeZoom = (delta: number) => {
    setZoom((current) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round((current + delta) * 100) / 100)));
  };

  return (
    <>
      <a ref={triggerRef} className={styles.trigger} href={src} target="_blank" rel="noopener noreferrer" onClick={openDialog}>
        {t.view}
      </a>
      {open && (
        <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
          <section className={styles.dialog} role="dialog" aria-modal="true" aria-label={t.dialog}>
            <div className={styles.toolbar}>
              <button ref={closeRef} type="button" onClick={closeDialog}>{t.close}</button>
              <button type="button" onClick={() => changeZoom(0.25)} aria-label={t.zoomIn}>{t.zoomIn}</button>
              <button type="button" onClick={() => changeZoom(-0.25)} aria-label={t.zoomOut}>{t.zoomOut}</button>
              <button type="button" onClick={() => setZoom(1)}>{t.reset}</button>
              <a href={src} target="_blank" rel="noopener noreferrer">{t.open}</a>
            </div>
            <div ref={viewportRef} className={styles.viewport} tabIndex={0} role="region" aria-label={t.scrollable}>
              <img src={src} alt={alt} style={{ width: `${Math.round(baseWidth * zoom)}px`, maxWidth: 'none', height: 'auto' }} />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
