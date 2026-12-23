import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  IMPOSTOR_CATEGORIES,
  getImpostorCountBounds,
  isValidAdedonhaAnswer,
  startsWithNormalizedLetter,
} from '@naroda/shared';
import { NarodaButton } from '../../src/components/NarodaButton';
import { PressHoldCard } from '../../src/components/PressHoldCard';
import { RoomQrCode } from '../../src/components/RoomQrCode';
import { useCatalogStore } from '../../src/stores/useCatalogStore';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS, FONTS, RADII, SPACING } from '../../src/theme/tokens';
import {
  buildJoinUrl,
  triggerHapticSuccess,
  triggerHapticWarning,
} from '../../src/utils/platform';

export default function RoomScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const roomCode = (code ?? '').toUpperCase();

  const { playerId, nickname, avatar } = useProfileStore();
  const catalog = useCatalogStore((s) => s.catalog);
  const store = useRoomStore();
  const { room, privateRole, connected, lastError, noticeBanner } = store;

  const [customCategory, setCustomCategory] = useState('');
  const [hasSeenOnlineCard, setHasSeenOnlineCard] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [nowTick, setNowTick] = useState(Date.now());
  const [copiedMsg, setCopiedMsg] = useState(false);

  const answersRef = useRef<Record<string, string>>({});
  const inputRefs = useRef<Record<string, { focus: () => void } | null>>({});
  const lastRoundKeyRef = useRef<string>('');

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Se recarregar a página ou entrar direto pelo link, tenta reconectar
  useEffect(() => {
    if (!roomCode) return;
    if (!room || room.code !== roomCode) {
      void store.reconnectRoom(roomCode, playerId).then((found) => {
        if (!found && nickname.trim().length >= 2) {
          router.replace({ pathname: '/room/join', params: { code: roomCode } });
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, playerId]);

  // Registra envio automático instantâneo quando alguém pede STOP!
  useEffect(() => {
    store.setStoppedCallback(() => {
      void triggerHapticWarning();
      void store.submitAdedonhaAnswers(answersRef.current);
    });
    return () => {
      store.setStoppedCallback(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Limpa campos ao iniciar nova rodada da Adedonha ou nova carta do Impostor
  useEffect(() => {
    if (!room) return;
    if (room.gameType === 'ADEDONHA' && room.adedonha) {
      const roundKey = `A-${room.adedonha.roundNumber}-${room.adedonha.currentLetter}`;
      if (lastRoundKeyRef.current !== roundKey) {
        lastRoundKeyRef.current = roundKey;
        const fresh: Record<string, string> = {};
        for (const cat of room.adedonha.categories) {
          fresh[cat.id] = '';
        }
        setAnswers(fresh);
        answersRef.current = fresh;
      }
    }
    if (room.gameType === 'IMPOSTOR' && room.impostor?.phase === 'ROLE_REVEAL') {
      const impKey = `I-${room.impostor.roundNumber}`;
      if (lastRoundKeyRef.current !== impKey) {
        lastRoundKeyRef.current = impKey;
        setHasSeenOnlineCard(false);
      }
    }
  }, [room]);

  // Tick local de 500ms para cronômetros sincronizados por timestamp
  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(interval);
  }, []);

  const handleLeave = async () => {
    await store.leaveRoom();
    router.replace('/');
  };

  const handleCopyCode = () => {
    const joinUrl = buildJoinUrl(roomCode);
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(joinUrl).catch(() => undefined);
    }
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
  };

  if (!room) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerBox}>
          <Text style={styles.titleMd}>Conectando à sala {roomCode}...</Text>
          {lastError ? <Text style={styles.errorText}>{lastError}</Text> : null}
          <NarodaButton
            label="Voltar ao Início"
            variant="secondary"
            onPress={() => router.replace('/')}
            style={{ marginTop: SPACING.xl }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const me = room.players.find((p) => p.playerId === playerId);
  const isHost = room.hostPlayerId === playerId;
  const isWaiting = Boolean(me?.waitingNextRound);
  const remainingSec = (deadline: number | null) =>
    deadline ? Math.max(0, Math.ceil((deadline - nowTick) / 1000)) : null;

  const toggleAdedonhaCategory = (name: string) => {
    const current = room.adedonhaSettings.selectedCategories;
    let next: string[];
    if (current.includes(name)) {
      if (current.length <= 4) return;
      next = current.filter((c) => c !== name);
    } else {
      if (current.length >= 10) return;
      next = [...current, name];
    }
    void store.updateSettings({ adedonhaSettings: { selectedCategories: next } });
  };

  const addCustomCategory = () => {
    const clean = customCategory.trim().slice(0, 32);
    if (clean.length < 2) return;
    const current = room.adedonhaSettings.selectedCategories;
    if (current.length >= 10 || current.includes(clean)) return;
    void store.updateSettings({
      adedonhaSettings: { selectedCategories: [...current, clean] },
    });
    setCustomCategory('');
  };

  // ==========================================
  // Cabeçalho comum da sala
  // ==========================================
  const renderHeader = () => (
    <View style={styles.roomHeader}>
      <View style={styles.headerLeft}>
        <View style={[styles.dot, { backgroundColor: connected ? COLORS.success : COLORS.warning }]} />
        <Text style={styles.roomHeaderCode}>{room.code}</Text>
      </View>
      <Pressable onPress={handleLeave}>
        <Text style={styles.leaveText}>Sair</Text>
      </Pressable>
    </View>
  );

  const renderBanners = () => (
    <>
      {noticeBanner ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{noticeBanner}</Text>
          <Pressable onPress={store.clearNotice}>
            <Text style={styles.bannerClose}>OK</Text>
          </Pressable>
        </View>
      ) : null}
      {lastError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorInline}>{lastError}</Text>
          <Pressable onPress={store.clearError}>
            <Text style={styles.bannerClose}>✕</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );

  // ==========================================
  // LOBBY
  // ==========================================
  if (room.status === 'LOBBY') {
    const impBounds = getImpostorCountBounds(Math.max(3, room.players.length));
    const minToStart = room.gameType === 'IMPOSTOR' ? 3 : 2;
    const connectedCount = room.players.filter((p) => p.connectionStatus === 'CONNECTED').length;

    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {renderHeader()}
          {renderBanners()}

          {/* Código e QR Code */}
          <View style={styles.qrCard}>
            <RoomQrCode value={buildJoinUrl(room.code)} size={132} />
            <View style={styles.codeBlocksRow}>
              {room.code.split('').map((ch, i) => (
                <View key={`${ch}-${i}`} style={styles.codeBlock}>
                  <Text style={styles.codeBlockText}>{ch}</Text>
                </View>
              ))}
            </View>
            <Pressable onPress={handleCopyCode} style={styles.copyBtn}>
              <Text style={styles.copyText}>
                {copiedMsg ? '✅ Link copiado!' : '📋 Copiar link da sala'}
              </Text>
            </Pressable>
          </View>

          {/* Lista de Jogadores */}
          <Text style={styles.sectionLabel}>
            Jogadores na Roda ({room.players.length}/{room.maxPlayers})
          </Text>
          <View style={styles.playerList}>
            {room.players.map((p) => (
              <View key={p.playerId} style={styles.playerRow}>
                <Text style={styles.playerAvatar}>{p.avatar}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.playerName}>
                    {p.isHost ? '👑 ' : ''}
                    {p.nickname}
                    {p.playerId === playerId ? ' (você)' : ''}
                  </Text>
                  <Text style={styles.playerStatus}>
                    {p.connectionStatus === 'CONNECTED' ? 'Online' : 'Reconectando...'}
                  </Text>
                </View>
                {isHost && !p.isHost ? (
                  <Pressable onPress={() => void store.kickPlayer(p.playerId)}>
                    <Text style={styles.kickText}>Remover</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>

          {/* Seletor de Jogo + Regras (Host edita, demais visualizam) */}
          <Text style={styles.sectionLabel}>Jogo da Sala</Text>
          <View style={styles.rowGap}>
            <Pressable
              disabled={!isHost}
              onPress={() => void store.updateSettings({ gameType: 'ADEDONHA' })}
              style={[
                styles.chip,
                room.gameType === 'ADEDONHA' && { borderColor: COLORS.gameAdedonha, backgroundColor: COLORS.infoSoft },
              ]}
            >
              <Text style={styles.chipText}>⚡ Adedonha / Stop!</Text>
            </Pressable>
            <Pressable
              disabled={!isHost}
              onPress={() => void store.updateSettings({ gameType: 'IMPOSTOR' })}
              style={[
                styles.chip,
                room.gameType === 'IMPOSTOR' && { borderColor: COLORS.gameImpostor, backgroundColor: COLORS.dangerSoft },
              ]}
            >
              <Text style={styles.chipText}>🕵️ Impostor</Text>
            </Pressable>
          </View>

          {room.gameType === 'ADEDONHA' ? (
            <View style={styles.settingsCard}>
              <Text style={styles.settingsTitle}>
                Categorias ({room.adedonhaSettings.selectedCategories.length}/10)
              </Text>
              <View style={styles.chipsWrap}>
                {Array.from(
                  new Set([
                    ...room.adedonhaSettings.selectedCategories,
                    ...catalog.adedonhaCategories.slice(0, 18).map((c) => c.name),
                  ]),
                ).map((name) => {
                  const selected = room.adedonhaSettings.selectedCategories.includes(name);
                  return (
                    <Pressable
                      key={name}
                      disabled={!isHost}
                      onPress={() => toggleAdedonhaCategory(name)}
                      style={[styles.miniChip, selected && styles.miniChipActiveCyan]}
                    >
                      <Text style={styles.miniChipText}>{name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {isHost ? (
                <View style={[styles.rowGap, { marginTop: SPACING.sm }]}>
                  <TextInput
                    value={customCategory}
                    onChangeText={setCustomCategory}
                    placeholder="Categoria personalizada..."
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.inlineInput}
                    maxLength={32}
                  />
                  <NarodaButton
                    label="+"
                    onPress={addCustomCategory}
                    accentColor={COLORS.gameAdedonha}
                    style={{ minWidth: 52, minHeight: 44 }}
                  />
                </View>
              ) : null}

              <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Rodadas</Text>
              <View style={styles.rowGap}>
                {[3, 5, 7, 10].map((r) => (
                  <Pressable
                    key={r}
                    disabled={!isHost}
                    onPress={() => void store.updateSettings({ adedonhaSettings: { totalRounds: r } })}
                    style={[styles.miniChip, { flex: 1, alignItems: 'center' }, room.adedonhaSettings.totalRounds === r && styles.miniChipActiveCyan]}
                  >
                    <Text style={styles.miniChipText}>{r}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Letras</Text>
              <View style={styles.rowGap}>
                <Pressable
                  disabled={!isHost}
                  onPress={() => void store.updateSettings({ adedonhaSettings: { alphabetMode: 'CLASSIC_BR' } })}
                  style={[styles.miniChip, { flex: 1, alignItems: 'center' }, room.adedonhaSettings.alphabetMode === 'CLASSIC_BR' && styles.miniChipActiveCyan]}
                >
                  <Text style={styles.miniChipText}>Clássico BR</Text>
                </Pressable>
                <Pressable
                  disabled={!isHost}
                  onPress={() => void store.updateSettings({ adedonhaSettings: { alphabetMode: 'FULL' } })}
                  style={[styles.miniChip, { flex: 1, alignItems: 'center' }, room.adedonhaSettings.alphabetMode === 'FULL' && styles.miniChipActiveCyan]}
                >
                  <Text style={styles.miniChipText}>Completo (A-Z)</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.settingsCard}>
              <Text style={styles.settingsTitle}>Variante</Text>
              <View style={styles.rowGap}>
                <Pressable
                  disabled={!isHost}
                  onPress={() => void store.updateSettings({ impostorSettings: { variant: 'CLASSIC' } })}
                  style={[styles.miniChip, { flex: 1, alignItems: 'center' }, room.impostorSettings.variant === 'CLASSIC' && styles.miniChipActiveRed]}
                >
                  <Text style={styles.miniChipText}>Clássico</Text>
                </Pressable>
                <Pressable
                  disabled={!isHost}
                  onPress={() => void store.updateSettings({ impostorSettings: { variant: 'UNDERCOVER' } })}
                  style={[styles.miniChip, { flex: 1, alignItems: 'center' }, room.impostorSettings.variant === 'UNDERCOVER' && styles.miniChipActiveRed]}
                >
                  <Text style={styles.miniChipText}>Palavra Disfarçada</Text>
                </Pressable>
              </View>

              <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>
                Impostores ({impBounds.min} a {impBounds.max})
              </Text>
              <View style={styles.rowGap}>
                {[1, 2, 3].map((n) => (
                  <Pressable
                    key={n}
                    disabled={!isHost || n > impBounds.max}
                    onPress={() => void store.updateSettings({ impostorSettings: { numImpostors: n } })}
                    style={[
                      styles.miniChip,
                      { flex: 1, alignItems: 'center', opacity: n > impBounds.max ? 0.35 : 1 },
                      room.impostorSettings.numImpostors === n && styles.miniChipActiveRed,
                    ]}
                  >
                    <Text style={styles.miniChipText}>{n}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Tema</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {['ALL', ...IMPOSTOR_CATEGORIES].map((cat) => (
                  <Pressable
                    key={cat}
                    disabled={!isHost}
                    onPress={() => void store.updateSettings({ impostorSettings: { category: cat } })}
                    style={[styles.miniChip, room.impostorSettings.category === cat && styles.miniChipActiveRed]}
                  >
                    <Text style={styles.miniChipText}>{cat === 'ALL' ? 'Todos' : cat}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {isHost ? (
            <NarodaButton
              label={
                connectedCount < minToStart
                  ? `Aguardando jogadores (${connectedCount}/${minToStart})`
                  : 'Iniciar Partida!'
              }
              disabled={connectedCount < minToStart}
              accentColor={room.gameType === 'IMPOSTOR' ? COLORS.gameImpostor : COLORS.gameAdedonha}
              onPress={() => void store.startGame()}
              style={{ marginTop: SPACING.xl }}
            />
          ) : (
            <Text style={styles.waitingHostText}>
              Aguardando o anfitrião iniciar a partida...
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (isWaiting) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerBox}>
          {renderHeader()}
          <Text style={{ fontSize: 48, marginBottom: SPACING.md }}>⏳</Text>
          <Text style={styles.titleMd}>Você entrou com a partida em andamento</Text>
          <Text style={styles.subtitle}>
            Você entrará automaticamente na próxima rodada!
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================
  // QUEM É O IMPOSTOR? (ONLINE)
  // ==========================================
  if (room.gameType === 'IMPOSTOR' && room.impostor) {
    const imp = room.impostor;
    const myConfirmed = imp.confirmedRolePlayerIds.includes(playerId);
    const myVoted = imp.votedPlayerIds.includes(playerId);
    const isAlive = !imp.eliminatedPlayerIds.includes(playerId);
    const starter = room.players.find((p) => p.playerId === imp.starterPlayerId);

    if (imp.phase === 'ROLE_REVEAL') {
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <Text style={styles.sectionLabel}>
              Confirmados: {imp.confirmedRolePlayerIds.length}/{imp.activePlayerIds.length}
            </Text>
            {privateRole ? (
              <PressHoldCard
                role={privateRole.role}
                variant={privateRole.variant}
                category={privateRole.category}
                secretWord={privateRole.secretWord}
                onRevealedOnce={() => setHasSeenOnlineCard(true)}
              />
            ) : (
              <View style={styles.centerBox}>
                <Text style={styles.subtitle}>Recebendo sua carta secreta...</Text>
              </View>
            )}
            <NarodaButton
              label={myConfirmed ? '✅ Pronto — aguardando a roda...' : 'Estou pronto!'}
              disabled={!hasSeenOnlineCard || myConfirmed}
              accentColor={COLORS.gameImpostor}
              onPress={() => void store.confirmImpostorRole()}
              style={{ marginTop: SPACING.xl }}
            />
          </View>
        </SafeAreaView>
      );
    }

    if (imp.phase === 'DISCUSSION') {
      const secs = remainingSec(imp.discussionEndsAt);
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <View style={styles.heroCard}>
              <Text style={styles.kicker}>DEBATE NA RODA</Text>
              <Text style={styles.heroTitle}>Começa por {starter?.nickname ?? '...'}</Text>
              <Text style={styles.subtitle}>
                Sentido {imp.direction === 'HORARIO' ? '↻ Horário' : '↺ Anti-horário'}
              </Text>
              {secs !== null ? (
                <Text style={styles.timerBig}>
                  {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
                </Text>
              ) : (
                <Text style={styles.timerSub}>Tempo livre</Text>
              )}
              {imp.noticeMessage ? <Text style={styles.noticeInline}>{imp.noticeMessage}</Text> : null}
            </View>
            {isHost ? (
              <NarodaButton
                label="Iniciar Votação Secreta"
                accentColor={COLORS.gameImpostor}
                onPress={() => void store.startImpostorVoting()}
                style={{ marginTop: SPACING.xl }}
              />
            ) : (
              <Text style={styles.waitingHostText}>O anfitrião abrirá a votação quando decidirem.</Text>
            )}
          </View>
        </SafeAreaView>
      );
    }

    if (imp.phase === 'VOTING') {
      const secs = remainingSec(imp.votingEndsAt);
      return (
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <Text style={styles.kicker}>VOTAÇÃO SECRETA • {secs ?? 0}s</Text>
            <Text style={styles.titleLg}>Quem é o Impostor?</Text>
            <Text style={styles.subtitle}>
              Já votaram: {imp.votedPlayerIds.length}/{imp.activePlayerIds.length - imp.eliminatedPlayerIds.length}
            </Text>

            <View style={styles.voteList}>
              {room.players
                .filter((p) => imp.activePlayerIds.includes(p.playerId) && !imp.eliminatedPlayerIds.includes(p.playerId))
                .map((p) => {
                  const disabled = !isAlive || myVoted || p.playerId === playerId;
                  return (
                    <NarodaButton
                      key={p.playerId}
                      label={`${p.avatar} ${p.nickname}${p.playerId === playerId ? ' (você)' : ''}${imp.votedPlayerIds.includes(p.playerId) ? '  ✓ votou' : ''}`}
                      variant="secondary"
                      disabled={disabled}
                      onPress={() => void store.castImpostorVote(p.playerId)}
                    />
                  );
                })}
            </View>
            {myVoted ? (
              <Text style={styles.waitingHostText}>Voto registrado! Aguardando os demais...</Text>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      );
    }

    if (imp.phase === 'LAST_GUESS') {
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.container}>
            {renderHeader()}
            <View style={styles.heroCard}>
              <Text style={{ fontSize: 48 }}>🎯</Text>
              <Text style={styles.heroTitle}>{imp.lastAccusedNickname} é o Impostor!</Text>
              <Text style={styles.subtitle}>
                Antes de revelar a palavra secreta, ele tem direito a 1 palpite em voz alta!
              </Text>
            </View>
            {isHost ? (
              <View style={{ gap: SPACING.md, marginTop: SPACING.xl }}>
                <NarodaButton
                  label="✅ Acertou a palavra (Roubo!)"
                  accentColor={COLORS.gameImpostor}
                  onPress={() => void store.submitImpostorLastGuess(true)}
                />
                <NarodaButton
                  label="❌ Errou (Vitória da Roda!)"
                  variant="success"
                  onPress={() => void store.submitImpostorLastGuess(false)}
                />
              </View>
            ) : (
              <Text style={styles.waitingHostText}>Aguardando o anfitrião confirmar o chute...</Text>
            )}
          </View>
        </SafeAreaView>
      );
    }

    // RESOLUTION
    const res = imp.roundResult;
    const ranked = [...room.players].sort((a, b) => b.score - a.score);
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          {renderHeader()}
          <Text style={styles.titleLg}>
            {res?.winner === 'CITIZENS'
              ? '🎉 Vitória da Roda!'
              : res?.winner === 'IMPOSTOR_STEAL'
                ? '🔥 Roubo do Impostor!'
                : res?.winner === 'CANCELLED'
                  ? '⚠️ Rodada Cancelada'
                  : '🕵️ Vitória do Impostor!'}
          </Text>
          <Text style={styles.subtitle}>{res?.reason}</Text>

          {res ? (
            <View style={styles.settingsCard}>
              <Text style={styles.settingsTitle}>Impostor(es)</Text>
              <Text style={[styles.revealText, { color: COLORS.gameImpostor }]}>
                {res.impostorIds
                  .map((id) => room.players.find((p) => p.playerId === id)?.nickname ?? id)
                  .join(', ')}
              </Text>
              <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>
                Palavra Secreta ({res.category})
              </Text>
              <Text style={styles.revealText}>{res.citizenWord}</Text>
              {res.impostorWord ? (
                <>
                  <Text style={[styles.settingsTitle, { marginTop: SPACING.md }]}>Palavra Disfarçada</Text>
                  <Text style={[styles.revealText, { color: COLORS.gameWhoAmI }]}>{res.impostorWord}</Text>
                </>
              ) : null}
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Placar Geral</Text>
          <View style={styles.playerList}>
            {ranked.map((p, idx) => (
              <View key={p.playerId} style={styles.playerRow}>
                <Text style={styles.playerName}>
                  {idx + 1}. {p.avatar} {p.nickname}
                </Text>
                <Text style={styles.scorePts}>
                  {p.score} pts {res?.scoreDeltas[p.playerId] ? `(+${res.scoreDeltas[p.playerId]})` : ''}
                </Text>
              </View>
            ))}
          </View>

          {isHost ? (
            <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
              <NarodaButton
                label="Nova Rodada"
                accentColor={COLORS.gameImpostor}
                onPress={() => void store.playAgain()}
              />
              <NarodaButton
                label="Trocar de Jogo (Lobby)"
                variant="secondary"
                onPress={() => void store.backToLobby()}
              />
            </View>
          ) : (
            <Text style={styles.waitingHostText}>Aguardando o anfitrião iniciar a próxima...</Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ==========================================
  // ADEDONHA / STOP! (ONLINE)
  // ==========================================
  if (room.gameType === 'ADEDONHA' && room.adedonha) {
    const ad = room.adedonha;

    if (ad.phase === 'LETTER_ROULETTE') {
      return (
        <SafeAreaView style={styles.safe}>
          <View style={styles.centerBox}>
            {renderHeader()}
            <Text style={styles.kicker}>
              RODADA {ad.roundNumber} DE {ad.totalRounds}
            </Text>
            <Text style={styles.subtitle}>Letra sorteada:</Text>
            <View style={styles.letterCircle}>
              <Text style={styles.letterHero}>{ad.currentLetter}</Text>
            </View>
            <Text style={styles.waitingHostText}>Prepare os dedos...</Text>
          </View>
        </SafeAreaView>
      );
    }

    if (ad.phase === 'TYPING' || ad.phase === 'STOP_FREEZING') {
      const frozen = ad.phase === 'STOP_FREEZING';
      const invalidCats = ad.categories.filter(
        (cat) => !isValidAdedonhaAnswer(answers[cat.id] ?? '', ad.currentLetter),
      );
      const canStop = !frozen && invalidCats.length === 0;
      const secs = remainingSec(ad.typingEndsAt);

      return (
        <SafeAreaView style={styles.safe}>
          <View style={{ flex: 1 }}>
            <ScrollView
              contentContainerStyle={[styles.container, { paddingBottom: 120 }]}
              keyboardShouldPersistTaps="handled"
            >
              {renderHeader()}
              {renderBanners()}

              <View style={styles.adedonhaHeader}>
                <View style={styles.letterBadge}>
                  <Text style={styles.letterBadgeText}>{ad.currentLetter}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.titleMd}>
                    Rodada {ad.roundNumber}/{ad.totalRounds}
                  </Text>
                  <Text style={styles.playerStatus}>
                    {frozen
                      ? `Travado! Coletando respostas...`
                      : secs !== null
                        ? `Tempo restante: ${secs}s`
                        : 'Sem tempo limite — corra pro STOP!'}
                  </Text>
                </View>
              </View>

              <View style={{ gap: SPACING.md }}>
                {ad.categories.map((cat, idx) => {
                  const val = answers[cat.id] ?? '';
                  const trimmed = val.trim();
                  const wrongLetter =
                    trimmed.length > 0 && !startsWithNormalizedLetter(trimmed, ad.currentLetter);
                  const valid = isValidAdedonhaAnswer(val, ad.currentLetter);
                  return (
                    <View key={cat.id} style={styles.fieldCard}>
                      <View style={styles.fieldTop}>
                        <Text style={styles.fieldLabel}>{cat.name}</Text>
                        {valid ? (
                          <Text style={{ color: COLORS.success, fontSize: 12, fontWeight: '800' }}>✅ OK</Text>
                        ) : wrongLetter ? (
                          <Text style={{ color: COLORS.warning, fontSize: 12, fontWeight: '800' }}>
                            ⚠️ Comece com {ad.currentLetter}
                          </Text>
                        ) : null}
                      </View>
                      <TextInput
                        ref={(el) => {
                          inputRefs.current[cat.id] = el;
                        }}
                        editable={!frozen}
                        value={val}
                        onChangeText={(text) =>
                          setAnswers((prev) => ({ ...prev, [cat.id]: text }))
                        }
                        placeholder={`${ad.currentLetter}...`}
                        placeholderTextColor={COLORS.textMuted}
                        returnKeyType={idx < ad.categories.length - 1 ? 'next' : 'done'}
                        onSubmitEditing={() => {
                          const next = ad.categories[idx + 1];
                          if (next) inputRefs.current[next.id]?.focus();
                        }}
                        style={[
                          styles.fieldInput,
                          wrongLetter && { borderColor: COLORS.warning },
                          valid && { borderColor: COLORS.success },
                          frozen && { opacity: 0.6 },
                        ]}
                      />
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.stopFooter}>
              <NarodaButton
                label={
                  frozen
                    ? '✋ STOP ACIONADO!'
                    : canStop
                      ? '✋ STOP!'
                      : `Faltam ${invalidCats.length} categoria(s) válida(s)`
                }
                disabled={!canStop}
                accentColor={canStop ? COLORS.danger : COLORS.bgElevated}
                onPress={() => {
                  void triggerHapticSuccess();
                  void store.callAdedonhaStop(answers);
                }}
              />
            </View>
          </View>
        </SafeAreaView>
      );
    }

    if (ad.phase === 'REVIEW_AND_VOTING') {
      const review = ad.reviews[ad.currentReviewIndex];
      const isLastCat = ad.currentReviewIndex >= ad.reviews.length - 1;
      return (
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.container}>
            {renderHeader()}
            {renderBanners()}
            <Text style={styles.kicker}>
              CONFERÊNCIA ({ad.currentReviewIndex + 1}/{ad.reviews.length}) • LETRA {ad.currentLetter}
            </Text>
            <Text style={styles.titleLg}>{review?.categoryName}</Text>
            <Text style={styles.subtitle}>
              Todas válidas por padrão. Toque em 👎 para contestar respostas absurdas!
            </Text>

            <View style={{ gap: SPACING.sm, marginTop: SPACING.lg }}>
              {review?.groups.map((group) => {
                const iAmAuthor = group.entries.some((e) => e.playerId === playerId);
                const iRejected = group.rejectVoterIds.includes(playerId);
                const pts = group.entries[0]?.points ?? 0;

                return (
                  <View
                    key={group.normalizedAnswer}
                    style={[
                      styles.reviewGroupCard,
                      !group.isValidFormat || group.isRejected
                        ? { borderColor: COLORS.danger, opacity: 0.72 }
                        : group.inDispute
                          ? { borderColor: COLORS.warning }
                          : group.isDuplicate
                            ? { borderColor: COLORS.gameWhoAmI }
                            : { borderColor: COLORS.success },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reviewWord}>{group.displayAnswer}</Text>
                      <Text style={styles.reviewAuthors}>
                        {group.entries.map((e) => e.nickname).join(', ')}
                      </Text>
                      <Text style={styles.reviewMeta}>
                        {!group.isValidFormat
                          ? 'Inválida / em branco • 0 pts'
                          : group.isRejected
                            ? 'Anulada pela roda • 0 pts'
                            : group.inDispute
                              ? 'Em disputa (1v1) • Host decide'
                              : group.isDuplicate
                                ? `Repetida • ${pts} pts cada`
                                : `Única • ${pts} pts`}
                      </Text>
                    </View>

                    {group.isValidFormat && !iAmAuthor ? (
                      <Pressable
                        onPress={() =>
                          void store.toggleAdedonhaReject(review.categoryId, group.normalizedAnswer)
                        }
                        style={[styles.rejectBtn, iRejected && styles.rejectBtnActive]}
                      >
                        <Text style={styles.rejectText}>
                          👎 {group.rejectVoterIds.length}
                        </Text>
                      </Pressable>
                    ) : null}

                    {group.inDispute && isHost ? (
                      <View style={styles.disputeRow}>
                        <Pressable
                          onPress={() =>
                            void store.resolveAdedonhaDispute(review.categoryId, group.normalizedAnswer, false)
                          }
                          style={[styles.disputeBtn, { backgroundColor: COLORS.successSoft }]}
                        >
                          <Text style={{ color: COLORS.success, fontWeight: '800' }}>✅</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            void store.resolveAdedonhaDispute(review.categoryId, group.normalizedAnswer, true)
                          }
                          style={[styles.disputeBtn, { backgroundColor: COLORS.dangerSoft }]}
                        >
                          <Text style={{ color: COLORS.danger, fontWeight: '800' }}>❌</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {isHost ? (
              <NarodaButton
                label={isLastCat ? 'Ver Placar da Rodada' : 'Próxima Categoria →'}
                accentColor={COLORS.gameAdedonha}
                onPress={() => void store.nextAdedonhaCategory()}
                style={{ marginTop: SPACING.xl }}
              />
            ) : (
              <Text style={styles.waitingHostText}>Aguardando o anfitrião avançar...</Text>
            )}
          </ScrollView>
        </SafeAreaView>
      );
    }

    // ROUND_SCOREBOARD / FINISHED
    const isFinished = room.status === 'FINISHED';
    const ranked = ad.roundScores.length
      ? ad.roundScores
      : [...room.players]
          .sort((a, b) => b.score - a.score)
          .map((p) => ({
            playerId: p.playerId,
            nickname: p.nickname,
            roundPoints: 0,
            totalPoints: p.score,
          }));

    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          {renderHeader()}
          <Text style={styles.kicker}>
            {isFinished ? '🏆 PÓDIO FINAL' : `PLACAR DA RODADA ${ad.roundNumber}/${ad.totalRounds}`}
          </Text>
          <Text style={styles.titleLg}>
            {isFinished ? `Campeão: ${ranked[0]?.nickname ?? ''}!` : 'Ranking Atualizado'}
          </Text>

          <View style={[styles.playerList, { marginTop: SPACING.lg }]}>
            {ranked.map((s, idx) => (
              <View key={s.playerId} style={styles.playerRow}>
                <Text style={styles.playerName}>
                  {idx === 0 ? '🥇 ' : idx === 1 ? '🥈 ' : idx === 2 ? '🥉 ' : `${idx + 1}. `}
                  {s.nickname}
                </Text>
                <Text style={styles.scorePts}>
                  {s.totalPoints} pts (+{s.roundPoints})
                </Text>
              </View>
            ))}
          </View>

          {isHost ? (
            <View style={{ gap: SPACING.sm, marginTop: SPACING.xl }}>
              {isFinished ? (
                <>
                  <NarodaButton
                    label="Jogar Novamente"
                    accentColor={COLORS.gameAdedonha}
                    onPress={() => void store.playAgain()}
                  />
                  <NarodaButton
                    label="Trocar de Jogo (Lobby)"
                    variant="secondary"
                    onPress={() => void store.backToLobby()}
                  />
                </>
              ) : (
                <NarodaButton
                  label="Próxima Rodada →"
                  accentColor={COLORS.gameAdedonha}
                  onPress={() => void store.nextAdedonhaRound()}
                />
              )}
            </View>
          ) : (
            <Text style={styles.waitingHostText}>Aguardando o anfitrião...</Text>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.centerBox}>
        <Text style={styles.titleMd}>Carregando partida...</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bgPrimary },
  container: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  centerBox: {
    flex: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  roomHeaderCode: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '900', letterSpacing: 3 },
  leaveText: { color: COLORS.gameImpostor, fontSize: 14, fontWeight: '800' },

  noticeBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.infoSoft,
    borderColor: COLORS.gameAdedonha,
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  noticeText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700', flex: 1 },
  errorBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.gameImpostor,
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  errorInline: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600', flex: 1 },
  bannerClose: { color: COLORS.textPrimary, fontWeight: '900', marginLeft: 10 },

  qrCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  codeBlocksRow: { flexDirection: 'row', gap: 8, marginTop: SPACING.lg },
  codeBlock: {
    width: 44,
    height: 50,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBlockText: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '900' },
  copyBtn: { marginTop: SPACING.md, paddingVertical: 6, paddingHorizontal: 14 },
  copyText: { color: COLORS.brandPrimary, fontSize: 14, fontWeight: '800' },

  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  playerList: { gap: 8 },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  playerAvatar: { fontSize: 22 },
  playerName: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '700', flex: 1 },
  playerStatus: { color: COLORS.textMuted, fontSize: 12 },
  kickText: { color: COLORS.gameImpostor, fontSize: 13, fontWeight: '700' },

  rowGap: { flexDirection: 'row', gap: SPACING.sm },
  chip: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  chipText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },

  settingsCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginTop: SPACING.md,
  },
  settingsTitle: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniChipActiveCyan: { borderColor: COLORS.gameAdedonha, backgroundColor: COLORS.infoSoft },
  miniChipActiveRed: { borderColor: COLORS.gameImpostor, backgroundColor: COLORS.dangerSoft },
  miniChipText: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  inlineInput: {
    flex: 1,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  waitingHostText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.xl,
  },

  kicker: { color: COLORS.brandPrimary, fontSize: 12, fontWeight: '900', letterSpacing: 1.4, textAlign: 'center' },
  titleLg: { color: COLORS.textPrimary, fontSize: 28, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  titleMd: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 4 },
  errorText: { color: COLORS.gameImpostor, fontSize: 14, fontWeight: '700', marginTop: SPACING.md, textAlign: 'center' },

  heroCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  heroTitle: { color: COLORS.textPrimary, fontSize: 26, fontWeight: '900', textAlign: 'center', marginTop: 6 },
  timerBig: { color: COLORS.textPrimary, fontSize: 52, fontWeight: '900', marginTop: SPACING.lg },
  timerSub: { color: COLORS.textMuted, fontSize: 18, fontWeight: '700', marginTop: SPACING.lg },
  noticeInline: { color: COLORS.gameWhoAmI, fontSize: 14, fontWeight: '700', textAlign: 'center', marginTop: SPACING.md },
  voteList: { gap: SPACING.sm, marginTop: SPACING.lg },
  revealText: { color: COLORS.textPrimary, fontSize: 22, fontWeight: '900' },
  scorePts: { color: COLORS.gameWhoAmI, fontSize: 16, fontWeight: '900' },

  letterCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: COLORS.infoSoft,
    borderWidth: 4,
    borderColor: COLORS.gameAdedonha,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.xxl,
  },
  letterHero: { color: COLORS.textPrimary, fontSize: FONTS.heroLetter, fontWeight: '900' },
  adedonhaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  letterBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.gameAdedonha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterBadgeText: { color: '#0D0F17', fontSize: 32, fontWeight: '900' },
  fieldCard: { gap: 4 },
  fieldTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fieldLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  fieldInput: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  stopFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: SPACING.lg,
    backgroundColor: COLORS.bgPrimary,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  reviewGroupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    padding: SPACING.md,
  },
  reviewWord: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  reviewAuthors: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  reviewMeta: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  rejectBtn: {
    minWidth: 58,
    minHeight: 44,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  rejectBtnActive: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.danger,
  },
  rejectText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  disputeRow: { flexDirection: 'row', gap: 6 },
  disputeBtn: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
