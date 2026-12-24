import {
  AVATAR_ACCESSORIES,
  AVATAR_BACKGROUNDS,
  AVATAR_CONJUNTOS,
  AVATAR_FACES,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIRS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_OUTFITS,
  AVATAR_POSES,
  AVATAR_SKIN_TONES,
  CustomAvatarConfig,
  NANO_BANANA_LOOKS,
  parseAvatar,
  randomizeAvatarConfig,
  serializeAvatar,
} from '@naroda/shared';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS, FONT_FAMILY, RADII, SPACING, sketchShadow } from '../theme/tokens';
import { AvatarPartPreview, AvatarView } from './AvatarView';
import { NarodaButton } from './NarodaButton';
import {
  ColorfulOutlineTitle,
  ColoredPencilSwatch,
  DogEarPaperCard,
  MaskingTape,
  PartyCrowdFooter,
  SketchRibbonBanner,
  SpeechBubbleNote,
} from './SketchPrimitives';

type CreatorTab = 'CONJUNTOS' | 'ROSTO' | 'CABELO' | 'ROUPAS' | 'ACESSORIOS' | 'CORES';

const TABS: { id: CreatorTab; label: string; emoji: string }[] = [
  { id: 'CONJUNTOS', label: 'CONJUNTOS', emoji: '🦸' },
  { id: 'ROSTO', label: 'ROSTO', emoji: '😀' },
  { id: 'CABELO', label: 'CABELO', emoji: '👩' },
  { id: 'ROUPAS', label: 'ROUPAS', emoji: '👕' },
  { id: 'ACESSORIOS', label: 'ACESSÓRIOS', emoji: '🕶️' },
  { id: 'CORES', label: 'CORES', emoji: '🎨' },
];

interface AvatarCreatorStudioProps {
  initialNickname: string;
  initialAvatar: string;
  onSave: (nickname: string, serializedAvatar: string) => void;
  onBack?: () => void;
  compactModal?: boolean;
}

