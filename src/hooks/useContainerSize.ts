import { useEffect, useRef, useState } from 'react';

export function useContainerSize(minHeight = 320) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 720, height: minHeight });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setSize({
          width: Math.floor(rect.width),
          height: Math.max(minHeight, Math.floor(rect.height || minHeight)),
        });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [minHeight]);

  return { containerRef, width: size.width, height: size.height };
}
