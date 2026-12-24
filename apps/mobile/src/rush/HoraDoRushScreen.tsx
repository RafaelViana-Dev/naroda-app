import {
  RUSH_DASH_COST,
  RUSH_LASER_RANGE,
  RUSH_MAG_SIZE,
  RUSH_MAX_HP,
  RUSH_MAX_STAMINA,
  RoomPublicState,
  RushFrameSnapshot,
  RushPlayerSnapshot,
  findAutoAimAngle,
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
  triggerHapticWarning,
} from '../utils/platform';
import { RushArenaCanvas } from './RushArenaCanvas';
import { LocalAimOverride, ProjectedPlayerLabel } from './sceneController';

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

const ANALOG_RADIUS = 56;
const SHOOT_DRAG_THRESHOLD = 12;
const AIM_PAD_RADIUS = 48;

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function HoraDoRushScreen({ room, localPlayerId, onLeave }: HoraDoRushScreenProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const sendRushInput = useRoomStore((s) => s.sendRushInput);
  const sendRushAction = useRoomStore((s) => s.sendRushAction);

  // Força horizontal: em navegadores retrato (iPhone Safari), rotaciona o container em 90°
  const forceCssRotate = Platform.OS === 'web' && winH > winW;
  const arenaW = forceCssRotate ? winH : winW;
  const arenaH = forceCssRotate ? winW : winH;

  const initialMapId = room.rush?.mapId ?? 'praca-churrasco';
  const [snapHud, setSnapHud] = useState<RushFrameSnapshot | null>(() => getLatestRushSnapshot());
  const [labels, setLabels] = useState<ProjectedPlayerLabel[]>([]);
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
  const [killBanner, setKillBanner] = useState<string | null>(null);

  const analogTouchIdRef = useRef<string | number | null>(null);
  const analogOriginRef = useRef({ x: 0, y: 0 });
  const moveVecRef = useRef({ x: 0, z: 0 });
  const shootTouchIdRef = useRef<string | number | null>(null);
  const shootOriginRef = useRef({ x: 0, y: 0 });
  const shootDraggedRef = useRef(false);
  const aimOverrideRef = useRef<LocalAimOverride>({
    aimAngle: 0,
    isAiming: false,
    hasOverride: false,
  });
  const lastInputSentAtRef = useRef(0);
  const killTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenKillEventsRef = useRef<Set<number>>(new Set());
  const wasInZoneDangerRef = useRef(false);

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

  // Inscreve nos snapshots do servidor (~20 Hz) e atualiza HUD suavemente
  useEffect(() => {
    let lastHudUpdate = 0;
    const unsub = subscribeRushSnapshot((snap) => {
      const now = Date.now();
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

      if (now - lastHudUpdate >= 70 || snap.phase !== 'PLAYING') {
        lastHudUpdate = now;
        setSnapHud(snap);
      }
    });
    return unsub;
  }, [localPlayerId]);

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
      moveVecRef.current = { x, z };
      sendRushInput({
        moveX: x,
        moveZ: z,
        aimAngle: aimOverrideRef.current.hasOverride ? aimOverrideRef.current.aimAngle : undefined,
        isAiming: aimOverrideRef.current.isAiming,
      });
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
        sendRushAction({ action: 'DASH' });
      } else if (k === 'r') {
        sendRushAction({ action: 'RELOAD' });
      } else if (k === 'e' || k === 'q') {
        sendRushAction({ action: 'USE_MEDKIT' });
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
  }, [sendRushAction, sendRushInput]);

  // Converte coordenadas de toque do viewport real para o espaço horizontal do jogo
  const mapTouchPoint = useCallback(
    (pageX: number, pageY: number) => {
      if (forceCssRotate) {
        // Container rotacionado +90° (clockwise) no centro da tela retrato:
        // novoX (eixo horizontal do jogo) vem de pageY; novoY vem de (winW - pageX)
        return {
          x: pageY,
          y: winW - pageX,
        };
      }
      return { x: pageX, y: pageY };
    },
    [forceCssRotate, winW],
  );

  const emitInputThrottled = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && now - lastInputSentAtRef.current < 36) return;
      lastInputSentAtRef.current = now;
      sendRushInput({
        moveX: moveVecRef.current.x,
        moveZ: moveVecRef.current.z,
        aimAngle: aimOverrideRef.current.hasOverride ? aimOverrideRef.current.aimAngle : undefined,
        isAiming: aimOverrideRef.current.isAiming,
      });
    },
    [sendRushInput],
  );

  // ======================================================
  // Analógico Flutuante Esquerdo (aparece onde tocar)
  // ======================================================
  const onAnalogStart = (e: GestureResponderEvent) => {
    if (analogTouchIdRef.current !== null) return;
    const t = e.nativeEvent.changedTouches?.[0] ?? e.nativeEvent;
    const id = t.identifier ?? 0;
    const pt = mapTouchPoint(t.pageX, t.pageY);
    analogTouchIdRef.current = id;
    analogOriginRef.current = pt;
    moveVecRef.current = { x: 0, z: 0 };
    setAnalog({
      active: true,
      originX: pt.x,
      originY: pt.y,
      knobX: 0,
      knobY: 0,
    });
  };

  const onAnalogMove = (e: GestureResponderEvent) => {
    if (analogTouchIdRef.current === null) return;
    const touches = e.nativeEvent.touches ?? [];
    const match =
      Array.from(touches).find((item) => (item.identifier ?? 0) === analogTouchIdRef.current) ??
      e.nativeEvent;
    const pt = mapTouchPoint(match.pageX, match.pageY);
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

    moveVecRef.current = {
      x: nx / ANALOG_RADIUS,
      z: ny / ANALOG_RADIUS,
    };
    emitInputThrottled(false);
  };

  const onAnalogEnd = (e: GestureResponderEvent) => {
    if (analogTouchIdRef.current === null) return;
    const changed = e.nativeEvent.changedTouches ?? [];
    const stillThere = changed.some(
      (item) => (item.identifier ?? 0) === analogTouchIdRef.current,
    );
    if (changed.length > 0 && !stillThere) return;

    analogTouchIdRef.current = null;
    moveVecRef.current = { x: 0, z: 0 };
    setAnalog((prev) => ({ ...prev, active: false, knobX: 0, knobY: 0 }));
    emitInputThrottled(true);
  };

  // ======================================================
  // Botão de Tiro + Mira Laser 360° (arrastar mira, soltar atira; toque rápido auto-aim)
  // ======================================================
  const onShootStart = (e: GestureResponderEvent) => {
    if (shootTouchIdRef.current !== null) return;
    const t = e.nativeEvent.changedTouches?.[0] ?? e.nativeEvent;
    const id = t.identifier ?? 0;
    const pt = mapTouchPoint(t.pageX, t.pageY);
    shootTouchIdRef.current = id;
    shootOriginRef.current = pt;
    shootDraggedRef.current = false;
    setShootKnob({ active: true, dx: 0, dy: 0 });
  };

  const onShootMove = (e: GestureResponderEvent) => {
    if (shootTouchIdRef.current === null) return;
    const touches = e.nativeEvent.touches ?? [];
    const match =
      Array.from(touches).find((item) => (item.identifier ?? 0) === shootTouchIdRef.current) ??
      e.nativeEvent;
    const pt = mapTouchPoint(match.pageX, match.pageY);
    const dx = pt.x - shootOriginRef.current.x;
    const dy = pt.y - shootOriginRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist > SHOOT_DRAG_THRESHOLD) {
      shootDraggedRef.current = true;
      const angle = Math.atan2(dy, dx);
      aimOverrideRef.current = { aimAngle: angle, isAiming: true, hasOverride: true };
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
  };

  const onShootEnd = (e: GestureResponderEvent) => {
    if (shootTouchIdRef.current === null) return;
    const changed = e.nativeEvent.changedTouches ?? [];
    const matchEnd = changed.some(
      (item) => (item.identifier ?? 0) === shootTouchIdRef.current,
    );
    if (changed.length > 0 && !matchEnd) return;

    const wasDragged = shootDraggedRef.current;
    const draggedAngle = aimOverrideRef.current.aimAngle;

    shootTouchIdRef.current = null;
    shootDraggedRef.current = false;
    aimOverrideRef.current = { aimAngle: draggedAngle, isAiming: false, hasOverride: false };
    setShootKnob({ active: false, dx: 0, dy: 0 });

    const snap = getLatestRushSnapshot();
    const me = snap?.players.find((p) => p.playerId === localPlayerId && p.alive);
    if (!me || !snap) return;

    let fireAngle = draggedAngle;
    if (!wasDragged) {
      const mapDef = getRushMapById(snap.mapId);
      const enemies = snap.players
        .filter((p) => p.alive && p.playerId !== localPlayerId)
        .map((p) => ({ playerId: p.playerId, x: p.x, z: p.z }));
      fireAngle = findAutoAimAngle(me.x, me.z, me.aimAngle, enemies, mapDef, RUSH_LASER_RANGE);
    }

    void triggerHapticLight();
    sendRushAction({ action: 'SHOOT', angle: fireAngle, autoAim: !wasDragged });
    emitInputThrottled(true);
  };

  const handleDashPress = () => {
    void triggerHapticLight();
    sendRushAction({ action: 'DASH' });
  };

  const handleReloadPress = () => {
    void triggerHapticLight();
    sendRushAction({ action: 'RELOAD' });
  };

  const handleMedkitPress = () => {
    void triggerHapticLight();
    sendRushAction({ action: 'USE_MEDKIT' });
  };

  const getSnapshotStable = useCallback(() => getLatestRushSnapshot(), []);
  const getAimOverrideStable = useCallback(() => aimOverrideRef.current, []);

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
        {/* Canvas 3D Full-Screen (WebGL no browser / expo-gl no Android APK) */}
        <RushArenaCanvas
          mapId={snapHud?.mapId ?? initialMapId}
          width={arenaW}
          height={arenaH}
          localPlayerId={localPlayerId}
          getSnapshot={getSnapshotStable}
          getAimOverride={getAimOverrideStable}
          onProjectedLabels={setLabels}
        />

        {/* Barras flutuantes estilo Brawl Stars projetadas sobre a cabeça de cada jogador */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {labels.map((lbl) => (
            <View
              key={lbl.playerId}
              style={[
                styles.overheadWrap,
                { left: lbl.screenX - 44, top: lbl.screenY - 26 },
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
                    +CURA {Math.round(lbl.healProgress * 100)}%
                  </Text>
                </View>
              ) : lbl.isLocal ? (
                <View style={styles.ammoPipsRow}>
                  {Array.from({ length: RUSH_MAG_SIZE }).map((_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.ammoPip,
                        i < lbl.ammo && styles.ammoPipFilled,
                        lbl.reloading && styles.ammoPipReloading,
                      ]}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </View>

        {/* Vinheta vermelha quando fora da Zona Segura */}
        {inZoneDanger ? (
          <View pointerEvents="none" style={styles.zoneDangerOverlay}>
            <View style={styles.zoneDangerBadge}>
              <Text style={styles.zoneDangerText}>FORA DA ZONA! VOLTE JÁ!</Text>
            </View>
          </View>
        ) : null}

        {/* HUD Superior Compacto */}
        <View style={styles.topHud} pointerEvents="box-none">
          <View style={styles.topLeftGroup}>
            <Pressable
              onPress={onLeave}
              hitSlop={8}
              style={({ pressed }) => [styles.leavePill, pressed && { opacity: 0.78 }]}
            >
              <Icon name="log-out" size={14} color="#FFFDF7" strokeWidth={2.4} />
            </Pressable>

            {me ? (
              <View style={styles.barsCard}>
                <View style={styles.barRow}>
                  <Text style={styles.barTag}>HP</Text>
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
                  <Text style={styles.barTag}>ST</Text>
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

        {/* ====================================================== */}
        {/* LADO ESQUERDO: Analógico flutuante (aparece onde tocar) */}
        {/* ====================================================== */}
        {!me || me.alive ? (
          <View
            style={styles.leftTouchZone}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={onAnalogStart}
            onResponderMove={onAnalogMove}
            onResponderRelease={onAnalogEnd}
            onResponderTerminate={onAnalogEnd}
          >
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
          </View>
        ) : null}

        {/* ====================================================== */}
        {/* LADO DIREITO: Exatamente os 4 botões do jogo           */}
        {/* 1) Tiro / Mira Laser 360°  2) Dash  3) Recarregar  4) Kit Médico */}
        {/* ====================================================== */}
        {!me || me.alive ? (
          <View style={styles.rightControls} pointerEvents="box-none">
            {/* Botão 4: Kit Médico (para o personagem ao usar por 1,8s) */}
            <Pressable
              onPress={handleMedkitPress}
              disabled={!canMedkit && !me?.healing}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.medkitBtn,
                !canMedkit && !me?.healing && styles.btnDisabled,
                me?.healing && styles.medkitActive,
                pressed && canMedkit && styles.btnPressed,
              ]}
            >
              <Text style={styles.medkitPlus}>✚</Text>
              <Text style={styles.actionLabel}>
                {me?.healing ? `${Math.round(me.healProgress * 100)}%` : `x${me?.medkits ?? 0}`}
              </Text>
            </Pressable>

            {/* Botão 3: Recarregar (infinito, qualquer momento) */}
            <Pressable
              onPress={handleReloadPress}
              disabled={!canReload && !me?.reloading}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.reloadBtn,
                !canReload && !me?.reloading && styles.btnDisabled,
                me?.reloading && styles.reloadActive,
                pressed && canReload && styles.btnPressed,
              ]}
            >
              <Icon name="refresh-cw" size={20} color={COLORS.ink} strokeWidth={2.5} />
              <Text style={styles.actionLabel}>
                {me?.reloading
                  ? `${Math.round(me.reloadProgress * 100)}%`
                  : `${me?.ammo ?? 5}/5`}
              </Text>
            </Pressable>

            {/* Botão 2: Dash (custa 50 de estamina) */}
            <Pressable
              onPress={handleDashPress}
              disabled={!canDash}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.dashBtn,
                !canDash && styles.btnDisabled,
                pressed && canDash && styles.btnPressed,
              ]}
            >
              <Text style={styles.dashEmoji}>⚡</Text>
              <Text style={styles.actionLabel}>-50</Text>
            </Pressable>

            {/* Botão 1: Tiro + Mira Laser 360° (arrastar gira laser; soltar atira; toque rápido auto-mira) */}
            <View
              style={[
                styles.shootPad,
                (me?.reloading || (me?.ammo ?? 0) <= 0) && styles.btnDisabled,
                shootKnob.active && styles.shootPadActive,
              ]}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={onShootStart}
              onResponderMove={onShootMove}
              onResponderRelease={onShootEnd}
              onResponderTerminate={onShootEnd}
            >
              <View
                pointerEvents="none"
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
                <Text style={styles.shootIcon}>🎯</Text>
                <Text style={styles.shootText}>
                  {me?.reloading ? 'REC.' : `${me?.ammo ?? 5}`}
                </Text>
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
    width: 88,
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
    width: 58,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(24,20,18,0.85)',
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
    gap: 2,
    marginTop: 2,
  },
  ammoPip: {
    width: 9,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(24,20,18,0.55)',
    borderWidth: 0.8,
    borderColor: '#181412',
  },
  ammoPipFilled: {
    backgroundColor: '#F4C94E',
  },
  ammoPipReloading: {
    backgroundColor: '#65AED8',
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
  },
  zoneDangerBadge: {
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
    zIndex: 20,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  leavePill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(36,32,29,0.78)',
    borderWidth: 1.8,
    borderColor: 'rgba(255,253,247,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  barsCard: {
    backgroundColor: 'rgba(36,32,29,0.78)',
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
  barTag: {
    fontFamily: FONT_FAMILY.mono,
    color: '#FFFDF7',
    fontSize: 9,
    fontWeight: '800',
    width: 16,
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
    backgroundColor: 'rgba(36,32,29,0.82)',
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
    backgroundColor: 'rgba(238,108,82,0.92)',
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
    backgroundColor: 'rgba(36,32,29,0.72)',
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
    backgroundColor: 'rgba(36,32,29,0.88)',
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
    backgroundColor: 'rgba(36,32,29,0.85)',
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
  leftTouchZone: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '48%',
    zIndex: 15,
  },
  analogBase: {
    position: 'absolute',
    width: ANALOG_RADIUS * 2,
    height: ANALOG_RADIUS * 2,
    borderRadius: ANALOG_RADIUS,
    backgroundColor: 'rgba(255,253,247,0.18)',
    borderWidth: 2.5,
    borderColor: 'rgba(255,253,247,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analogKnob: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(244,201,78,0.88)',
    borderWidth: 2.5,
    borderColor: COLORS.ink,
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
    zIndex: 18,
  },
  shootPad: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: 'rgba(238,108,82,0.85)',
    borderWidth: 3.5,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...sketchShadow(3),
  },
  shootPadActive: {
    backgroundColor: 'rgba(255,75,62,0.96)',
    borderColor: '#FFFDF7',
  },
  shootKnob: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#FFFDF7',
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shootIcon: {
    fontSize: 22,
    lineHeight: 24,
  },
  shootText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 10,
    fontWeight: '700',
  },
  actionBtn: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2.8,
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
    backgroundColor: '#54AE76',
  },
  medkitActive: {
    backgroundColor: '#34D399',
    borderColor: '#FFFDF7',
  },
  reloadActive: {
    backgroundColor: '#65AED8',
    borderColor: '#FFFDF7',
  },
  btnDisabled: {
    opacity: 0.42,
  },
  btnPressed: {
    transform: [{ scale: 0.92 }],
  },
  dashEmoji: {
    fontSize: 20,
    lineHeight: 22,
  },
  medkitPlus: {
    fontSize: 20,
    lineHeight: 22,
    color: '#FFFDF7',
    fontWeight: '900',
  },
  actionLabel: {
    fontFamily: FONT_FAMILY.mono,
    color: COLORS.ink,
    fontSize: 10,
    fontWeight: '800',
    marginTop: 1,
  },
});