export function AvatarCreatorStudio({
  initialNickname,
  initialAvatar,
  onSave,
  onBack,
  compactModal = false,
}: AvatarCreatorStudioProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [activeTab, setActiveTab] = useState<CreatorTab>('CONJUNTOS');
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<CustomAvatarConfig>(() => {
    const parsed = parseAvatar(initialAvatar);
    return parsed.kind === 'custom'
      ? parsed.config
      : randomizeAvatarConfig();
  });

  useEffect(() => {
    setNickname(initialNickname);
    const parsed = parseAvatar(initialAvatar);
    if (parsed.kind === 'custom') {
      setConfig(parsed.config);
    }
  }, [initialNickname, initialAvatar]);

  const updateField = <K extends keyof CustomAvatarConfig>(
    key: K,
    value: CustomAvatarConfig[K],
    clearPreset = true,
    clearConjunto = false,
  ) => {
    setConfig((prev) => ({
      ...prev,
      [key]: value,
      ...(clearPreset ? { presetId: null } : {}),
      ...(clearConjunto ? { conjuntoId: null } : {}),
    }));
  };

  const handleSave = () => {
    const clean = nickname.trim();
    if (clean.length < 2) {
      setError('Use um apelido com pelo menos 2 letras.');
      return;
    }
    onSave(clean.slice(0, 16), serializeAvatar(config));
  };

  const renderThreeColGrid = (items: { key: string; node: React.ReactNode }[]) => {
    const rows: { key: string; node: React.ReactNode }[][] = [];
    for (let i = 0; i < items.length; i += 3) {
      rows.push(items.slice(i, i + 3));
    }
    return (
      <View style={styles.gridWrap}>
        {rows.map((row, rIdx) => (
          <View key={`row-${rIdx}`} style={styles.gridRow}>
            {row.map((item) => (
              <React.Fragment key={item.key}>{item.node}</React.Fragment>
            ))}
            {row.length < 3
              ? Array.from({ length: 3 - row.length }).map((_, sIdx) => (
                  <View key={`sp-${rIdx}-${sIdx}`} style={{ flex: 1 }} />
                ))
              : null}
          </View>
        ))}
      </View>
    );
  };

  const renderTabContent = () => {
    if (activeTab === 'CONJUNTOS') {
      const conjuntoCards = [
        {
          key: 'sem-conjunto',
          node: (
            <DogEarPaperCard
              selected={config.presetId === null && config.conjuntoId === null}
              label="Roupa Livre"
              onPress={() =>
                setConfig((prev) => ({ ...prev, presetId: null, conjuntoId: null }))
              }
            >
              <AvatarPartPreview
                kind="conjunto"
                index={0}
                conjuntoId={null}
                config={config}
                size={62}
              />
            </DogEarPaperCard>
          ),
        },
        ...AVATAR_CONJUNTOS.map((item, idx) => ({
          key: item.id,
          node: (
            <DogEarPaperCard
              selected={config.presetId === null && config.conjuntoId === item.id}
              label={item.label}
              onPress={() =>
                setConfig((prev) => ({ ...prev, presetId: null, conjuntoId: item.id }))
              }
            >
              <AvatarPartPreview
                kind="conjunto"
                index={idx + 1}
                conjuntoId={item.id}
                config={config}
                size={62}
              />
            </DogEarPaperCard>
          ),
        })),
      ];

      return (
        <>
          <View style={styles.conjuntoNoteCard}>
            <Text style={styles.conjuntoNoteText}>
              Heróis Marvel no traço NaRoda! O <Text style={styles.conjuntoNoteBold}>Dr. Destino</Text> equipa máscara e armadura completa; os demais vestem seu avatar como fantasia (mantendo seu rosto, pele e cabelo)!
            </Text>
          </View>
          {renderThreeColGrid(conjuntoCards)}
          {config.conjuntoId === 'doom' ? (
            <View style={styles.doomHintBadge}>
              <Text style={styles.doomHintText}>
                🎭 Dr. Destino cobre o rosto e cabelo (suas escolhas continuam salvas caso troque de conjunto).
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.swatchTitle}>Cor do cabelo</Text>
              <View style={styles.swatchRow}>
                {AVATAR_HAIR_COLORS.map((hc, idx) => (
                  <ColoredPencilSwatch
                    key={hc.id}
                    color={hc.color}
                    selected={config.hairColorIdx === idx}
                    onPress={() => updateField('hairColorIdx', idx)}
                  />
                ))}
              </View>
              <Text style={styles.swatchTitle}>Tom de pele</Text>
              <View style={styles.swatchRow}>
                {AVATAR_SKIN_TONES.map((st, idx) => (
                  <ColoredPencilSwatch
                    key={st.id}
                    color={st.color}
                    selected={config.skinIdx === idx}
                    onPress={() => updateField('skinIdx', idx)}
                  />
                ))}
              </View>
            </>
          )}
        </>
      );
    }

    if (activeTab === 'CABELO') {
      return (
        <>
          {renderThreeColGrid(
            AVATAR_HAIRS.map((hair, idx) => ({
              key: hair.id,
              node: (
                <DogEarPaperCard
                  selected={config.presetId === null && config.hairIdx === idx}
                  label={hair.label}
                  onPress={() => updateField('hairIdx', idx)}
                >
                  <AvatarPartPreview kind="hair" index={idx} config={config} size={58} />
                </DogEarPaperCard>
              ),
            })),
          )}
          <Text style={styles.swatchTitle}>Cor do cabelo</Text>
          <View style={styles.swatchRow}>
            {AVATAR_HAIR_COLORS.map((hc, idx) => (
              <ColoredPencilSwatch
                key={hc.id}
                color={hc.color}
                selected={config.hairColorIdx === idx}
                onPress={() => updateField('hairColorIdx', idx)}
              />
            ))}
          </View>
        </>
      );
    }

    if (activeTab === 'ROSTO') {
      return (
        <>
          {renderThreeColGrid(
            AVATAR_FACES.map((face, idx) => ({
              key: face.id,
              node: (
                <DogEarPaperCard
                  selected={config.presetId === null && config.faceIdx === idx}
                  label={face.label}
                  onPress={() => updateField('faceIdx', idx)}
                >
                  <AvatarPartPreview kind="face" index={idx} config={config} size={58} />
                </DogEarPaperCard>
              ),
            })),
          )}
          <Text style={styles.swatchTitle}>Tom de pele</Text>
          <View style={styles.swatchRow}>
            {AVATAR_SKIN_TONES.map((st, idx) => (
              <ColoredPencilSwatch
                key={st.id}
                color={st.color}
                selected={config.skinIdx === idx}
                onPress={() => updateField('skinIdx', idx)}
              />
            ))}
          </View>
        </>
      );
    }

    if (activeTab === 'ROUPAS') {
      return (
        <>
          <Text style={styles.subSectionTitle}>Looks Ilustrados (Coleção Especial)</Text>
          {renderThreeColGrid(
            NANO_BANANA_LOOKS.map((look, idx) => ({
              key: look.id,
              node: (
                <DogEarPaperCard
                  selected={config.presetId === look.id}
                  label={look.label}
                  onPress={() =>
                    setConfig((prev) => ({ ...prev, presetId: look.id, conjuntoId: null }))
                  }
                >
                  <AvatarPartPreview
                    kind="preset"
                    index={idx}
                    presetId={look.id}
                    config={config}
                    size={62}
                  />
                </DogEarPaperCard>
              ),
            })),
          )}

          <Text style={[styles.subSectionTitle, { marginTop: SPACING.md }]}>
            Roupas Modulares (combine livremente)
          </Text>
          {renderThreeColGrid(
            AVATAR_OUTFITS.map((outfit, idx) => ({
              key: outfit.id,
              node: (
                <DogEarPaperCard
                  selected={
                    config.presetId === null &&
                    config.conjuntoId === null &&
                    config.outfitIdx === idx
                  }
                  label={outfit.label}
                  onPress={() => updateField('outfitIdx', idx, true, true)}
                >
                  <AvatarPartPreview kind="outfit" index={idx} config={config} size={62} />
                </DogEarPaperCard>
              ),
            })),
          )}
          <Text style={styles.swatchTitle}>Cor da roupa</Text>
          <View style={styles.swatchRow}>
            {AVATAR_OUTFIT_COLORS.map((oc, idx) => (
              <ColoredPencilSwatch
                key={oc.id}
                color={oc.primary}
                selected={config.outfitColorIdx === idx}
                onPress={() => updateField('outfitColorIdx', idx, true, true)}
              />
            ))}
          </View>
        </>
      );
    }

    if (activeTab === 'ACESSORIOS') {
      return (
        <>
          {renderThreeColGrid(
            AVATAR_ACCESSORIES.map((acc, idx) => ({
              key: acc.id,
              node: (
                <DogEarPaperCard
                  selected={config.presetId === null && config.accessoryIdx === idx}
                  label={acc.label}
                  onPress={() => updateField('accessoryIdx', idx)}
                >
                  <AvatarPartPreview kind="accessory" index={idx} config={config} size={58} />
                </DogEarPaperCard>
              ),
            })),
          )}
          <Text style={[styles.subSectionTitle, { marginTop: SPACING.md }]}>Pose</Text>
          <View style={styles.poseRow}>
            {AVATAR_POSES.map((pose, idx) => {
              const selected = config.presetId === null && config.poseIdx === idx;
              return (
                <Pressable
                  key={pose.id}
                  onPress={() => updateField('poseIdx', idx)}
                  style={[styles.poseChip, selected && styles.poseChipActive]}
                >
                  <Text style={[styles.poseChipText, selected && { color: COLORS.ink }]}>
                    {pose.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      );
    }

    // CORES
    return (
      <View style={{ gap: SPACING.md }}>
        <View style={styles.paletteBlock}>
          <Text style={styles.swatchTitle}>Tom de pele</Text>
          <View style={styles.swatchRow}>
            {AVATAR_SKIN_TONES.map((st, idx) => (
              <ColoredPencilSwatch
                key={st.id}
                color={st.color}
                selected={config.skinIdx === idx}
                onPress={() => updateField('skinIdx', idx)}
              />
            ))}
          </View>
        </View>

        <View style={styles.paletteBlock}>
          <Text style={styles.swatchTitle}>Cor do cabelo</Text>
          <View style={styles.swatchRow}>
            {AVATAR_HAIR_COLORS.map((hc, idx) => (
              <ColoredPencilSwatch
                key={hc.id}
                color={hc.color}
                selected={config.hairColorIdx === idx}
                onPress={() => updateField('hairColorIdx', idx)}
              />
            ))}
          </View>
        </View>

        <View style={styles.paletteBlock}>
          <Text style={styles.swatchTitle}>Cor da roupa</Text>
          <View style={styles.swatchRow}>
            {AVATAR_OUTFIT_COLORS.map((oc, idx) => (
              <ColoredPencilSwatch
                key={oc.id}
                color={oc.primary}
                selected={config.outfitColorIdx === idx}
                onPress={() => updateField('outfitColorIdx', idx)}
              />
            ))}
          </View>
        </View>

        <Text style={styles.subSectionTitle}>Fundo da Polaroid</Text>
        {renderThreeColGrid(
          AVATAR_BACKGROUNDS.map((bg, idx) => ({
            key: bg.id,
            node: (
              <DogEarPaperCard
                selected={config.bgIdx === idx}
                label={bg.label}
                onPress={() => updateField('bgIdx', idx, false)}
              >
                <AvatarPartPreview kind="bg" index={idx} config={config} size={58} />
              </DogEarPaperCard>
            ),
          })),
        )}
      </View>
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, minHeight: 0 }}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        {/* Cabeçalho fiel a criacao-de-avatar-personalizado.jpeg */}
        <ColorfulOutlineTitle
          lines={['CRIE SEU', 'PERSONAGEM']}
          fontSize={compactModal ? 34 : 38}
          rightBadge="palette"
        />
        <SketchRibbonBanner text="MONTE SEU AVATAR PRO ROLÊ!" trailingEmoji="⚡" />

        {/* Linha do Apelido */}
        <View style={styles.nickRow}>
          <Text style={styles.nickLabel}>APELIDO NO JOGO:</Text>
          <View style={styles.nickInputWrap}>
            <TextInput
              value={nickname}
              onChangeText={(t) => {
                setNickname(t);
                setError(null);
              }}
              placeholder="PEDRO"
              placeholderTextColor={COLORS.textMuted}
              maxLength={16}
              autoCapitalize="words"
              style={styles.nickInput}
            />
            <Text style={styles.pencilEmoji}>✏️</Text>
          </View>
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {/* Palco Polaroid + Seta + Botão Sortear */}
        <View style={styles.stageRow}>
          <View style={styles.stageLeft}>
            <Svg width={44} height={54} viewBox="0 0 44 54">
              <Path
                d="M36 8 C18 14, 10 30, 14 46"
                stroke={COLORS.ink}
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
              />
              <Path
                d="M8 38 L14 47 L22 40"
                stroke={COLORS.ink}
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          <View style={styles.polaroidFrame}>
            <MaskingTape position="top-left" width={38} height={12} />
            <MaskingTape position="top-right" width={38} height={12} />
            <MaskingTape position="bottom-left" width={38} height={12} />
            <MaskingTape position="bottom-right" width={38} height={12} />
            <AvatarView config={config} size={136} rounded={false} bordered />
          </View>

          <View style={styles.stageRight}>
            <Pressable
              onPress={() => setConfig(randomizeAvatarConfig())}
              style={({ pressed }) => [
                styles.randomBtn,
                pressed && { transform: [{ translateY: 2 }] },
              ]}
            >
              <Text style={styles.randomBtnText}>SORTEAR 🎲</Text>
            </Pressable>
          </View>
        </View>

        {/* 6 Abas estilo bilhete picotado */}
        <View style={styles.tabsBar}>
          <View style={styles.tabsLine} />
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[styles.tabCard, active && styles.tabCardActive]}
              >
                {active ? <MaskingTape position="top-center" width={28} height={9} /> : null}
                {active ? <Text style={styles.tabMedal}>⭐</Text> : null}
                <Text style={styles.tabEmoji}>{tab.emoji}</Text>
                <Text style={styles.tabLabel} numberOfLines={1}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Área da grade de peças */}
        <View style={styles.pickerArea}>{renderTabContent()}</View>

        {/* Rodapé com Salvar Avatar, Balões e Galera */}
        {!compactModal ? (
          <PartyCrowdFooter>
            <NarodaButton
              label="SALVAR AVATAR!"
              rightEmoji="🚀"
              pill
              onPress={handleSave}
              style={{ width: '100%', maxWidth: 270 }}
            />
            <View style={styles.bottomActionsRow}>
              <SpeechBubbleNote text="Ficou massa! 🔥" tailSide="left" />
              {onBack ? (
                <NarodaButton
                  label="VOLTAR ↩️"
                  variant="secondary"
                  size="sm"
                  onPress={onBack}
                />
              ) : null}
              <SpeechBubbleNote text="Partiu jogar! 🙌" tailSide="right" />
            </View>
          </PartyCrowdFooter>
        ) : (
          <View style={{ gap: SPACING.sm, marginTop: SPACING.lg, paddingHorizontal: SPACING.lg }}>
            <NarodaButton
              label="SALVAR AVATAR!"
              rightEmoji="🚀"
              pill
              onPress={handleSave}
            />
            {onBack ? (
              <NarodaButton
                label="VOLTAR ↩️"
                variant="secondary"
                size="sm"
                onPress={onBack}
              />
            ) : null}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  inner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  nickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
    flexWrap: 'wrap',
  },
  nickLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  nickInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.xs,
    paddingHorizontal: SPACING.md,
    minWidth: 168,
    ...sketchShadow(2),
  },
  nickInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: '700',
    paddingVertical: 6,
    minWidth: 112,
  },
  pencilEmoji: {
    fontSize: 16,
    marginLeft: 4,
  },
  errorText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 6,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.lg,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  stageLeft: {
    width: 48,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingTop: 50,
  },
  polaroidFrame: {
    backgroundColor: COLORS.bgCard,
    padding: 8,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 6,
    position: 'relative',
    ...sketchShadow(3),
  },
  stageRight: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
    maxWidth: 120,
  },
  randomBtn: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.xs,
    paddingHorizontal: 10,
    paddingVertical: 8,
    ...sketchShadow(2),
  },
  randomBtnText: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  tabsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    paddingHorizontal: SPACING.xs,
    marginBottom: SPACING.md,
    position: 'relative',
  },
  tabsLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 10,
    backgroundColor: '#E5DAC2',
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: 'rgba(36, 32, 29, 0.25)',
    marginTop: -5,
  },
  tabCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: 6,
    paddingVertical: 7,
    paddingHorizontal: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabCardActive: {
    backgroundColor: COLORS.amber,
    borderWidth: 2.2,
    transform: [{ translateY: -3 }],
    ...sketchShadow(2),
  },
  tabMedal: {
    position: 'absolute',
    top: -8,
    right: -6,
    fontSize: 13,
  },
  tabEmoji: {
    fontSize: 16,
  },
  tabLabel: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 8.2,
    fontWeight: '700',
    letterSpacing: -0.25,
    marginTop: 2,
    textAlign: 'center',
  },
  conjuntoNoteCard: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
    ...sketchShadow(2),
  },
  conjuntoNoteText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  conjuntoNoteBold: {
    color: COLORS.ink,
    fontWeight: '900',
  },
  doomHintBadge: {
    backgroundColor: '#E5F2EA',
    borderWidth: 1.8,
    borderColor: '#1F5C3A',
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
  },
  doomHintText: {
    fontFamily: FONT_FAMILY.body,
    color: '#164429',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  pickerArea: {
    paddingHorizontal: SPACING.md,
  },
  subSectionTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  gridWrap: {
    gap: 8,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  swatchTitle: {
    fontFamily: FONT_FAMILY.display,
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: SPACING.md,
    marginBottom: 6,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  paletteBlock: {
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: RADII.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    ...sketchShadow(2),
  },
  poseRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  poseChip: {
    flex: 1,
    minWidth: 74,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: RADII.sm,
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bgCard,
    alignItems: 'center',
  },
  poseChipActive: {
    backgroundColor: COLORS.amber,
    ...sketchShadow(2),
  },
  poseChipText: {
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
  },
  bottomActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    width: '100%',
    marginTop: SPACING.md,
  },
});
