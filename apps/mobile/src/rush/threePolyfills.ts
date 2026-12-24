/**
 * Polyfills de compatibilidade para Three.js r188+ no Hermes (React Native / Android).
 * Three.js usa FinalizationRegistry e WeakRef para rastrear geometrias e texturas.
 */

type CleanupCallback<T> = (heldValue: T) => void;

interface PolyfillGlobal {
  FinalizationRegistry?: new <T = unknown>(callback: CleanupCallback<T>) => {
    register(target: object, heldValue: T, unregisterToken?: object): void;
    unregister(unregisterToken: object): boolean;
  };
  WeakRef?: new <T extends object = object>(target: T) => {
    deref(): T | undefined;
  };
}

const polyfillGlobal = globalThis as unknown as PolyfillGlobal;

if (typeof polyfillGlobal.FinalizationRegistry === 'undefined') {
  polyfillGlobal.FinalizationRegistry = class HermesFinalizationRegistryFallback<T = unknown> {
    private readonly _cleanup: CleanupCallback<T>;

    constructor(cleanupCallback: CleanupCallback<T>) {
      this._cleanup = cleanupCallback;
    }

    register(_target: object, _heldValue: T, _unregisterToken?: object): void {
      // No-op: recursos 3D são liberados explicitamente em controller.dispose()
    }

    unregister(_unregisterToken: object): boolean {
      return false;
    }
  };
}

if (typeof polyfillGlobal.WeakRef === 'undefined') {
  polyfillGlobal.WeakRef = class HermesWeakRefFallback<T extends object = object> {
    private readonly _target: T;

    constructor(target: T) {
      this._target = target;
    }

    deref(): T | undefined {
      return this._target;
    }
  };
}
