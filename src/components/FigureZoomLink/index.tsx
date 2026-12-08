import React from 'react';
import styles from './styles.module.css';

type Locale = 'en' | 'zh';

interface Props {
  src: string;
  alt: string;
  locale: Locale;
}

const LABELS = {
  en: { view: 'View full-size', dialog: 'Full-size image', zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Reset', open: 'Open image', close: 'Close' },
  zh: { view: '查看原图', dialog: '原图', zoomIn: '放大', zoomOut: '缩小', reset: '重置', open: '打开原图', close: '关闭' },
};

const IMAGE_WIDTH = 1476;
const MIN_SCALE = 0.05;
const MAX_SCALE = 2.5;

export default function FigureZoomLink({ src, alt, locale }: Props): React.ReactElement {
  const t = LABELS[locale];
  const triggerRef = React.useRef<HTMLAnchorElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);
  const [scale, setScale] = React.useState(1);

  const fitScale = React.useCallback(() => {
    const width = Math.min(window.innerWidth - 32, IMAGE_WIDTH);
    return Math.max(MIN_SCALE, width / IMAGE_WIDTH);
  }, []);

  const openDialog = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setScale(window.innerWidth < 768 ? 0.5 : Math.min(1100, window.innerWidth * 0.92) / IMAGE_WIDTH);
    setOpen(true);
  };

  const closeDialog = React.useCallback(() => setOpen(false), []);

  React.useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const scrollY = window.scrollY;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = closeRef.current?.closest('[role="dialog"]');
      const focusable = dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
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
      document.body.style.overflow = previousOverflow;
      window.scrollTo(0, scrollY);
      triggerRef.current?.focus();
    };
  }, [open, closeDialog]);

  const changeScale = (delta: number) => {
    setScale((current) => Math.max(fitScale(), Math.min(MAX_SCALE, current + delta)));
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
              <button type="button" onClick={() => changeScale(0.25)} aria-label={t.zoomIn}>{t.zoomIn}</button>
              <button type="button" onClick={() => changeScale(-0.25)} aria-label={t.zoomOut}>{t.zoomOut}</button>
              <button type="button" onClick={() => setScale(window.innerWidth < 768 ? 0.5 : Math.min(1100, window.innerWidth * 0.92) / IMAGE_WIDTH)}>{t.reset}</button>
              <a href={src} target="_blank" rel="noopener noreferrer">{t.open}</a>
            </div>
            <div className={styles.viewport}>
              <img src={src} alt={alt} style={{ width: `${IMAGE_WIDTH * scale}px` }} />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
