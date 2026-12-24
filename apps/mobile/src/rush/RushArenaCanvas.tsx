import './threePolyfills';
import { RushEventKind, RushFrameSnapshot, RushMapId } from '@naroda/shared';
import { ExpoWebGLRenderingContext, GLView } from 'expo-gl';
import React, { memo, useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import * as THREE from 'three';
import {
  CombatPopupProjection,
  LocalControlState,
  ProjectedPlayerLabel,
  RushSceneController,
} from './sceneController';

interface MutableMockCanvas {
  width: number;
  height: number;
  style: Record<string, unknown>;
  addEventListener: () => void;
  removeEventListener: () => void;
  clientWidth: number;
  clientHeight: number;
}

export interface RushArenaCanvasProps {
  mapId: RushMapId;
  width: number;
  height: number;
  localPlayerId: string;
  getSnapshot: () => RushFrameSnapshot | null;
  getLocalControl: () => LocalControlState;
  onProjectedLabels?: (labels: ProjectedPlayerLabel[]) => void;
  onCombatPopups?: (popups: CombatPopupProjection[]) => void;
  onCombatEvent?: (kind: RushEventKind, isLocalActor: boolean, isLocalTarget: boolean) => void;
  onFatalError?: (message: string) => void;
}

export const RushArenaCanvas = memo(function RushArenaCanvas({
  mapId,
  width,
  height,
  localPlayerId,
  getSnapshot,
  getLocalControl,
  onProjectedLabels,
  onCombatPopups,
  onCombatEvent,
  onFatalError,
}: RushArenaCanvasProps) {
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const controllerRef = useRef<RushSceneController | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const mockCanvasRef = useRef<MutableMockCanvas | null>(null);
  const callbacksRef = useRef({
    getSnapshot,
    getLocalControl,
    onProjectedLabels,
    onCombatPopups,
    onCombatEvent,
    onFatalError,
    localPlayerId,
  });
  callbacksRef.current = {
    getSnapshot,
    getLocalControl,
    onProjectedLabels,
    onCombatPopups,
    onCombatEvent,
    onFatalError,
    localPlayerId,
  };

  const cleanup = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      controllerRef.current?.dispose();
    } catch {
      // Ignora falha ao descartar cena durante unmount
    }
    try {
      rendererRef.current?.dispose();
    } catch {
      // Ignora falha ao descartar renderer durante unmount
    }
    controllerRef.current = null;
    rendererRef.current = null;
    mockCanvasRef.current = null;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, [cleanup]);

  useEffect(() => {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    if (mockCanvasRef.current) {
      mockCanvasRef.current.clientWidth = safeW;
      mockCanvasRef.current.clientHeight = safeH;
    }
    const renderer = rendererRef.current;
    const controller = controllerRef.current;
    if (renderer && controller) {
      controller.setViewport(safeW, safeH);
    }
  }, [width, height]);

  const handleContextCreate = (gl: ExpoWebGLRenderingContext) => {
    cleanup();
    if (!mountedRef.current) return;

    try {
      const rawPixelStorei = gl.pixelStorei.bind(gl);
      gl.pixelStorei = (pname: number, param: number | boolean) => {
        try {
          if (pname === gl.UNPACK_ALIGNMENT || pname === gl.UNPACK_FLIP_Y_WEBGL) {
            rawPixelStorei(pname, param);
          }
        } catch {
          // Ignora parâmetros web-only não suportados no expo-gl
        }
      };

      const drawW = gl.drawingBufferWidth || Math.max(1, Math.round(width));
      const drawH = gl.drawingBufferHeight || Math.max(1, Math.round(height));

      const mockCanvas: MutableMockCanvas = {
        width: drawW,
        height: drawH,
        style: {},
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        clientWidth: Math.max(1, width),
        clientHeight: Math.max(1, height),
      };
      mockCanvasRef.current = mockCanvas;

      const htmlMockCanvas = mockCanvas as unknown as HTMLCanvasElement;

      // Three.js r188 lê gl.canvas em WebGLState.reset() e WebGLTextures
      (gl as unknown as { canvas: HTMLCanvasElement }).canvas = htmlMockCanvas;

      const renderer = new THREE.WebGLRenderer({
        canvas: htmlMockCanvas,
        context: gl as unknown as WebGLRenderingContext,
        antialias: false,
        powerPreference: 'default',
      });
      renderer.setSize(drawW, drawH, false);
      renderer.setClearColor('#252B36', 1);
      rendererRef.current = renderer;

      const controller = new RushSceneController(mapId);
      controller.setViewport(Math.max(1, width), Math.max(1, height));
      controllerRef.current = controller;

      let lastTime = Date.now();
      const renderLoop = () => {
        if (!mountedRef.current) return;
        if (typeof gl.isContextLost === 'function' && gl.isContextLost()) {
          cleanup();
          return;
        }

        try {
          const now = Date.now();
          const dt = (now - lastTime) / 1000;
          lastTime = now;
          const cbs = callbacksRef.current;
          controller.update(dt, cbs.getSnapshot(), cbs.localPlayerId, cbs.getLocalControl(), {
            onProjectedLabels: cbs.onProjectedLabels,
            onCombatPopups: cbs.onCombatPopups,
            onCombatEvent: cbs.onCombatEvent,
          });
          renderer.render(controller.scene, controller.camera);
          gl.endFrameEXP();
          if (mountedRef.current) {
            rafRef.current = requestAnimationFrame(renderLoop);
          }
        } catch (loopErr) {
          cleanup();
          const msg =
            loopErr instanceof Error ? loopErr.message : 'Erro durante renderização 3D.';
          callbacksRef.current.onFatalError?.(msg);
        }
      };

      rafRef.current = requestAnimationFrame(renderLoop);
    } catch (initErr) {
      cleanup();
      const msg =
        initErr instanceof Error
          ? initErr.message
          : 'Falha ao inicializar OpenGL ES no dispositivo.';
      callbacksRef.current.onFatalError?.(msg);
    }
  };

  return (
    <View style={styles.wrap} pointerEvents="none">
      <GLView style={StyleSheet.absoluteFill} onContextCreate={handleContextCreate} />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
});
