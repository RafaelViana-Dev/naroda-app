import { RushFrameSnapshot, RushMapId } from '@naroda/shared';
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import * as THREE from 'three';
import {
  LocalAimOverride,
  ProjectedPlayerLabel,
  RushSceneController,
} from './sceneController';

export interface RushArenaCanvasProps {
  mapId: RushMapId;
  width: number;
  height: number;
  localPlayerId: string;
  getSnapshot: () => RushFrameSnapshot | null;
  getAimOverride: () => LocalAimOverride;
  onProjectedLabels?: (labels: ProjectedPlayerLabel[]) => void;
}

export function RushArenaCanvas({
  mapId,
  width,
  height,
  localPlayerId,
  getSnapshot,
  getAimOverride,
  onProjectedLabels,
}: RushArenaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<RushSceneController | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const callbacksRef = useRef({ getSnapshot, getAimOverride, onProjectedLabels, localPlayerId });
  callbacksRef.current = { getSnapshot, getAimOverride, onProjectedLabels, localPlayerId };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    rendererRef.current = renderer;

    const controller = new RushSceneController(mapId);
    controller.setViewport(Math.max(1, width), Math.max(1, height));
    controllerRef.current = controller;

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const { getSnapshot: gs, getAimOverride: ga, onProjectedLabels: cb, localPlayerId: lp } =
        callbacksRef.current;
      controller.update(dt, gs(), lp, ga(), cb);
      renderer.render(controller.scene, controller.camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      controller.dispose();
      renderer.dispose();
      controllerRef.current = null;
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const renderer = rendererRef.current;
    const controller = controllerRef.current;
    if (renderer && controller) {
      renderer.setSize(Math.max(1, width), Math.max(1, height), false);
      controller.setViewport(Math.max(1, width), Math.max(1, height));
    }
  }, [width, height]);

  return (
    <View style={styles.wrap} pointerEvents="none">
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
});
