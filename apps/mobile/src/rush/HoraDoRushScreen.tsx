import {
  RUSH_ANALOG_DEADZONE,
  RUSH_DASH_COOLDOWN_MS,
  RUSH_DASH_COST,
  RUSH_DASH_DURATION_MS,
  RUSH_FIRE_COOLDOWN_MS,
  RUSH_MAG_SIZE,
  RUSH_MAX_HP,
  RUSH_MAX_STAMINA,
  RoomPublicState,
  RushEventKind,
  RushFrameSnapshot,
  RushPlayerSnapshot,
  assistRushShot,
  getRushMapById,
} from '@naroda/shared';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Icon } from '../components/Icon';
import {
  getLatestRushSnapshot,
  subscribeRushSnapshot,
  useRoomStore,
} from '../stores/useRoomStore';
import { COLORS, FONT_FAMILY, RADII, sketchShadow } from '../theme/tokens';
import {
  activateKeepAwakeSafe,
  deactivateKeepAwakeSafe,
  lockLandscapeSafe,
  lockPortraitSafe,
  triggerHapticLight,
  triggerHapticSuccess,
  triggerHapticWarning,
} from '../utils/platform';
import { RushArenaCanvas } from './RushArenaCanvas';
import {
  CircularProgressRing,
  RushBoltIcon,
  RushBulletIcon,
  RushDashIcon,
  RushHeartIcon,
  RushMedkitIcon,
  RushReloadIcon,
  RushShootIcon,
  RushSkullIcon,
  RushSoundIcon,
  RushWarningIcon,
} from './RushIcons';
import { rushAudio } from './rushAudio';
import {
  CombatPopupProjection,
  LocalControlState,
  ProjectedPlayerLabel,
} from './sceneController';

interface HoraDoRushScreenProps {
  room: RoomPublicState;
  localPlayerId: string;
  onLeave: () => void;
}

interface AnalogVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

type TouchRole = 'analog' | 'shoot' | 'dash' | 'reload' | 'medkit';

const ANALOG_RADIUS = 56;
const SHOOT_DRAG_THRESHOLD = 12;
const AIM_PAD_RADIUS = 48;

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

interface CanvasBoundaryProps {
  children: React.ReactNode;
  onError: (message: string) => void;
}

interface CanvasBoundaryState {
  hasError: boolean;
}

class RushCanvasErrorBoundary extends React.Component<
  CanvasBoundaryProps,
  CanvasBoundaryState
