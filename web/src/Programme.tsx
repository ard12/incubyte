import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true" />
      <span>Box Office</span>
    </div>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  );
}

function artwork(category: string) {
  if (/\b(music|concert|jazz|recital|classical|orchestra)\b/i.test(category)) return 'strings';
  if (/\b(exhibition|art|ceramics?|gallery)\b/i.test(category)) return 'clay';
  if (/\b(dance|ballet|movement)\b/i.test(category)) return 'motion';
  return null;
}

export function EventArt({ category }: { category: string }) {
  const print = artwork(category);
  return print ? (
    <img
      className="event-art"
      src={'/art/' + print + '.webp'}
      srcSet={'/art/' + print + '-small.webp 360w, /art/' + print + '.webp 960w'}
      sizes="(max-width: 570px) 30vw, (max-width: 1000px) 46vw, 30vw"
      width={960}
      height={640}
      alt=""
    />
  ) : (
    <div className="event-art fallback-art" aria-hidden="true" />
  );
}
