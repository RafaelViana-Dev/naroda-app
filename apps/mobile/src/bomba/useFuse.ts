import { useEffect, useRef } from 'react';

interface FuseOptions {
  /** false = parado ou em pausa; o tempo já gasto fica guardado. */
  running: boolean;
  durationMs: number;
  /** Muda a cada nova contagem e zera o tempo gasto. */
  runKey: string;
  /** Quanto falta para o próximo tique, conforme o avanço (0 a 1). */
  tickMs: (progress: number) => number;
  onTick: (elapsedMs: number) => void;
  onEnd: () => void;
}

/** Contagem com pausa. Mede pelo relógio, então atrasos do aparelho não acumulam. */
export function useFuse(options: FuseOptions): void {
  const latest = useRef(options);
  latest.current = options;
  const elapsed = useRef(0);
  const lastKey = useRef('');
  const { running, durationMs, runKey } = options;

  useEffect(() => {
    if (lastKey.current !== runKey) {
      lastKey.current = runKey;
      elapsed.current = 0;
    }
    if (!running) return;
    const startedAt = Date.now() - elapsed.current;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const spent = Date.now() - startedAt;
      if (spent >= durationMs) {
        latest.current.onEnd();
        return;
      }
      latest.current.onTick(spent);
      timer = setTimeout(
        step,
        Math.min(latest.current.tickMs(spent / durationMs), durationMs - spent),
      );
    };
    step();
    return () => {
      clearTimeout(timer);
      elapsed.current = Date.now() - startedAt;
    };
  }, [running, durationMs, runKey]);
}
