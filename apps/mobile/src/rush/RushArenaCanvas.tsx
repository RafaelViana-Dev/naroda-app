import { RushEventKind, RushFrameSnapshot, RushMapId } from '@naroda/shared';
import { ExpoWebGLRenderingContext, GLView } from 'expo-gl';
import React, { memo, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import * as THREE from 'three';
import {
  CombatPopupProjection,
  LocalControlState,
  ProjectedPlayerLabel,
  RushSceneController,
} from './sceneController';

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
}: RushArenaCanvasProps) {
  const rafRef = useRef<number | null>(null);
  const controllerRef = useRef<RushSceneController | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const callbacksRef = useRef({
    getSnapshot,
    getLocalControl,
    onProjectedLabels,
    onCombatPopups,
    onCombatEvent,
    localPlayerId,
  });
  callbacksRef.current = {
    getSnapshot,
    getLocalControl,
    onProjectedLabels,
    onCombatPopups,
    onCombatEvent,
    localPlayerId,
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      controllerRef.current?.dispose();
      rendererRef.current?.dispose();
      controllerRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    const renderer = rendererRef.current;
    const controller = controllerRef.current;
    if (renderer && controller) {
      controller.setViewport(Math.max(1, width), Math.max(1, height));
    }
  }, [width, height]);

  const handleContextCreate = (gl: ExpoWebGLRenderingContext) => {
    const rawPixelStorei = gl.pixelStorei.bind(gl);
    gl.pixelStorei = (pname: number, param: number | boolean) => {
      try {
        if (pname === gl.UNPACK_ALIGNMENT) {
          rawPixelStorei(pname, param);
        }
      } catch {
        // Ignora parâmetros web-only
      }
    };

    const drawW = gl.drawingBufferWidth || Math.max(1, Math.round(width));
    const drawH = gl.drawingBufferHeight || Math.max(1, Math.round(height));

    const mockCanvas = {
      width: drawW,
      height: drawH,
      style: {},
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      clientWidth: drawW,
      clientHeight: drawH,
    } as unknown as HTMLCanvasElement;

    const renderer = new THREE.WebGLRenderer({
      canvas: mockCanvas,
      context: gl as unknown as WebGLRenderingContext,
      antialias: true,
    });
    renderer.setSize(drawW, drawH, false);
    renderer.setClearColor('#252B36', 1);
    rendererRef.current = renderer;

    const controller = new RushSceneController(mapId);
    controller.setViewport(Math.max(1, width), Math.max(1, height));
    controllerRef.current = controller;

    let lastTime = Date.now();
    const renderLoop = () => {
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
      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);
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