> {
  state: CanvasBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onError(
      error?.message || 'Erro inesperado ao renderizar a arena 3D.',
    );
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export function HoraDoRushScreen({ room, localPlayerId, onLeave }: HoraDoRushScreenProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const sendRushInput = useRoomStore((s) => s.sendRushInput);
  const sendRushAction = useRoomStore((s) => s.sendRushAction);

  const [glReady, setGlReady] = useState(() => Platform.OS === 'web' || winW >= winH);
  const [glError, setGlError] = useState<string | null>(null);
  const handleFatalCanvasError = useCallback((message: string) => {
    setGlError(message);
  }, []);

  // Força horizontal: em navegadores retrato (iPhone Safari), rotaciona o container em 90°
  const forceCssRotate = Platform.OS === 'web' && winH > winW;
  const arenaW = forceCssRotate ? winH : winW;
  const arenaH = forceCssRotate ? winW : winH;

  const initialMapId = room.rush?.mapId ?? 'praca-churrasco';
  const [snapHud, setSnapHud] = useState<RushFrameSnapshot | null>(() => getLatestRushSnapshot());
  const [labels, setLabels] = useState<ProjectedPlayerLabel[]>([]);
  const [popups, setPopups] = useState<CombatPopupProjection[]>([]);
  const [analog, setAnalog] = useState<AnalogVisualState>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });
  const [shootKnob, setShootKnob] = useState<{ active: boolean; dx: number; dy: number }>({
    active: false,
    dx: 0,
    dy: 0,
  });
  const [pressedBtn, setPressedBtn] = useState<'dash' | 'reload' | 'medkit' | null>(null);
  const [killBanner, setKillBanner] = useState<string | null>(null);
  const [hitMarker, setHitMarker] = useState(false);
  const [muted, setMuted] = useState(() => rushAudio.isMuted());

  const touchOverlayRef = useRef<React.ComponentRef<typeof View>>(null);
  const activeTouchesRef = useRef<Map<number, TouchRole>>(new Map());
  const analogOriginRef = useRef({ x: 0, y: 0 });
  const shootOriginRef = useRef({ x: 0, y: 0 });
  const shootDraggedRef = useRef(false);

  const localControlRef = useRef<LocalControlState>({
    moveX: 0,
    moveZ: 0,
    aimAngle: 0,
    isAiming: false,
    hasAimOverride: false,
    aimLockUntil: 0,
    lastStopAt: 0,
    localDashUntil: 0,
    localDashCooldownUntil: 0,
    localDashDirX: 1,
    localDashDirZ: 0,
    localShotSeq: 0,
    localShotAngle: 0,
  });

  const nextShotAtRef = useRef(0);
  const queuedShotRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInputSentAtRef = useRef(0);
  const killTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hitMarkerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenKillEventsRef = useRef<Set<number>>(new Set());
  const wasInZoneDangerRef = useRef(false);
  const lastCountdownSecRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);

  const arenaDimsRef = useRef({ arenaW, arenaH, winW, forceCssRotate });
  arenaDimsRef.current = { arenaW, arenaH, winW, forceCssRotate };

  // Trava tela na horizontal e mantém ligada durante a partida
  useEffect(() => {
    activateKeepAwakeSafe();
    void lockLandscapeSafe();

    if (Platform.OS === 'web' && typeof screen !== 'undefined') {
      const ori = screen.orientation as { lock?: (mode: string) => Promise<void> } | undefined;
      void ori?.lock?.('landscape')?.catch(() => undefined);
    }

    return () => {
      deactivateKeepAwakeSafe();
      void lockPortraitSafe();
      if (killTimerRef.current) clearTimeout(killTimerRef.current);
      if (queuedShotRef.current) clearTimeout(queuedShotRef.current);
      if (hitMarkerTimerRef.current) clearTimeout(hitMarkerTimerRef.current);
      if (Platform.OS === 'web' && typeof screen !== 'undefined') {
        const ori = screen.orientation as { unlock?: () => void } | undefined;
        try {
          ori?.unlock?.();
        } catch {
          // Ignora se não suportado
        }
      }
    };
  }, []);

  // Aguarda rotação para paisagem estabilizar no Android antes de montar o GLView
  useEffect(() => {
    if (Platform.OS === 'web' || glReady) return;
    const delayMs = winW >= winH ? 90 : 550;
    const timer = setTimeout(() => {
      setGlReady(true);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [glReady, winW, winH]);

  // Inscreve nos snapshots do servidor (~30 Hz) e atualiza HUD suavemente
  useEffect(() => {
    let lastHudUpdate = 0;
    const unsub = subscribeRushSnapshot((snap) => {
      const now = Date.now();

      if (snap.phase === 'COUNTDOWN') {
        const sec = Math.max(1, Math.ceil(snap.countdownRemainingMs / 1000));
        if (lastCountdownSecRef.current !== sec) {
          lastCountdownSecRef.current = sec;
          rushAudio.playCountdown(false);
        }
      } else if (prevPhaseRef.current === 'COUNTDOWN' && snap.phase === 'PLAYING') {
        rushAudio.playCountdown(true);
      }
      prevPhaseRef.current = snap.phase;

      for (const ev of snap.events) {
        if (ev.kind === 'KILL' && !seenKillEventsRef.current.has(ev.id)) {
          seenKillEventsRef.current.add(ev.id);
          const killer = snap.players.find((p) => p.playerId === ev.playerId);
          const victim = snap.players.find((p) => p.playerId === ev.targetPlayerId);
          if (victim) {
            const msg =
              killer && killer.playerId !== victim.playerId
                ? `${killer.nickname} eliminou ${victim.nickname}`
                : `${victim.nickname} caiu na zona!`;
            setKillBanner(msg);
            if (killTimerRef.current) clearTimeout(killTimerRef.current);
            killTimerRef.current = setTimeout(() => setKillBanner(null), 2600);
          }
        }
      }

      const me = snap.players.find((p) => p.playerId === localPlayerId);
      if (me && me.alive) {
        const outside = Math.hypot(me.x - snap.zoneX, me.z - snap.zoneZ) > snap.zoneRadius;
        if (outside && !wasInZoneDangerRef.current) {
          void triggerHapticWarning();
        }
        wasInZoneDangerRef.current = outside;
      }

      if (now - lastHudUpdate >= 50 || snap.phase !== 'PLAYING') {
        lastHudUpdate = now;
        setSnapHud(snap);
      }
    });
    return unsub;
  }, [localPlayerId]);

  const emitInputThrottled = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && now - lastInputSentAtRef.current < 30) return;
      lastInputSentAtRef.current = now;
      const lc = localControlRef.current;
      sendRushInput({
        moveX: lc.moveX,
        moveZ: lc.moveZ,
        aimAngle: lc.hasAimOverride || now < lc.aimLockUntil ? lc.aimAngle : undefined,
        isAiming: lc.isAiming,
      });
    },
    [sendRushInput],
  );

  const fireShot = useCallback(
    (angle: number) => {
      if (queuedShotRef.current) clearTimeout(queuedShotRef.current);
      queuedShotRef.current = null;
      const now = Date.now();
      // Toque antes da hora: guarda o tiro e dispara assim que a arma liberar
      if (now < nextShotAtRef.current) {
        queuedShotRef.current = setTimeout(() => fireShot(angle), nextShotAtRef.current - now);
        return;
      }
      const snap = getLatestRushSnapshot();
      const me = snap?.players.find((p) => p.playerId === localPlayerId && p.alive);
      if (!me || !snap || snap.phase !== 'PLAYING' || me.reloading || me.ammo <= 0) return;
      nextShotAtRef.current = now + RUSH_FIRE_COOLDOWN_MS;

      // Mostra já o tiro com a assistência; o servidor recebe a mira original e decide
      const lc = localControlRef.current;
      const shownAngle = assistRushShot(
        me.x,
        me.z,
        angle,
        snap.players.filter((p) => p.alive && p.playerId !== localPlayerId),
        getRushMapById(snap.mapId),
      ).angle;
      if (!lc.hasAimOverride) lc.aimAngle = shownAngle;
      lc.aimLockUntil = now + 260;
      lc.localShotSeq += 1;
      lc.localShotAngle = shownAngle;
      void triggerHapticLight();
      rushAudio.playShoot(true);
      sendRushAction({ action: 'SHOOT', angle, autoAim: false });
    },
    [localPlayerId, sendRushAction],
  );

  const triggerDash = useCallback(() => {
    const now = Date.now();
    const lc = localControlRef.current;
    if (now < lc.localDashUntil || now < lc.localDashCooldownUntil) return;

    const snap = getLatestRushSnapshot();
    const me = snap?.players.find((p) => p.playerId === localPlayerId && p.alive);
    if (!me || snap?.phase !== 'PLAYING' || me.stamina < RUSH_DASH_COST || me.dashing) return;

    const moveMag = Math.hypot(lc.moveX, lc.moveZ);
    const dashAngle =
      moveMag >= RUSH_ANALOG_DEADZONE
        ? Math.atan2(lc.moveZ, lc.moveX)
        : now < lc.aimLockUntil || lc.hasAimOverride
          ? lc.aimAngle
          : me.aimAngle;
    const dx = Math.cos(dashAngle);
    const dz = Math.sin(dashAngle);
    lc.localDashDirX = dx;
    lc.localDashDirZ = dz;
    lc.localDashUntil = now + RUSH_DASH_DURATION_MS;
    lc.localDashCooldownUntil = now + RUSH_DASH_COOLDOWN_MS;

    void triggerHapticLight();
    rushAudio.playDash();
    sendRushAction({ action: 'DASH', angle: dashAngle });
  }, [localPlayerId, sendRushAction]);

  const triggerReload = useCallback(() => {
    const snap = getLatestRushSnapshot();
    const me = snap?.players.find((p) => p.playerId === localPlayerId && p.alive);
    if (!me || snap?.phase !== 'PLAYING' || me.reloading || me.ammo >= RUSH_MAG_SIZE) return;

    void triggerHapticLight();
    rushAudio.playReload();
    sendRushAction({ action: 'RELOAD' });
  }, [localPlayerId, sendRushAction]);

  const triggerMedkit = useCallback(() => {
    const snap = getLatestRushSnapshot();
    const me = snap?.players.find((p) => p.playerId === localPlayerId && p.alive);
    if (
      !me ||
      snap?.phase !== 'PLAYING' ||
      me.healing ||
      me.medkits <= 0 ||
      me.hp >= RUSH_MAX_HP
    ) {
      return;
    }

    void triggerHapticLight();
    sendRushAction({ action: 'USE_MEDKIT' });
  }, [localPlayerId, sendRushAction]);

  // Suporte WASD + teclas rápidas apenas no computador (sem botões extras na tela)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const pressed = new Set<string>();
    const emitKeys = () => {
      let x = 0;
      let z = 0;
      if (pressed.has('a') || pressed.has('arrowleft')) x -= 1;
      if (pressed.has('d') || pressed.has('arrowright')) x += 1;
      if (pressed.has('w') || pressed.has('arrowup')) z -= 1;
      if (pressed.has('s') || pressed.has('arrowdown')) z += 1;
      localControlRef.current.moveX = x;
      localControlRef.current.moveZ = z;
      emitInputThrottled(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (!pressed.has(k)) {
          pressed.add(k);
          emitKeys();
        }
      } else if (k === ' ') {
        e.preventDefault();
        triggerDash();
      } else if (k === 'r') {
        triggerReload();
      } else if (k === 'e' || k === 'q') {
        triggerMedkit();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (pressed.delete(k)) {
        emitKeys();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [emitInputThrottled, triggerDash, triggerMedkit, triggerReload]);

  // ======================================================
  // Despachante Unificado Multi-Touch (0 conflitos de Responder!)
  // ======================================================
  const mapPoint = useCallback((rawX: number, rawY: number) => {
    const { forceCssRotate: rot, winW: ww } = arenaDimsRef.current;
    if (rot) {
      return { x: rawY, y: ww - rawX };
    }
    return { x: rawX, y: rawY };
  }, []);

  const hitTestRole = useCallback((pt: { x: number; y: number }): TouchRole | null => {
    const { arenaW: aw, arenaH: ah } = arenaDimsRef.current;

    // Centros exatos dos 4 botões do lado direito (matching styles.rightControls)
    const shootCenter = { x: aw - 67, y: ah - 65, r: 58 };
    const dashCenter = { x: aw - 161, y: ah - 51, r: 38 };
    const reloadCenter = { x: aw - 151, y: ah - 127, r: 38 };
    const medkitCenter = { x: aw - 69, y: ah - 159, r: 38 };

    if (Math.hypot(pt.x - shootCenter.x, pt.y - shootCenter.y) <= shootCenter.r) return 'shoot';
    if (Math.hypot(pt.x - dashCenter.x, pt.y - dashCenter.y) <= dashCenter.r) return 'dash';
    if (Math.hypot(pt.x - reloadCenter.x, pt.y - reloadCenter.y) <= reloadCenter.r) return 'reload';
    if (Math.hypot(pt.x - medkitCenter.x, pt.y - medkitCenter.y) <= medkitCenter.r) return 'medkit';

    // Lado esquerdo: analógico flutuante em qualquer ponto (exceto botão sair/som no topo)
    if (pt.x <= aw * 0.52 && !(pt.y < 52 && pt.x < 110)) {
      return 'analog';
    }
    return null;
  }, []);

  const handleTouchBegin = useCallback(
    (id: number, rawX: number, rawY: number) => {
      if (activeTouchesRef.current.has(id)) return;
      const pt = mapPoint(rawX, rawY);
      const role = hitTestRole(pt);
      if (!role) return;

      // Impede dois dedos pegarem o mesmo analógico ou mesmo botão de tiro
      if (role === 'analog' || role === 'shoot') {
        for (const existing of activeTouchesRef.current.values()) {
          if (existing === role) return;
        }
      }

      activeTouchesRef.current.set(id, role);

      if (role === 'analog') {
        analogOriginRef.current = pt;
        localControlRef.current.moveX = 0;
        localControlRef.current.moveZ = 0;
        setAnalog({
          active: true,
          originX: pt.x,
          originY: pt.y,
          knobX: 0,
          knobY: 0,
        });
      } else if (role === 'shoot') {
        shootOriginRef.current = pt;
        shootDraggedRef.current = false;
        setShootKnob({ active: true, dx: 0, dy: 0 });
      } else if (role === 'dash') {
        setPressedBtn('dash');
        triggerDash();
      } else if (role === 'reload') {
        setPressedBtn('reload');
        triggerReload();
      } else if (role === 'medkit') {
        setPressedBtn('medkit');
        triggerMedkit();
      }
    },
    [hitTestRole, mapPoint, triggerDash, triggerMedkit, triggerReload],
  );

  const handleTouchUpdate = useCallback(
    (id: number, rawX: number, rawY: number) => {
      const role = activeTouchesRef.current.get(id);
      if (!role) return;
      const pt = mapPoint(rawX, rawY);

      if (role === 'analog') {
        const dx = pt.x - analogOriginRef.current.x;
        const dy = pt.y - analogOriginRef.current.y;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(ANALOG_RADIUS, dist);
        const nx = dist > 1e-4 ? (dx / dist) * clamped : 0;
        const ny = dist > 1e-4 ? (dy / dist) * clamped : 0;

        setAnalog({
          active: true,
          originX: analogOriginRef.current.x,
          originY: analogOriginRef.current.y,
          knobX: nx,
          knobY: ny,
        });

        localControlRef.current.moveX = nx / ANALOG_RADIUS;
        localControlRef.current.moveZ = ny / ANALOG_RADIUS;
        if (
          !localControlRef.current.hasAimOverride &&
          Date.now() >= localControlRef.current.aimLockUntil &&
          dist >= ANALOG_RADIUS * RUSH_ANALOG_DEADZONE
        ) {
          localControlRef.current.aimAngle = Math.atan2(ny, nx);
        }
        emitInputThrottled(false);
      } else if (role === 'shoot') {
        const dx = pt.x - shootOriginRef.current.x;
        const dy = pt.y - shootOriginRef.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist > SHOOT_DRAG_THRESHOLD) {
          shootDraggedRef.current = true;
          const angle = Math.atan2(dy, dx);
          localControlRef.current.aimAngle = angle;
          localControlRef.current.isAiming = true;
          localControlRef.current.hasAimOverride = true;
          const clamped = Math.min(AIM_PAD_RADIUS, dist);
          setShootKnob({
            active: true,
            dx: (dx / dist) * clamped,
            dy: (dy / dist) * clamped,
          });
          emitInputThrottled(false);
        } else {
          setShootKnob({ active: true, dx, dy });
        }
      }
    },
    [emitInputThrottled, mapPoint],
  );

  const handleTouchFinish = useCallback(
    (id: number) => {
      const role = activeTouchesRef.current.get(id);
      if (!role) return;
      activeTouchesRef.current.delete(id);

      if (role === 'analog') {
        localControlRef.current.moveX = 0;
        localControlRef.current.moveZ = 0;
        localControlRef.current.lastStopAt = Date.now();
        setAnalog((prev) => ({ ...prev, active: false, knobX: 0, knobY: 0 }));
        emitInputThrottled(true);
      } else if (role === 'shoot') {
        const wasDragged = shootDraggedRef.current;
        const lc = localControlRef.current;
        const draggedAngle = lc.aimAngle;

        shootDraggedRef.current = false;
        lc.isAiming = false;
        lc.hasAimOverride = false;
        setShootKnob({ active: false, dx: 0, dy: 0 });

        const snap = getLatestRushSnapshot();
        const me = snap?.players.find((p) => p.playerId === localPlayerId && p.alive);
        if (!me || !snap || snap.phase !== 'PLAYING' || me.reloading || me.ammo <= 0) {
          emitInputThrottled(true);
          return;
        }

        const now = Date.now();
        const fallbackAim =
          now < lc.aimLockUntil
            ? lc.aimAngle
            : Math.hypot(lc.moveX, lc.moveZ) >= RUSH_ANALOG_DEADZONE
              ? Math.atan2(lc.moveZ, lc.moveX)
              : me.aimAngle;
        const fireAngle = wasDragged ? draggedAngle : fallbackAim;

        fireShot(fireAngle);
        emitInputThrottled(true);
      } else {
        setPressedBtn(null);
      }
    },
    [emitInputThrottled, fireShot, localPlayerId],
  );

  // Web DOM Pointer Events (multi-touch Safari/Chrome + Mouse Desktop com setPointerCapture)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = touchOverlayRef.current as unknown as HTMLElement | null;
    if (!el || typeof el.addEventListener !== 'function') return;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignora se não suportado
      }
      handleTouchBegin(e.pointerId, e.clientX, e.clientY);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!activeTouchesRef.current.has(e.pointerId)) return;
      handleTouchUpdate(e.pointerId, e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      try {
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignora
      }
      handleTouchFinish(e.pointerId);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
    };
  }, [handleTouchBegin, handleTouchFinish, handleTouchUpdate]);

  const dispatchNativeTouches = useCallback(
    (e: GestureResponderEvent, handler: (id: number, x: number, y: number) => void) => {
      const touches = e.nativeEvent?.changedTouches ?? [];
      for (const t of touches) {
        const id = Number(t.identifier);
        if (Number.isFinite(id)) {
          handler(id, t.pageX, t.pageY);
        }
      }
    },
    [],
  );

  // Native Touch Events (Android / iOS multi-touch simultâneo sem roubo de responder)
  const nativeTouchProps =
    Platform.OS !== 'web'
      ? {
          onTouchStart: (e: GestureResponderEvent) => {
            dispatchNativeTouches(e, handleTouchBegin);
          },
          onTouchMove: (e: GestureResponderEvent) => {
            dispatchNativeTouches(e, handleTouchUpdate);
          },
          onTouchEnd: (e: GestureResponderEvent) => {
            dispatchNativeTouches(e, (id) => handleTouchFinish(id));
          },
          onTouchCancel: (e: GestureResponderEvent) => {
            dispatchNativeTouches(e, (id) => handleTouchFinish(id));
          },
        }
      : {};

  const handleCombatEvent = useCallback(
    (kind: RushEventKind, isLocalActor: boolean, isLocalTarget: boolean) => {
      if (kind === 'SHOOT' && !isLocalActor) {
        rushAudio.playShoot(false);
      } else if (kind === 'HIT') {
        if (isLocalActor) {
          rushAudio.playHit();
          void triggerHapticLight();
          setHitMarker(true);
          if (hitMarkerTimerRef.current) clearTimeout(hitMarkerTimerRef.current);
          hitMarkerTimerRef.current = setTimeout(() => setHitMarker(false), 160);
        } else if (isLocalTarget) {
          void triggerHapticWarning();
        }
      } else if (kind === 'WALL_HIT' && isLocalActor) {
        rushAudio.playWallHit();
      } else if (kind === 'PICKUP' && isLocalActor) {
        rushAudio.playPickup();
        void triggerHapticSuccess();
      } else if (kind === 'HEAL' && isLocalActor) {
        rushAudio.playHeal();
        void triggerHapticSuccess();
      } else if (kind === 'KILL') {
        rushAudio.playKill();
        if (isLocalActor) void triggerHapticSuccess();
      }
    },
    [],
  );

  const getSnapshotStable = useCallback(() => getLatestRushSnapshot(), []);
  const getLocalControlStable = useCallback(() => localControlRef.current, []);

  const me: RushPlayerSnapshot | undefined = snapHud?.players.find(
    (p) => p.playerId === localPlayerId,
  );
  const inZoneDanger = Boolean(
    me &&
      me.alive &&
      snapHud &&
      Math.hypot(me.x - snapHud.zoneX, me.z - snapHud.zoneZ) > snapHud.zoneRadius,
  );

  const hpPct = me ? Math.max(0, Math.min(100, (me.hp / RUSH_MAX_HP) * 100)) : 0;
  const staminaPct = me ? Math.max(0, Math.min(100, (me.stamina / RUSH_MAX_STAMINA) * 100)) : 0;
  const dashChargeProgress = me ? Math.min(1, me.stamina / RUSH_DASH_COST) : 1;
  const canDash = Boolean(me && me.alive && me.stamina >= RUSH_DASH_COST && !me.dashing);
  const canReload = Boolean(me && me.alive && !me.reloading && me.ammo < RUSH_MAG_SIZE);
  const canMedkit = Boolean(me && me.alive && !me.healing && me.medkits > 0 && me.hp < RUSH_MAX_HP);
  const mapName = getRushMapById(snapHud?.mapId ?? initialMapId).name;

  const rootStyle = forceCssRotate
    ? {
        position: 'absolute' as const,
        width: arenaW,
        height: arenaH,
        left: (winW - arenaW) / 2,
        top: (winH - arenaH) / 2,
        transform: [{ rotate: '90deg' }],
        overflow: 'hidden' as const,
        backgroundColor: '#23201D',
      }
    : styles.root;

  const webNoSelect =
    Platform.OS === 'web'
      ? ({ userSelect: 'none', touchAction: 'none' } as unknown as object)
      : null;

  return (
    <View style={forceCssRotate ? styles.outerRotateWrap : styles.outerPlainWrap}>
      <View style={[rootStyle, webNoSelect]}>
        {/* Canvas 3D Full-Screen Memoizado */}
        {glReady && !glError ? (
          <RushCanvasErrorBoundary onError={handleFatalCanvasError}>
            <RushArenaCanvas
              mapId={snapHud?.mapId ?? initialMapId}
              width={arenaW}
              height={arenaH}
              localPlayerId={localPlayerId}
              getSnapshot={getSnapshotStable}
              getLocalControl={getLocalControlStable}
              onProjectedLabels={setLabels}
              onCombatPopups={setPopups}
              onCombatEvent={handleCombatEvent}
              onFatalError={handleFatalCanvasError}
            />
          </RushCanvasErrorBoundary>
        ) : null}

        {!glReady && !glError ? (
          <View style={styles.glFallbackOverlay} pointerEvents="none">
            <View style={styles.glFallbackCard}>
              <Text style={styles.glFallbackTitle}>Preparando arena 3D...</Text>
              <Text style={styles.glFallbackText}>
                Ajustando tela horizontal para a partida.
              </Text>
            </View>
          </View>
        ) : null}

        {glError ? (
          <View style={[styles.glFallbackOverlay, { zIndex: 40 }]}>
            <View style={styles.glFallbackCard}>
              <Text style={styles.glFallbackTitle}>Erro no gráfico 3D</Text>
              <Text style={styles.glFallbackText}>
                Não foi possível iniciar o Hora do Rush neste aparelho ({glError}).
              </Text>
              <Pressable
                onPress={onLeave}
                style={({ pressed }) => [styles.glLeaveBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.glLeaveBtnText}>Voltar para a sala</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Barras flutuantes estilo Brawl Stars + Munição em cartuchos SVG */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {labels.map((lbl) => (
            <View
              key={lbl.playerId}
              style={[
                styles.overheadWrap,
                { left: lbl.screenX - 48, top: lbl.screenY - 28 },
              ]}
            >
              <Text
                style={[styles.overheadName, lbl.isLocal && { color: '#7CF2B0' }]}
                numberOfLines={1}
              >
                {lbl.nickname}
              </Text>
              <View style={styles.overheadHpBg}>
                <View
                  style={[
                    styles.overheadHpFill,
                    {
                      width: `${Math.max(0, Math.min(100, (lbl.hp / RUSH_MAX_HP) * 100))}%`,
                      backgroundColor: lbl.isLocal ? '#34D399' : '#EE6C52',
                    },
                  ]}
                />
              </View>
              {lbl.healing ? (
                <View style={styles.overheadStatusPill}>
                  <Text style={styles.overheadStatusText}>
                    CURANDO {Math.round(lbl.healProgress * 100)}%
                  </Text>
                </View>
              ) : lbl.isLocal ? (
                <View style={styles.ammoPipsRow}>
                  {Array.from({ length: RUSH_MAG_SIZE }).map((_, i) => (
                    <RushBulletIcon
                      key={i}
                      size={7}
                      filled={i < lbl.ammo}
                      reloading={lbl.reloading}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ))}

          {/* Números flutuantes de dano / cura */}
          {popups.map((pop) => (
            <Text
              key={pop.id}
              style={[
                styles.combatPopupText,
                {
                  left: pop.screenX - 24,
                  top: pop.screenY - 14,
                  color: pop.color,
                  opacity: pop.alpha,
                },
              ]}
            >
              {pop.text}
            </Text>
          ))}
        </View>

        {/* Flash rápido de Hit-Marker ao acertar inimigo */}
        {hitMarker ? (
          <View pointerEvents="none" style={styles.hitMarkerOverlay}>
            <View style={styles.hitMarkerPill}>
              <Text style={styles.hitMarkerText}>ACERTO!</Text>
            </View>
          </View>
        ) : null}

        {/* Vinheta vermelha quando fora da Zona Segura */}
        {inZoneDanger ? (
          <View pointerEvents="none" style={styles.zoneDangerOverlay}>
            <View style={styles.zoneDangerBadge}>
              <RushWarningIcon size={14} />
              <Text style={styles.zoneDangerText}>FORA DA ZONA! VOLTE JÁ!</Text>
            </View>
          </View>
        ) : null}

        {/* HUD Superior Compacto */}
        <View style={styles.topHud} pointerEvents="box-none">
          <View style={styles.topLeftGroup} pointerEvents="box-none">
            <Pressable
              onPress={onLeave}
              hitSlop={8}
              style={({ pressed }) => [styles.hudIconBtn, pressed && { opacity: 0.78 }]}
            >
              <Icon name="log-out" size={14} color="#FFFDF7" strokeWidth={2.4} />
            </Pressable>

            {Platform.OS === 'web' ? (
              <Pressable
                onPress={() => setMuted(rushAudio.toggleMute())}
                hitSlop={8}
                style={({ pressed }) => [styles.hudIconBtn, pressed && { opacity: 0.78 }]}
              >
                <RushSoundIcon size={15} muted={muted} />
              </Pressable>
            ) : null}

            {me ? (
              <View style={styles.barsCard} pointerEvents="none">
                <View style={styles.barRow}>
                  <RushHeartIcon size={12} color={hpPct <= 30 ? '#EF4444' : '#34D399'} />
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${hpPct}%`,
                          backgroundColor: hpPct <= 30 ? '#EF4444' : '#34D399',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.barVal}>{Math.ceil(me.hp)}</Text>
                </View>
                <View style={styles.barRow}>
                  <RushBoltIcon size={12} color={canDash ? '#F4C94E' : '#8A8178'} />
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${staminaPct}%`,
                          backgroundColor: canDash ? '#F4C94E' : '#8A8178',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.barVal}>{Math.floor(me.stamina)}</Text>
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.topCenterGroup} pointerEvents="none">
            <View style={styles.matchPill}>
              <Text style={styles.timerText}>{formatTimer(snapHud?.remainingMs ?? 210_000)}</Text>
              <View style={styles.matchDivider} />
              <Text style={styles.aliveText}>
                VIVOS: {snapHud?.aliveCount ?? room.players.length}
              </Text>
            </View>
            {killBanner ? (
              <View style={styles.killToast}>
                <RushSkullIcon size={13} />
                <Text style={styles.killToastText}>{killBanner}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.topRightBadge} pointerEvents="none">
            <Text style={styles.mapTag}>{mapName}</Text>
          </View>
        </View>

        {/* Contagem Regressiva Inicial (3-2-1) */}
        {snapHud?.phase === 'COUNTDOWN' ? (
          <View style={styles.countdownOverlay} pointerEvents="none">
            <View style={styles.countdownCard}>
              <Text style={styles.countdownMap}>{mapName.toUpperCase()}</Text>
              <Text style={styles.countdownNum}>
                {Math.max(1, Math.ceil(snapHud.countdownRemainingMs / 1000))}
              </Text>
              <Text style={styles.countdownHint}>PREPARE A MIRA!</Text>
            </View>
          </View>
        ) : null}

        {/* Banner caso o jogador já tenha sido eliminado (assistindo) */}
        {me && !me.alive ? (
          <View style={styles.spectatorBanner} pointerEvents="none">
            <Text style={styles.spectatorText}>
              ELIMINADO ({me.placement}º) • ASSISTINDO
            </Text>
          </View>
        ) : null}

        {/* Camada Única de Multi-Touch Simultâneo (Analógico Esquerdo + 4 Botões Direitos) */}
        {(!me || me.alive) && glReady && !glError ? (
          <View
            ref={touchOverlayRef}
            style={[StyleSheet.absoluteFill, { zIndex: 16 }]}
            {...nativeTouchProps}
          >
            {/* Visual do Analógico Flutuante Esquerdo */}
            {analog.active ? (
              <View
                pointerEvents="none"
                style={[
                  styles.analogBase,
                  {
                    left: analog.originX - ANALOG_RADIUS,
                    top: analog.originY - ANALOG_RADIUS,
                  },
                ]}
              >
                <View style={styles.analogCrossH} />
                <View style={styles.analogCrossV} />
                <View
                  style={[
                    styles.analogKnob,
                    {
                      transform: [
                        { translateX: analog.knobX },
                        { translateY: analog.knobY },
                      ],
                    },
                  ]}
                />
              </View>
            ) : (
              <View pointerEvents="none" style={styles.analogGhostHint}>
                <View style={styles.analogGhostDot} />
              </View>
            )}

            {/* Visual dos exatos 4 Botões no Lado Direito (com ícones SVG e anéis de progresso) */}
            <View style={styles.rightControls} pointerEvents="none">
              {/* 4) Botão Kit Médico */}
              <View
                style={[
                  styles.actionBtn,
                  styles.medkitBtn,
                  !canMedkit && !me?.healing && styles.btnDisabled,
                  me?.healing && styles.medkitActive,
                  pressedBtn === 'medkit' && canMedkit && styles.btnPressed,
                ]}
              >
                <CircularProgressRing
                  size={56}
                  strokeWidth={4}
                  progress={me?.healing ? me.healProgress : canMedkit ? 1 : 0}
                  color="#FFFDF7"
                />
                <RushMedkitIcon size={24} />
                <Text style={[styles.actionLabel, { color: '#FFFDF7' }]}>
                  {me?.healing ? `${Math.round(me.healProgress * 100)}%` : `x${me?.medkits ?? 0}`}
                </Text>
              </View>

              {/* 3) Botão Recarregar */}
              <View
                style={[
                  styles.actionBtn,
                  styles.reloadBtn,
                  !canReload && !me?.reloading && styles.btnDisabled,
                  me?.reloading && styles.reloadActive,
                  pressedBtn === 'reload' && canReload && styles.btnPressed,
                ]}
              >
                <CircularProgressRing
                  size={56}
                  strokeWidth={4}
                  progress={me?.reloading ? me.reloadProgress : (me?.ammo ?? 5) / RUSH_MAG_SIZE}
                  color="#F4C94E"
                />
                <RushReloadIcon size={23} />
                <Text style={styles.actionLabel}>
                  {me?.reloading
                    ? `${Math.round(me.reloadProgress * 100)}%`
                    : `${me?.ammo ?? 5}/5`}
                </Text>
              </View>

              {/* 2) Botão Dash */}
              <View
                style={[
                  styles.actionBtn,
                  styles.dashBtn,
                  !canDash && styles.btnDisabled,
                  pressedBtn === 'dash' && canDash && styles.btnPressed,
                ]}
              >
                <CircularProgressRing
                  size={56}
                  strokeWidth={4}
                  progress={dashChargeProgress}
                  color={canDash ? '#FFFDF7' : '#F4C94E'}
                />
                <RushDashIcon size={24} />
                <Text style={styles.actionLabel}>-50</Text>
              </View>

              {/* 1) Botão Tiro / Mira Laser 360° */}
              <View
                style={[
                  styles.shootPad,
                  (me?.reloading || (me?.ammo ?? 0) <= 0) && styles.btnDisabled,
                  shootKnob.active && styles.shootPadActive,
                ]}
              >
                <View
                  style={[
                    styles.shootKnob,
                    {
                      transform: [
                        { translateX: shootKnob.dx * 0.65 },
                        { translateY: shootKnob.dy * 0.65 },
                      ],
                    },
                  ]}
                >
                  <RushShootIcon
                    size={34}
                    color={COLORS.ink}
                    accentColor={shootKnob.active ? '#FACC15' : '#EE6C52'}
                  />
                  <Text style={styles.shootText}>
                    {me?.reloading ? 'REC.' : `${me?.ammo ?? 5}`}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerPlainWrap: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#23201D',
    overflow: 'hidden',
  },
  outerRotateWrap: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#23201D',
    overflow: 'hidden',
    position: 'relative',
  },
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#23201D',
    position: 'relative',
    overflow: 'hidden',
  },
  overheadWrap: {
    position: 'absolute',
    width: 96,
    alignItems: 'center',
  },
  overheadName: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 10,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    marginBottom: 2,
  },
  overheadHpBg: {
    width: 60,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(24,20,18,0.88)',
    borderWidth: 1.2,
    borderColor: '#181412',
    overflow: 'hidden',
  },
  overheadHpFill: {
    height: '100%',
  },
  overheadStatusPill: {
    marginTop: 2,
    backgroundColor: '#10B981',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  overheadStatusText: {
    fontFamily: FONT_FAMILY.body,
    color: '#FFFDF7',
    fontSize: 8,
    fontWeight: '800',
  },
  ammoPipsRow: {
    flexDirection: 'row',
    gap: 2.5,
    marginTop: 2,
    alignItems: 'center',
  },
  combatPopupText: {
    position: 'absolute',
    width: 48,
    textAlign: 'center',
    fontFamily: FONT_FAMILY.display,
    fontSize: 15,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.95)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
  },
  hitMarkerOverlay: {
    position: 'absolute',
    top: 52,
    alignSelf: 'center',
    zIndex: 22,
  },
  hitMarkerPill: {
    backgroundColor: 'rgba(250,204,21,0.92)',
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  hitMarkerText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 10,
    fontWeight: '700',
  },
  zoneDangerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 8,
    borderColor: 'rgba(225, 29, 72, 0.72)',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 52,
    zIndex: 14,
  },
  zoneDangerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(225, 29, 72, 0.92)',
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 2,
    borderColor: '#FFFDF7',
  },
  zoneDangerText: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  topHud: {
    position: 'absolute',
    top: 10,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    zIndex: 25,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  hudIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(36,32,29,0.82)',
    borderWidth: 1.8,
    borderColor: 'rgba(255,253,247,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  barsCard: {
    backgroundColor: 'rgba(36,32,29,0.82)',
    borderRadius: 10,
    borderWidth: 1.6,
    borderColor: 'rgba(255,253,247,0.35)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 3,
    minWidth: 148,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.45)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  barVal: {
    fontFamily: FONT_FAMILY.mono,
    color: '#FFFDF7',
    fontSize: 9,
    fontWeight: '800',
    width: 24,
    textAlign: 'right',
  },
  topCenterGroup: {
    alignItems: 'center',
    gap: 6,
  },
  matchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(36,32,29,0.84)',
    borderRadius: RADII.pill,
    borderWidth: 1.8,
    borderColor: '#F4C94E',
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  timerText: {
    fontFamily: FONT_FAMILY.mono,
    color: '#FFFDF7',
    fontSize: 13,
    fontWeight: '800',
  },
  matchDivider: {
    width: 1.5,
    height: 12,
    backgroundColor: 'rgba(255,253,247,0.35)',
  },
  aliveText: {
    fontFamily: FONT_FAMILY.display,
    color: '#F4C94E',
    fontSize: 12,
    fontWeight: '700',
  },
  killToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(238,108,82,0.94)',
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    borderColor: '#FFFDF7',
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  killToastText: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 11,
    fontWeight: '700',
  },
  topRightBadge: {
    backgroundColor: 'rgba(36,32,29,0.76)',
    borderRadius: RADII.pill,
    borderWidth: 1.4,
    borderColor: 'rgba(255,253,247,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  mapTag: {
    fontFamily: FONT_FAMILY.body,
    color: '#FAF4E6',
    fontSize: 10,
    fontWeight: '800',
  },
  countdownOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  countdownCard: {
    backgroundColor: 'rgba(36,32,29,0.9)',
    borderRadius: RADII.xl,
    borderWidth: 3,
    borderColor: '#F4C94E',
    paddingHorizontal: 36,
    paddingVertical: 20,
    alignItems: 'center',
  },
  countdownMap: {
    fontFamily: FONT_FAMILY.display,
    color: '#F4C94E',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  countdownNum: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 68,
    fontWeight: '700',
    lineHeight: 74,
  },
  countdownHint: {
    fontFamily: FONT_FAMILY.body,
    color: '#FAF4E6',
    fontSize: 12,
    fontWeight: '800',
  },
  spectatorBanner: {
    position: 'absolute',
    bottom: 18,
    alignSelf: 'center',
    backgroundColor: 'rgba(36,32,29,0.88)',
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: '#EE6C52',
    paddingHorizontal: 18,
    paddingVertical: 8,
    zIndex: 25,
  },
  spectatorText: {
    fontFamily: FONT_FAMILY.display,
    color: '#FFFDF7',
    fontSize: 13,
    fontWeight: '700',
  },
  analogBase: {
    position: 'absolute',
    width: ANALOG_RADIUS * 2,
    height: ANALOG_RADIUS * 2,
    borderRadius: ANALOG_RADIUS,
    backgroundColor: 'rgba(36,32,29,0.34)',
    borderWidth: 2.5,
    borderColor: 'rgba(255,253,247,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analogCrossH: {
    position: 'absolute',
    width: ANALOG_RADIUS * 1.4,
    height: 1.5,
    backgroundColor: 'rgba(255,253,247,0.18)',
  },
  analogCrossV: {
    position: 'absolute',
    width: 1.5,
    height: ANALOG_RADIUS * 1.4,
    backgroundColor: 'rgba(255,253,247,0.18)',
  },
  analogKnob: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(244,201,78,0.92)',
    borderWidth: 2.6,
    borderColor: COLORS.ink,
    ...sketchShadow(2),
  },
  analogGhostHint: {
    position: 'absolute',
    left: 44,
    bottom: 42,
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,253,247,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analogGhostDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,253,247,0.22)',
  },
  rightControls: {
    position: 'absolute',
    right: 18,
    bottom: 16,
    width: 210,
    height: 185,
  },
  shootPad: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: 'rgba(238,108,82,0.88)',
    borderWidth: 3.5,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...sketchShadow(3),
  },
  shootPadActive: {
    backgroundColor: 'rgba(255,75,62,0.98)',
    borderColor: '#FFFDF7',
  },
  shootKnob: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFDF7',
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shootText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 10,
    fontWeight: '700',
    marginTop: -2,
  },
  actionBtn: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 3,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...sketchShadow(2.5),
  },
  dashBtn: {
    right: 112,
    bottom: 4,
    backgroundColor: '#F4C94E',
  },
  reloadBtn: {
    right: 102,
    bottom: 80,
    backgroundColor: '#4FB2A6',
  },
  medkitBtn: {
    right: 20,
    bottom: 112,
    backgroundColor: '#34A867',
  },
  medkitActive: {
    backgroundColor: '#10B981',
    borderColor: '#FFFDF7',
  },
  reloadActive: {
    backgroundColor: '#65AED8',
    borderColor: '#FFFDF7',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    transform: [{ scale: 0.92 }],
  },
  actionLabel: {
    fontFamily: FONT_FAMILY.mono,
    color: COLORS.ink,
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: -1,
  },
  glFallbackOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#252B36',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 12,
  },
  glFallbackCard: {
    maxWidth: 360,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: RADII.lg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    paddingHorizontal: 24,
    paddingVertical: 18,
    alignItems: 'center',
    ...sketchShadow(4),
  },
  glFallbackTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  glFallbackText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 6,
  },
  glLeaveBtn: {
    marginTop: 14,
    backgroundColor: COLORS.coral,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 20,
    paddingVertical: 10,
    ...sketchShadow(2),
  },
  glLeaveBtnText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.brandInk,
    fontSize: 14,
    fontWeight: '700',
  },
});
