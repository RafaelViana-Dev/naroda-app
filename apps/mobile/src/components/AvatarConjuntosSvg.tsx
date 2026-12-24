import { AVATAR_SKIN_TONES, MarvelConjuntoId } from '@naroda/shared';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { COLORS } from '../theme/tokens';

const INK = COLORS.ink;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Camada traseira do conjunto (capas, asas, escudo, katanas cruzadas).
 * Desenhada atrás do cabelo, cabeça e torso.
 */
export function renderConjuntoBackLayer(conjuntoId: MarvelConjuntoId) {
  switch (conjuntoId) {
    case 'doom':
      // Manto verde-floresta amplo de Latvéria
      return (
        <G>
          <Path
            d="M18 122 L21 78 C24 62, 34 54, 46 50 L74 50 C86 54, 96 62, 99 78 L102 122 Z"
            fill="#164429"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <Path
            d="M23 122 L26 84 C29 72, 35 66, 44 63"
            stroke="#2B754B"
            strokeWidth="3"
            fill="none"
            opacity="0.55"
          />
          <Path
            d="M97 122 L94 84 C91 72, 85 66, 76 63"
            stroke="#0F2D1B"
            strokeWidth="3"
            fill="none"
            opacity="0.65"
          />
        </G>
      );

    case 'thor-stormbreaker':
      // Capa vermelha asgardiana esvoaçante
      return (
        <G>
          <Path
            d="M14 122 L20 82 C24 76, 32 74, 42 74 L78 74 C88 74, 96 76, 100 82 L106 122 Z"
            fill="#C9342E"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <Path
            d="M22 122 L27 84 Q31 98 28 122 Z"
            fill="#96211C"
            opacity="0.65"
          />
          <Path
            d="M94 122 L91 84 Q88 99 88 122 Z"
            fill="#96211C"
            opacity="0.65"
          />
        </G>
      );

    case 'cap-mjolnir':
      // Escudo clássico de Vibranium atrás do ombro esquerdo
      return (
        <G>
          <Circle cx="26" cy="87" r="19" fill="#C9342E" stroke={INK} strokeWidth="2.4" />
          <Circle cx="26" cy="87" r="14" fill="#F2F0E8" stroke={INK} strokeWidth="1.6" />
          <Circle cx="26" cy="87" r="9.5" fill="#C9342E" stroke={INK} strokeWidth="1.5" />
          <Circle cx="26" cy="87" r="5.5" fill="#21559C" stroke={INK} strokeWidth="1.3" />
          <Polygon
            points="26,82.2 27.3,85.6 30.8,85.6 28,87.7 29.1,91.1 26,89 22.9,91.1 24,87.7 21.2,85.6 24.7,85.6"
            fill="#FFFDF7"
          />
        </G>
      );

    case 'cap-sam-wings':
      // Asas mecânicas de Vibranium de Wakanda (vermelho, branco, prata e azul)
      return (
        <G>
          {/* Asa Esquerda */}
          <G>
            <Path
              d="M42 94 L4 47 L22 50 L36 67 L46 84 Z"
              fill="#EAECEF"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <Path
              d="M40 97 L4 61 L20 62 L35 76 Z"
              fill="#C9342E"
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <Path
              d="M39 101 L8 76 L24 76 L37 86 Z"
              fill="#21559C"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <Path
              d="M39 104 L12 91 L28 90 L38 96 Z"
              fill="#EAECEF"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <Path
              d="M39 108 L18 104 L30 100 L39 103 Z"
              fill="#9AA5B4"
              stroke={INK}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Linhas de pena/articulação */}
            <Line x1="11" y1="53" x2="36" y2="79" stroke={INK} strokeWidth="1.2" opacity="0.55" />
            <Line x1="12" y1="67" x2="34" y2="84" stroke="#FFFDF7" strokeWidth="1.1" opacity="0.6" />
          </G>
          {/* Asa Direita */}
          <G>
            <Path
              d="M78 94 L116 47 L98 50 L84 67 L74 84 Z"
              fill="#EAECEF"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <Path
              d="M80 97 L116 61 L100 62 L85 76 Z"
              fill="#C9342E"
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <Path
              d="M81 101 L112 76 L96 76 L83 86 Z"
              fill="#21559C"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <Path
              d="M81 104 L108 91 L92 90 L82 96 Z"
              fill="#EAECEF"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <Path
              d="M81 108 L102 104 L90 100 L81 103 Z"
              fill="#9AA5B4"
              stroke={INK}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <Line x1="109" y1="53" x2="84" y2="79" stroke={INK} strokeWidth="1.2" opacity="0.55" />
            <Line x1="108" y1="67" x2="86" y2="84" stroke="#FFFDF7" strokeWidth="1.1" opacity="0.6" />
          </G>
        </G>
      );

    case 'sentry':
      // Capa azul-noite/preta pesada com fechos dourados
      return (
        <G>
          <Path
            d="M15 122 L20 82 C25 76, 35 76, 44 78 L76 78 C85 76, 95 76, 100 82 L105 122 Z"
            fill="#1B202B"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <Path d="M22 122 L26 86 Q29 102 27 122 Z" fill="#2B3344" opacity="0.7" />
          <Path d="M96 122 L92 86 Q90 102 91 122 Z" fill="#2B3344" opacity="0.7" />
        </G>
      );

    case 'deadpool':
      // Duas katanas cruzadas em X atrás dos ombros
      return (
        <G>
          {/* Katana Esquerda */}
          <G transform="translate(27, 74) rotate(-32)">
            <Rect x="-3.4" y="0" width="6.8" height="36" rx="2" fill="#24201D" stroke={INK} strokeWidth="1.8" />
            <Rect x="-3.4" y="6" width="6.8" height="4" fill="#C9302C" />
            {/* Guarda (tsuba) */}
            <Rect x="-7" y="-2.5" width="14" height="4" rx="1.6" fill="#D4A646" stroke={INK} strokeWidth="1.5" />
            {/* Punho trançado */}
            <Rect x="-3" y="-24" width="6" height="22" rx="2" fill="#1D1A18" stroke={INK} strokeWidth="1.8" />
            <Line x1="-3" y1="-20" x2="3" y2="-15" stroke="#5A534E" strokeWidth="1.3" />
            <Line x1="3" y1="-20" x2="-3" y2="-15" stroke="#5A534E" strokeWidth="1.3" />
            <Line x1="-3" y1="-13" x2="3" y2="-8" stroke="#5A534E" strokeWidth="1.3" />
            <Line x1="3" y1="-13" x2="-3" y2="-8" stroke="#5A534E" strokeWidth="1.3" />
          </G>
          {/* Katana Direita */}
          <G transform="translate(93, 74) rotate(32)">
            <Rect x="-3.4" y="0" width="6.8" height="36" rx="2" fill="#24201D" stroke={INK} strokeWidth="1.8" />
            <Rect x="-3.4" y="6" width="6.8" height="4" fill="#C9302C" />
            <Rect x="-7" y="-2.5" width="14" height="4" rx="1.6" fill="#D4A646" stroke={INK} strokeWidth="1.5" />
            <Rect x="-3" y="-24" width="6" height="22" rx="2" fill="#1D1A18" stroke={INK} strokeWidth="1.8" />
            <Line x1="-3" y1="-20" x2="3" y2="-15" stroke="#5A534E" strokeWidth="1.3" />
            <Line x1="3" y1="-20" x2="-3" y2="-15" stroke="#5A534E" strokeWidth="1.3" />
            <Line x1="-3" y1="-13" x2="3" y2="-8" stroke="#5A534E" strokeWidth="1.3" />
            <Line x1="3" y1="-13" x2="-3" y2="-8" stroke="#5A534E" strokeWidth="1.3" />
          </G>
        </G>
      );

    case 'wanda':
      // Capa bordô / vinho da Feiticeira Escarlate
      return (
        <G>
          <Path
            d="M17 122 L22 83 C26 77, 36 76, 46 78 L74 78 C84 76, 94 77, 98 83 L103 122 Z"
            fill="#58121D"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <Path d="M24 122 L28 87 Q32 102 29 122 Z" fill="#7D1D2C" opacity="0.55" />
          <Path d="M95 122 L91 87 Q88 102 90 122 Z" fill="#3B0B13" opacity="0.6" />
        </G>
      );

    case 'fantastic-four':
    case 'spiderman':
    default:
      return null;
  }
}

/**
 * Torso, armadura, ombros, braço erguido e arma/acessório característico de cada conjunto.
 */
export function renderConjuntoTorsoAndArms(
  conjuntoId: MarvelConjuntoId,
  skinIdx: number,
) {
  const skin = AVATAR_SKIN_TONES[skinIdx] ?? AVATAR_SKIN_TONES[1];

  switch (conjuntoId) {
    case 'doom':
      return (
        <G>
          {/* Peitoral de titânio/aço */}
          <Path
            d="M22 122 L27 94 C31 84, 44 80, 60 80 C76 80, 89 84, 93 94 L98 122 Z"
            fill="#8D9AA6"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Luz metálica central do peitoral */}
          <Path
            d="M42 84 L78 84 L74 114 L46 114 Z"
            fill="#B4C0CB"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path d="M46 86 L55 86 L53 111 L47 111 Z" fill="#D2DCE4" opacity="0.55" />
          {/* Túnica verde central inferior */}
          <Path
            d="M46 111 L74 111 L78 122 L42 122 Z"
            fill="#1F5C3A"
            stroke={INK}
            strokeWidth="2"
          />
          {/* Cinto de Latvéria + fivela dourada */}
          <Rect x="39" y="109" width="42" height="7" rx="1.5" fill="#5A3921" stroke={INK} strokeWidth="2" />
          <Rect x="54" y="108" width="12" height="9" rx="1.8" fill="#E8B844" stroke={INK} strokeWidth="1.9" />
          <Rect x="57" y="110.5" width="6" height="4" rx="0.8" fill="#9E741B" />
          {/* Ombreiras blindadas e lapelas do manto verde */}
          <Path
            d="M24 122 L27 93 C30 85, 38 81, 46 80 L47 122 Z"
            fill="#1F5C3A"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <Path
            d="M96 122 L93 93 C90 85, 82 81, 74 80 L73 122 Z"
            fill="#1F5C3A"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Dobra clara das lapelas */}
          <Path d="M44 82 L38 122" stroke="#2D7E51" strokeWidth="3.2" opacity="0.7" />
          <Path d="M76 82 L82 122" stroke="#2D7E51" strokeWidth="3.2" opacity="0.7" />
          {/* Corrente dourada unindo os dois fechos circulares */}
          <Path
            d="M44 88 Q60 100 76 88"
            fill="none"
            stroke={INK}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <Path
            d="M44 88 Q60 100 76 88"
            fill="none"
            stroke="#F0C048"
            strokeWidth="2.8"
            strokeDasharray="3.5 2"
            strokeLinecap="round"
          />
          {/* Dois medalhões/fechos dourados ornamentados */}
          <Circle cx="44" cy="88" r="5.6" fill="#F0C048" stroke={INK} strokeWidth="2" />
          <Circle cx="44" cy="88" r="2.6" fill="#B8861B" stroke={INK} strokeWidth="1" />
          <Circle cx="76" cy="88" r="5.6" fill="#F0C048" stroke={INK} strokeWidth="2" />
          <Circle cx="76" cy="88" r="2.6" fill="#B8861B" stroke={INK} strokeWidth="1" />
          {/* Manopla direita blindada erguida canalizando magia */}
          <Path
            d="M88 106 L99 80"
            stroke="#8D9AA6"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <Path
            d="M88 106 L99 80"
            stroke={INK}
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
          <G transform="translate(99, 66) rotate(8)">
            <Rect x="-6.5" y="4" width="13" height="12" rx="3" fill="#B4C0CB" stroke={INK} strokeWidth="2" />
            <Line x1="-4" y1="9" x2="4" y2="9" stroke={INK} strokeWidth="1.2" />
            <Line x1="-4" y1="5" x2="-5" y2="-2" stroke="#9AA6B2" strokeWidth="3.6" strokeLinecap="round" />
            <Line x1="0" y1="4" x2="0" y2="-4" stroke="#B4C0CB" strokeWidth="3.6" strokeLinecap="round" />
            <Line x1="4" y1="5" x2="5" y2="-2" stroke="#9AA6B2" strokeWidth="3.6" strokeLinecap="round" />
            <Line x1="-4" y1="5" x2="-5" y2="-2" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
            <Line x1="0" y1="4" x2="0" y2="-4" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
            <Line x1="4" y1="5" x2="5" y2="-2" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          </G>
        </G>
      );

    case 'thor-stormbreaker':
      return (
        <G>
          {/* Braços musculosos expostos usando a pele do usuário */}
          <Path
            d="M21 122 L28 96 C30 89, 34 86, 39 85 L36 122 Z"
            fill={skin.color}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <Path
            d="M99 122 L92 96 C90 89, 86 86, 81 85 L84 122 Z"
            fill={skin.color}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Armadura asgardiana azul-marinho / preta */}
          <Path
            d="M34 122 L38 86 C43 82, 51 81, 60 81 C69 81, 77 82, 82 86 L86 122 Z"
            fill="#212630"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Costuras geométricas metálicas */}
          <Path
            d="M45 84 L50 122 M75 84 L70 122 M43 96 L77 96 M44 107 L76 107"
            stroke="#48556B"
            strokeWidth="1.8"
            fill="none"
          />
          {/* Tiras vermelhas da capa nos ombros */}
          <Path d="M37 83 L47 83 L46 92 L38 92 Z" fill="#C9342E" stroke={INK} strokeWidth="1.7" />
          <Path d="M73 83 L83 83 L82 92 L74 92 Z" fill="#C9342E" stroke={INK} strokeWidth="1.7" />
          {/* 6 Discos prateados metálicos clássicos (3 por lado) */}
          {[
            { cx: 45, cy: 91, r: 4.5 },
            { cx: 75, cy: 91, r: 4.5 },
            { cx: 47, cy: 102, r: 4.0 },
            { cx: 73, cy: 102, r: 4.0 },
            { cx: 49, cy: 113, r: 3.5 },
            { cx: 71, cy: 113, r: 3.5 },
          ].map((d, i) => (
            <G key={`disc-${i}`}>
              <Circle cx={d.cx} cy={d.cy} r={d.r} fill="#CFD7E0" stroke={INK} strokeWidth="1.7" />
              <Circle cx={d.cx} cy={d.cy} r={d.r * 0.5} fill="#8A96A5" stroke={INK} strokeWidth="0.9" />
            </G>
          ))}
          {/* Faixa vermelha central inferior */}
          <Rect x="54" y="114" width="12" height="8" rx="1.5" fill="#C9342E" stroke={INK} strokeWidth="1.4" />
          {/* Braço direito erguido segurando a Stormbreaker */}
          <Path d="M89 107 L99 80" stroke={skin.color} strokeWidth="10" strokeLinecap="round" />
          <Path d="M89 107 L99 80" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          {/* Bracelete asgardiano no pulso */}
          <Rect x="93" y="80" width="11" height="6" rx="2" fill="#323A48" stroke={INK} strokeWidth="1.7" transform="rotate(-18 98 83)" />
          {/* STORMBREAKER (cabo de madeira do Groot + lâmina Uru prateada + martelo atrás) */}
          <G>
            {/* Cabo curvo orgânico do Groot */}
            <Path
              d="M92 115 C96 98, 97 80, 99 50"
              stroke={INK}
              strokeWidth="8.2"
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d="M92 115 C96 98, 97 80, 99 50"
              stroke="#784F2D"
              strokeWidth="5"
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d="M94 98 C97 92, 95 82, 98 74"
              stroke="#4D3018"
              strokeWidth="1.4"
              fill="none"
              strokeLinecap="round"
            />
            {/* Cabeça de martelo Uru (lado direito) */}
            <Path
              d="M99 44 L110 42 L112 56 L99 57 Z"
              fill="#9AA7B5"
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <Line x1="103" y1="44" x2="104" y2="56" stroke="#D8E2EC" strokeWidth="1.6" />
            {/* Envoltório metálico no centro */}
            <Rect x="94" y="45" width="8" height="11" rx="2" fill="#7D8A98" stroke={INK} strokeWidth="1.9" />
            {/* Lâmina curva de machado Uru (lado esquerdo) */}
            <Path
              d="M95 45 C89 41, 86 36, 84 36 C80 46, 80 56, 84 65 C87 64, 91 59, 95 56 Z"
              fill="#C7D3DF"
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Fio reluzente da lâmina */}
            <Path
              d="M84 38 C81 47, 81 55, 84 63"
              stroke="#F4FAFF"
              strokeWidth="2.1"
              fill="none"
              strokeLinecap="round"
            />
          </G>
          {/* Mão do usuário fechada no cabo */}
          <Rect x="94" y="70" width="11" height="10" rx="4" fill={skin.color} stroke={INK} strokeWidth="2" />
          <Line x1="95" y1="74" x2="104" y2="74" stroke={INK} strokeWidth="1.2" />
          <Line x1="95" y1="77" x2="104" y2="77" stroke={INK} strokeWidth="1.2" />
        </G>
      );

    case 'cap-mjolnir':
      return (
        <G>
          {/* Traje Endgame azul-marinho base */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#1F3B63"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Textura sutil de escamas no peitoral */}
          <G stroke="#355B90" strokeWidth="1.3" fill="none" opacity="0.85">
            <Path d="M36 90 Q40 94 44 90 Q48 94 52 90 M68 90 Q72 94 76 90 Q80 94 84 90" />
            <Path d="M34 96 Q38 100 42 96 Q46 100 50 96 M70 96 Q74 100 78 96 Q82 100 86 96" />
            <Path d="M36 102 Q40 106 44 102 M76 102 Q80 106 84 102" />
          </G>
          {/* Listras verticais vermelhas e brancas no abdômen */}
          <Rect x="42" y="106" width="7.2" height="16" fill="#C9342E" stroke={INK} strokeWidth="1.3" />
          <Rect x="49.2" y="106" width="7.2" height="16" fill="#F4F1E8" stroke={INK} strokeWidth="1.3" />
          <Rect x="56.4" y="106" width="7.2" height="16" fill="#C9342E" stroke={INK} strokeWidth="1.3" />
          <Rect x="63.6" y="106" width="7.2" height="16" fill="#F4F1E8" stroke={INK} strokeWidth="1.3" />
          <Rect x="70.8" y="106" width="7.2" height="16" fill="#C9342E" stroke={INK} strokeWidth="1.3" />
          {/* Detalhe vermelho nos ombros */}
          <Path d="M27 98 L35 94 L33 108 L25 110 Z" fill="#C9342E" stroke={INK} strokeWidth="1.5" opacity="0.9" />
          <Path d="M93 98 L85 94 L87 108 L95 110 Z" fill="#C9342E" stroke={INK} strokeWidth="1.5" opacity="0.9" />
          {/* Estrela prateada central no peito */}
          <Polygon
            points="60,87 62.6,93.2 69.2,93.6 64.1,97.8 65.8,104.2 60,100.6 54.2,104.2 55.9,97.8 50.8,93.6 57.4,93.2"
            fill="#E8EDF2"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Alças táticas de couro marrom nos ombros + fivelas prateadas */}
          <Path d="M44 82 L47 107" stroke="#7A4B2A" strokeWidth="5.2" strokeLinecap="round" />
          <Path d="M44 82 L47 107" stroke={INK} strokeWidth="1.4" fill="none" />
          <Rect x="42.5" y="90" width="6.5" height="5" rx="1" fill="#C5CFD8" stroke={INK} strokeWidth="1.2" />
          <Path d="M76 82 L73 107" stroke="#7A4B2A" strokeWidth="5.2" strokeLinecap="round" />
          <Path d="M76 82 L73 107" stroke={INK} strokeWidth="1.4" fill="none" />
          <Rect x="71" y="90" width="6.5" height="5" rx="1" fill="#C5CFD8" stroke={INK} strokeWidth="1.2" />
          {/* Braço direito azul erguido + luva tática marrom segurando o Mjolnir */}
          <Path d="M90 108 L99 80" stroke="#1F3B63" strokeWidth="11" strokeLinecap="round" />
          <Path d="M90 108 L99 80" stroke={INK} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          {/* MJOLNIR */}
          <G>
            {/* Alça de couro pendente */}
            <Path d="M98 81 C106 86, 106 95, 97 92" stroke="#6E4225" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            {/* Cabo enrolado em couro */}
            <Rect x="95.5" y="54" width="5.5" height="27" rx="2" fill="#7A4B2A" stroke={INK} strokeWidth="2" />
            <Line x1="95.5" y1="60" x2="101" y2="60" stroke="#B6C0CA" strokeWidth="1.6" />
            <Line x1="95.5" y1="66" x2="101" y2="66" stroke="#B6C0CA" strokeWidth="1.6" />
            {/* Cabeça retangular chanfrada de pedra Uru */}
            <Path
              d="M86 41 L89 38 L107 38 L110 41 L110 53 L107 56 L89 56 L86 53 Z"
              fill="#B9C4CF"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <Rect x="89.5" y="41.5" width="17" height="11" rx="1" fill="none" stroke="#6F7C89" strokeWidth="1.3" />
            <Line x1="89" y1="40.5" x2="107" y2="40.5" stroke="#EDF3F8" strokeWidth="1.8" />
            {/* Pomo metálico */}
            <Circle cx="98.2" cy="82" r="3" fill="#B9C4CF" stroke={INK} strokeWidth="1.5" />
          </G>
          {/* Luva tática marrom segurando o cabo */}
          <Rect x="93.5" y="69" width="11" height="10" rx="3.5" fill="#7A4B2A" stroke={INK} strokeWidth="2" />
          <Line x1="94.5" y1="73" x2="103.5" y2="73" stroke={INK} strokeWidth="1.1" />
          <Line x1="94.5" y1="76" x2="103.5" y2="76" stroke={INK} strokeWidth="1.1" />
        </G>
      );

    case 'cap-sam-wings':
      return (
        <G>
          {/* Traje Wakandiano base azul-royal */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#21559C"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Faixas vermelhas e brancas anguladas na cintura/abdômen */}
          <Path d="M40 122 L43 107 L51 110 L49 122 Z" fill="#C9342E" stroke={INK} strokeWidth="1.4" />
          <Path d="M49 122 L51 110 L60 113 L60 122 Z" fill="#F5F4EE" stroke={INK} strokeWidth="1.4" />
          <Path d="M60 122 L60 113 L69 110 L71 122 Z" fill="#C9342E" stroke={INK} strokeWidth="1.4" />
          <Path d="M71 122 L69 110 L77 107 L80 122 Z" fill="#F5F4EE" stroke={INK} strokeWidth="1.4" />
          {/* Gola e ombreiras brancas anguladas em chevron de asa */}
          <Path
            d="M26 105 L28 94 C31 85, 42 82, 60 82 C78 82, 89 85, 92 94 L94 105 L82 99 L69 92 L60 99 L51 92 L38 99 Z"
            fill="#F5F4EE"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Painel central azul-royal em V no peito */}
          <Path
            d="M46 84 L60 109 L74 84 L68 83 L60 88 L52 83 Z"
            fill="#21559C"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Estrela branca em anel prateado no peito */}
          <Circle cx="60" cy="94" r="6.8" fill="#21559C" stroke="#E0E5EB" strokeWidth="1.8" />
          <Polygon
            points="60,88.2 61.8,92.3 66.2,92.6 62.8,95.4 63.9,99.7 60,97.3 56.1,99.7 57.2,95.4 53.8,92.6 58.2,92.3"
            fill="#FFFDF7"
          />
          {/* Detalhe vermelho angular nos ombros */}
          <Path d="M29 94 L42 89 L40 94 L27 100 Z" fill="#C9342E" stroke={INK} strokeWidth="1.3" />
          <Path d="M91 94 L78 89 L80 94 L93 100 Z" fill="#C9342E" stroke={INK} strokeWidth="1.3" />
          {/* Alças metálicas do módulo das asas */}
          <Path d="M41 85 L44 104" stroke="#9AA5B4" strokeWidth="3.2" strokeLinecap="round" />
          <Path d="M79 85 L76 104" stroke="#9AA5B4" strokeWidth="3.2" strokeLinecap="round" />
        </G>
      );

    case 'sentry':
      return (
        <G>
          {/* Traje dourado-amarelo vibrante do Sentinela */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#F2BE35"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Sombra muscular/estilizada no tronco */}
          <Path
            d="M36 96 C46 102, 54 102, 60 98 C66 102, 74 102, 84 96"
            stroke="#C99518"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d="M34 105 L44 122 M86 105 L76 122"
            stroke="#1E4D8C"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          {/* Gola azul-royal */}
          <Path
            d="M46 82 Q60 90 74 82"
            stroke="#1E4D8C"
            strokeWidth="4.8"
            fill="none"
            strokeLinecap="round"
          />
          {/* Faixa/cinto azul-royal na cintura */}
          <Rect x="36" y="109" width="48" height="8" rx="2" fill="#1E4D8C" stroke={INK} strokeWidth="2.2" />
          {/* Dois fechos dourados circulares prendendo a capa preta nos ombros */}
          <Circle cx="42" cy="86" r="5" fill="#F2BE35" stroke={INK} strokeWidth="2" />
          <Circle cx="42" cy="86" r="2.1" fill="#C99518" />
          <Circle cx="78" cy="86" r="5" fill="#F2BE35" stroke={INK} strokeWidth="2" />
          <Circle cx="78" cy="86" r="2.1" fill="#C99518" />
          {/* Grande fivela circular dourada e preta com o monograma "S" */}
          <Circle cx="60" cy="112" r="8.6" fill="#F2BE35" stroke={INK} strokeWidth="2.2" />
          <Circle cx="60" cy="112" r="6.6" fill="#1B202B" stroke="#F2BE35" strokeWidth="1.2" />
          <SvgText
            x="60"
            y="116.5"
            textAnchor="middle"
            fill="#F2BE35"
            fontSize="11.5"
            fontWeight="900"
          >
            S
          </SvgText>
        </G>
      );

    case 'fantastic-four':
      return (
        <G>
          {/* Uniforme azul-cerúleo retrô-futurista */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#2774C2"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Painéis brancos laterais e nos ombros (estilo First Steps / Byrne) */}
          <Path d="M23 122 L28 96 C31 89, 36 85, 42 84 L38 122 Z" fill="#F7F6F0" stroke={INK} strokeWidth="2.1" />
          <Path d="M97 122 L92 96 C89 89, 84 85, 78 84 L82 122 Z" fill="#F7F6F0" stroke={INK} strokeWidth="2.1" />
          <Path d="M36 96 L48 82 L52 82 L38 100 Z" fill="#1B5594" opacity="0.45" />
          <Path d="M84 96 L72 82 L68 82 L82 100 Z" fill="#1B5594" opacity="0.45" />
          {/* Gola alta branca canelada */}
          <Rect x="48" y="77" width="24" height="10" rx="4" fill="#F7F6F0" stroke={INK} strokeWidth="2.3" />
          <Line x1="54" y1="78" x2="54" y2="86" stroke="#D2CFC4" strokeWidth="1.4" />
          <Line x1="60" y1="78" x2="60" y2="86" stroke="#D2CFC4" strokeWidth="1.4" />
          <Line x1="66" y1="78" x2="66" y2="86" stroke="#D2CFC4" strokeWidth="1.4" />
          {/* Cinto branco na barra inferior */}
          <Rect x="34" y="115" width="52" height="7" fill="#F7F6F0" stroke={INK} strokeWidth="2" />
          {/* Emblema circular branco com "4" azul geométrico */}
          <Circle cx="60" cy="100" r="10.2" fill="#F7F6F0" stroke={INK} strokeWidth="2.2" />
          <Circle cx="60" cy="100" r="8.2" fill="none" stroke="#1B5594" strokeWidth="1.3" />
          <SvgText
            x="60"
            y="105.5"
            textAnchor="middle"
            fill="#1B5594"
            fontSize="14.5"
            fontWeight="900"
          >
            4
          </SvgText>
        </G>
      );

    case 'deadpool':
      return (
        <G>
          {/* Traje tático vermelho-carmesim base */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#C9302C"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Painéis laterais e ombreiras preto-fosco segmentados */}
          <Path d="M23 122 L28 96 C32 86, 40 83, 46 83 L42 122 Z" fill="#282423" stroke={INK} strokeWidth="2" />
          <Path d="M97 122 L92 96 C88 86, 80 83, 74 83 L78 122 Z" fill="#282423" stroke={INK} strokeWidth="2" />
          {/* Costura em V escura no peitoral */}
          <Path d="M46 84 L55 103 L65 103 L74 84" fill="none" stroke="#282423" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Linha de detalhe nos ombros */}
          <Path d="M30 98 L40 94 M90 98 L80 94" stroke="#C9302C" strokeWidth="3" strokeLinecap="round" />
          {/* Correia diagonal das katanas */}
          <Line x1="34" y1="84" x2="80" y2="115" stroke="#5A3921" strokeWidth="4.6" />
          <Line x1="34" y1="84" x2="80" y2="115" stroke={INK} strokeWidth="1.2" />
          <Rect x="50" y="92" width="6" height="5" rx="1" fill="#C5CFD8" stroke={INK} strokeWidth="1.2" transform="rotate(33 53 94)" />
          {/* Cinto tático de couro marrom com bolsinhos */}
          <Rect x="34" y="111" width="52" height="8" rx="1.5" fill="#6B4226" stroke={INK} strokeWidth="2" />
          <Rect x="37" y="109.5" width="7" height="10" rx="1.5" fill="#7D4E2E" stroke={INK} strokeWidth="1.5" />
          <Rect x="45.5" y="109.5" width="5.5" height="9.5" rx="1.2" fill="#7D4E2E" stroke={INK} strokeWidth="1.4" />
          <Rect x="69" y="109.5" width="5.5" height="9.5" rx="1.2" fill="#7D4E2E" stroke={INK} strokeWidth="1.4" />
          <Rect x="76" y="109.5" width="7" height="10" rx="1.5" fill="#7D4E2E" stroke={INK} strokeWidth="1.5" />
          {/* Fivela circular do Deadpool */}
          <Circle cx="60" cy="115" r="5.6" fill="#C9302C" stroke={INK} strokeWidth="1.9" />
          <Path d="M56.5 112.2 A4.5 4.5 0 0 0 56.5 117.8 L59 115 Z" fill="#1F1C1B" />
          <Path d="M63.5 112.2 A4.5 4.5 0 0 1 63.5 117.8 L61 115 Z" fill="#1F1C1B" />
          <Circle cx="57.7" cy="115" r="0.8" fill="#FFFDF7" />
          <Circle cx="62.3" cy="115" r="0.8" fill="#FFFDF7" />
        </G>
      );

    case 'wanda':
      return (
        <G>
          {/* Ombros/mangas bordô */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#661420"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Corpete esculpido escarlate estilo WandaVision */}
          <Path
            d="M42 84 L78 84 L74 122 L46 122 Z"
            fill="#C82938"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Decote em V vinho escuro */}
          <Polygon
            points="49,82 60,96 71,82"
            fill="#470D16"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Frisos verticais e angulares em V do corpete */}
          <Path
            d="M45 94 L60 112 L75 94 M48 106 L60 120 L72 106"
            stroke="#8F1824"
            strokeWidth="2.1"
            fill="none"
            strokeLinejoin="round"
          />
          <Line x1="60" y1="96" x2="60" y2="122" stroke="#E04B5B" strokeWidth="1.4" opacity="0.6" />
          {/* Detalhe de costura metálica bordô nos ombros */}
          <Path d="M32 95 L44 90 M88 95 L76 90" stroke="#A61E2C" strokeWidth="2.6" strokeLinecap="round" />
          {/* Braço direito erguido conjurando Magia do Caos */}
          <Path d="M89 107 L99 80" stroke="#661420" strokeWidth="10.5" strokeLinecap="round" />
          <Path d="M89 107 L99 80" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          {/* Mão nua na pele do usuário com aura rubi nas pontas dos dedos */}
          <G transform="translate(99, 67) rotate(6)">
            <Rect x="-5.5" y="4" width="11" height="11" rx="4.5" fill={skin.color} stroke={INK} strokeWidth="1.9" />
            <Line x1="-4" y1="5" x2="-6" y2="-3" stroke={skin.color} strokeWidth="3.2" strokeLinecap="round" />
            <Line x1="0" y1="4" x2="0" y2="-5" stroke={skin.color} strokeWidth="3.2" strokeLinecap="round" />
            <Line x1="4" y1="5" x2="6" y2="-2" stroke={skin.color} strokeWidth="3.2" strokeLinecap="round" />
            <Line x1="-4" y1="5" x2="-6" y2="-3" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="0" y1="4" x2="0" y2="-5" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="4" y1="5" x2="6" y2="-2" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            <Circle cx="0" cy="-2" r="4" fill="#FF3B5C" opacity="0.55" />
          </G>
        </G>
      );

    case 'spiderman':
      return (
        <G>
          {/* Laterais azul-royal do traje clássico */}
          <Path
            d="M22 122 L28 96 C32 86, 44 82, 60 82 C76 82, 88 86, 92 96 L98 122 Z"
            fill="#2155A2"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Painel vermelho superior, ombros e peito */}
          <Path
            d="M26 105 L28 95 C32 85, 44 82, 60 82 C76 82, 88 85, 92 95 L94 105 L78 103 L74 122 L46 122 L42 103 Z"
            fill="#D93832"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Grade de teias preta riscada à mão */}
          <G stroke={INK} strokeWidth="1.15" fill="none" opacity="0.8">
            {/* Verticais radiais */}
            <Line x1="60" y1="82" x2="60" y2="122" />
            <Line x1="51" y1="83" x2="49" y2="122" />
            <Line x1="69" y1="83" x2="71" y2="122" />
            <Line x1="41" y1="86" x2="34" y2="104" />
            <Line x1="79" y1="86" x2="86" y2="104" />
            {/* Arcos horizontais */}
            <Path d="M35 90 Q60 95 85 90" />
            <Path d="M29 98 Q60 103 91 98" />
            <Path d="M44 109 Q60 113 76 109" />
            <Path d="M46 117 Q60 120 74 117" />
          </G>
          {/* Emblema compacto de Aranha preta no peito */}
          <G fill={INK} stroke={INK} strokeWidth="1.3" strokeLinecap="round">
            <Ellipse cx="60" cy="99" rx="2.6" ry="3.8" />
            <Circle cx="60" cy="94" r="1.8" />
            {/* 4 pernas esquerda */}
            <Path d="M58 96 L53 93 L51 96" fill="none" />
            <Path d="M57.6 98 L52 97 L50 100" fill="none" />
            <Path d="M57.6 100 L52 102 L51 106" fill="none" />
            <Path d="M58.4 102 L54 106 L53 109" fill="none" />
            {/* 4 pernas direita */}
            <Path d="M62 96 L67 93 L69 96" fill="none" />
            <Path d="M62.4 98 L68 97 L70 100" fill="none" />
            <Path d="M62.4 100 L68 102 L69 106" fill="none" />
            <Path d="M61.6 102 L66 106 L67 109" fill="none" />
          </G>
          {/* Braço direito vermelho erguido + disparador de teia prateado */}
          <Path d="M89 106 L99 80" stroke="#D93832" strokeWidth="10.5" strokeLinecap="round" />
          <Path d="M89 106 L99 80" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <Rect x="93" y="79" width="11" height="4.8" rx="1.5" fill="#DCE4EC" stroke={INK} strokeWidth="1.5" transform="rotate(-18 98 81)" />
          {/* Fio de teia branco disparado */}
          <Path
            d="M100 66 L119 14"
            stroke={INK}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <Path
            d="M100 66 L119 14"
            stroke="#FFFDF7"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Mão enluvada vermelha na pose "thwip" */}
          <G transform="translate(100, 68) rotate(14)">
            <Rect x="-5.5" y="2" width="11" height="10" rx="4" fill="#D93832" stroke={INK} strokeWidth="1.9" />
            {/* Indicador e mindinho levantados */}
            <Line x1="-4" y1="3" x2="-6" y2="-5" stroke="#D93832" strokeWidth="3.2" strokeLinecap="round" />
            <Line x1="4" y1="3" x2="6" y2="-5" stroke="#D93832" strokeWidth="3.2" strokeLinecap="round" />
            <Line x1="-4" y1="3" x2="-6" y2="-5" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
            <Line x1="4" y1="3" x2="6" y2="-5" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
            {/* Polegar apontando pro lado */}
            <Line x1="-5" y1="5" x2="-10" y2="3" stroke="#D93832" strokeWidth="2.8" strokeLinecap="round" />
            <Line x1="-5" y1="5" x2="-10" y2="3" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
          </G>
        </G>
      );
  }
}

/**
 * Camada de cabeça do conjunto:
 * - 'doom' (fullOverride = true): substitui completamente rosto, pele e cabelo pelo capuz + máscara metálica de titânio
 * - 'wanda': tiara angular M-shaped vermelha sobre o cabelo do usuário
 * - 'cap-sam-wings': viseira/óculos táticos vermelhos com haste branca mantendo topo do cabelo, pele e sorriso visíveis
 * - 'deadpool': mini máscara dobrada estilo bandana na testa mantendo os olhos, rosto e cabelo do usuário
 */
export function renderConjuntoHeadLayer(conjuntoId: MarvelConjuntoId) {
  switch (conjuntoId) {
    case 'doom':
      return (
        <G>
          {/* Capuz amplo verde-floresta envolvendo toda a cabeça */}
          <Path
            d="M27 83 C24 44, 30 16, 60 14 C90 16, 96 44, 93 83 C85 88, 74 90, 60 90 C46 90, 35 88, 27 83 Z"
            fill="#1F5C3A"
            stroke={INK}
            strokeWidth="2.7"
            strokeLinejoin="round"
          />
          {/* Vinco/iluminação superior do capuz */}
          <Path
            d="M36 27 Q60 18 84 27"
            stroke="#2E8152"
            strokeWidth="3.6"
            fill="none"
            strokeLinecap="round"
          />
          {/* Interior sombrio do capuz ao redor da máscara */}
          <Path
            d="M34 78 C32 45, 38 25, 60 24 C82 25, 88 45, 86 78 C77 83, 69 85, 60 85 C51 85, 43 83, 34 78 Z"
            fill="#0E2818"
            stroke={INK}
            strokeWidth="2"
          />
          {/* Máscara metálica completa de titânio/aço martelado */}
          <Path
            d="M39 43 C39 30, 81 30, 81 43 L80 62 C79 75, 70 81, 60 81 C50 81, 41 75, 40 62 Z"
            fill="#B8C2CC"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Brilho metálico diagonal na testa e maçãs */}
          <Path
            d="M44 37 L57 35 L55 77 L46 72 Z"
            fill="#DCE4EC"
            opacity="0.58"
          />
          <Path
            d="M68 36 L78 41 L77 67 L69 75 Z"
            fill="#7C8896"
            opacity="0.55"
          />
          {/* Sobrancelhas blindadas severas e crista central do nariz */}
          <Path d="M41 44 L56 48 L60 44 L64 48 L79 44" stroke={INK} strokeWidth="2.1" fill="none" strokeLinejoin="round" />
          <Path d="M60 44 L60 61" stroke={INK} strokeWidth="2" />
          <Polygon points="56,61 60,49 64,61" fill="#9FAAB6" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Fendas estreitas dos olhos + brilho esmeralda/dourado */}
          <Polygon points="44,49 56,51.5 55,54.5 44,53" fill="#171A1D" stroke={INK} strokeWidth="1" />
          <Polygon points="76,49 64,51.5 65,54.5 76,53" fill="#171A1D" stroke={INK} strokeWidth="1" />
          <Ellipse cx="50.5" cy="52" rx="2.4" ry="1.1" fill="#8CFFB8" />
          <Ellipse cx="69.5" cy="52" rx="2.4" ry="1.1" fill="#8CFFB8" />
          {/* Grade metálica da boca (mouthplate) */}
          <Rect x="48" y="64" width="24" height="11" rx="2.5" fill="#9AA6B2" stroke={INK} strokeWidth="1.9" />
          <Line x1="50" y1="67.5" x2="70" y2="67.5" stroke="#1E2429" strokeWidth="1.7" />
          <Line x1="50" y1="71.5" x2="70" y2="71.5" stroke="#1E2429" strokeWidth="1.7" />
          <Line x1="54" y1="64.5" x2="54" y2="74.5" stroke="#1E2429" strokeWidth="1.3" />
          <Line x1="60" y1="64.5" x2="60" y2="74.5" stroke="#1E2429" strokeWidth="1.3" />
          <Line x1="66" y1="64.5" x2="66" y2="74.5" stroke="#1E2429" strokeWidth="1.3" />
          {/* Rebites metálicos nas têmporas e queixo */}
          <Circle cx="43" cy="39" r="1.4" fill="#5A6673" stroke={INK} strokeWidth="0.7" />
          <Circle cx="77" cy="39" r="1.4" fill="#5A6673" stroke={INK} strokeWidth="0.7" />
          <Circle cx="44" cy="64" r="1.4" fill="#5A6673" stroke={INK} strokeWidth="0.7" />
          <Circle cx="76" cy="64" r="1.4" fill="#5A6673" stroke={INK} strokeWidth="0.7" />
        </G>
      );

    case 'wanda':
      // Tiara icônica em formato "M" metálico escarlate da Feiticeira Escarlate
      return (
        <G>
          <Path
            d="M41 44 L38 30 L48 37 L53 26 L60 36 L67 26 L72 37 L82 30 L79 44 L73 39 L68 42 L60 44 L52 42 L47 39 Z"
            fill="#D42C3C"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <Path
            d="M46 39 L53 29 L58 37 M62 37 L67 29 L74 39"
            stroke="#FF7585"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M52 42 L60 44 L68 42"
            stroke="#7D131E"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
        </G>
      );

    case 'cap-sam-wings':
      // Meia-armação branca nas têmporas + óculos de voo vermelhos translúcidos (mantém cabelo e sorriso!)
      return (
        <G>
          {/* Haste lateral branca envolvendo o rosto acima das orelhas */}
          <Path d="M32 52 L39 46 L42 54 L35 58 Z" fill="#F5F4EE" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          <Path d="M88 52 L81 46 L78 54 L85 58 Z" fill="#F5F4EE" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          {/* Lentes angulares translúcidas rubi-vermelhas */}
          <Path
            d="M39 46 L57 48 L56 56 L41 56 Z"
            fill="rgba(220, 46, 46, 0.72)"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path
            d="M81 46 L63 48 L64 56 L79 56 Z"
            fill="rgba(220, 46, 46, 0.72)"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Ponte branca/prateada central */}
          <Path d="M56 49 L64 49" stroke="#F5F4EE" strokeWidth="3.2" strokeLinecap="round" />
          <Path d="M56 49 L64 49" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
          {/* Brilhos nas lentes */}
          <Line x1="43" y1="49" x2="47" y2="53.5" stroke="rgba(255,253,247,0.75)" strokeWidth="1.8" strokeLinecap="round" />
          <Line x1="67" y1="49" x2="71" y2="53.5" stroke="rgba(255,253,247,0.75)" strokeWidth="1.8" strokeLinecap="round" />
        </G>
      );

    case 'deadpool':
      // Mini máscara de Deadpool puxada pra testa como faixa (preserva rosto, olhos e cabelo!)
      return (
        <G>
          <Path
            d="M35 39 C39 27, 81 27, 85 39 L84 44 C70 39, 50 39, 36 44 Z"
            fill="#C9302C"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Patches pretos expressivos da máscara na testa */}
          <Path
            d="M42 38 C43 32, 51 31, 55 36 C51 40, 44 40, 42 38 Z"
            fill="#1D1A18"
          />
          <Path
            d="M78 38 C77 32, 69 31, 65 36 C69 40, 76 40, 78 38 Z"
            fill="#1D1A18"
          />
          {/* Olhinhos brancos travessos da máscara */}
          <Ellipse cx="49" cy="36" rx="2.6" ry="1.4" fill="#FFFDF7" transform="rotate(-12 49 36)" />
          <Ellipse cx="71" cy="36" rx="2.6" ry="1.4" fill="#FFFDF7" transform="rotate(12 71 36)" />
        </G>
      );

    case 'thor-stormbreaker':
    case 'cap-mjolnir':
    case 'sentry':
    case 'fantastic-four':
    case 'spiderman':
    default:
      return null;
  }
}

/**
 * Efeitos animados ao vivo para os conjuntos Marvel (raios na Stormbreaker e Mjolnir,
 * Magia do Caos da Wanda, energia arcana verde do Dr. Destino, aura solar do Sentinela,
 * brilho cósmico do Quarteto 4, vibração das asas do Sam, Sentido Aranha e brilho das katanas).
 */
export function ConjuntoAnimatedEffects({
  conjuntoId,
  viewBox,
}: {
  conjuntoId: MarvelConjuntoId;
  viewBox: string;
}) {
  const pulseA = useRef(new Animated.Value(0)).current;
  const pulseB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    pulseA.setValue(0);
    pulseB.setValue(0);

    const isElectric =
      conjuntoId === 'thor-stormbreaker' || conjuntoId === 'cap-mjolnir';
    const isSpider = conjuntoId === 'spiderman';

    const loopA = isElectric
      ? Animated.loop(
          Animated.sequence([
            Animated.timing(pulseA, { toValue: 1, duration: 110, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseA, { toValue: 0.2, duration: 90, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseA, { toValue: 1, duration: 85, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseA, { toValue: 0.08, duration: 240, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseA, { toValue: 0.85, duration: 120, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseA, { toValue: 0, duration: 480, useNativeDriver: USE_NATIVE_DRIVER }),
          ]),
        )
      : Animated.loop(
          Animated.sequence([
            Animated.timing(pulseA, {
              toValue: 1,
              duration: isSpider ? 420 : 1200,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(pulseA, {
              toValue: 0,
              duration: isSpider ? 420 : 1200,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]),
        );

    const loopB = isElectric
      ? Animated.loop(
          Animated.sequence([
            Animated.delay(220),
            Animated.timing(pulseB, { toValue: 1, duration: 95, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseB, { toValue: 0.1, duration: 160, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseB, { toValue: 0.95, duration: 90, useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(pulseB, { toValue: 0, duration: 540, useNativeDriver: USE_NATIVE_DRIVER }),
          ]),
        )
      : Animated.loop(
          Animated.sequence([
            Animated.timing(pulseB, {
              toValue: 1,
              duration: isSpider ? 520 : 1650,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(pulseB, {
              toValue: 0,
              duration: isSpider ? 520 : 1650,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]),
        );

    loopA.start();
    loopB.start();

    return () => {
      loopA.stop();
      loopB.stop();
    };
  }, [conjuntoId, pulseA, pulseB]);

  const opacityA = pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] });
  const opacityB = pulseB.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.95] });
  const floatA = pulseA.interpolate({ inputRange: [0, 1], outputRange: [1.5, -2.5] });
  const floatB = pulseB.interpolate({ inputRange: [0, 1], outputRange: [-1.5, 2] });
  const scaleA = pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.07] });
  const scaleB = pulseB.interpolate({ inputRange: [0, 1], outputRange: [1.04, 0.96] });

  if (conjuntoId === 'thor-stormbreaker') {
    return (
      <>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opacityA }]}>
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Raios principais na Stormbreaker */}
            <Path
              d="M95 26 L89 40 L96 42 L84 62 L94 60 L90 77"
              stroke="#63E5FF"
              strokeWidth="4.4"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Path
              d="M95 26 L89 40 L96 42 L84 62 L94 60 L90 77"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Brilho nos olhos de Deus do Trovão */}
            <Circle cx="50" cy="52" r="3.4" fill="#A6F0FF" opacity="0.6" />
            <Circle cx="70" cy="52" r="3.4" fill="#A6F0FF" opacity="0.6" />
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opacityB }]}>
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Path
              d="M111 32 L104 45 L113 48 L101 66"
              stroke="#63E5FF"
              strokeWidth="3.8"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Path
              d="M111 32 L104 45 L113 48 L101 66"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Faísca elétrica ligando os discos do peito */}
            <Path
              d="M46 91 L56 97 L63 94 L75 102"
              stroke="#63E5FF"
              strokeWidth="3"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Path
              d="M46 91 L56 97 L63 94 L75 102"
              stroke="#FFFFFF"
              strokeWidth="1.3"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'cap-mjolnir') {
    return (
      <>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opacityA }]}>
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Path
              d="M92 22 L87 36 L95 39 L84 56 L92 58 L89 70"
              stroke="#63E5FF"
              strokeWidth="4.2"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Path
              d="M92 22 L87 36 L95 39 L84 56 L92 58 L89 70"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opacityB }]}>
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Path
              d="M113 28 L104 42 L114 45 L103 61"
              stroke="#63E5FF"
              strokeWidth="3.6"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Path
              d="M113 28 L104 42 L114 45 L103 61"
              stroke="#FFFFFF"
              strokeWidth="1.4"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Circle cx="98" cy="47" r="9" fill="#8AEBFF" opacity="0.28" />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'wanda') {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, transform: [{ translateY: floatA }, { scale: scaleA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Orbe brilhante de Magia do Caos na mão erguida */}
            <Circle cx="99" cy="62" r="11" fill="#FF2A54" opacity="0.4" />
            <Circle cx="99" cy="62" r="6.2" fill="#FF3B5C" opacity="0.82" />
            <Circle cx="99" cy="62" r="3" fill="#FFD1DB" />
            {/* Volutas/ondas escarlates ao redor da mão */}
            <Path
              d="M87 60 Q93 48 106 52 Q115 58 109 70"
              stroke="#FF3B5C"
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
            />
            {/* Brilho sutil na tiara da Feiticeira Escarlate */}
            <Circle cx="53" cy="26" r="3.4" fill="#FF4D6D" opacity="0.65" />
            <Circle cx="67" cy="26" r="3.4" fill="#FF4D6D" opacity="0.65" />
          </Svg>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityB, transform: [{ translateY: floatB }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Circle cx="89" cy="48" r="2.4" fill="#FF4D6D" />
            <Circle cx="110" cy="54" r="2" fill="#FFB3C1" />
            <Circle cx="24" cy="74" r="2.5" fill="#FF3B5C" opacity="0.8" />
            <Path
              d="M19 88 Q26 78 32 82"
              stroke="#FF4D6D"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
              opacity="0.75"
            />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'doom') {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, transform: [{ translateY: floatA }, { scale: scaleA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Chama arcana verde-esmeralda na manopla */}
            <Circle cx="99" cy="60" r="10.5" fill="#2EE87A" opacity="0.36" />
            <Path
              d="M99 47 C94 53, 92 61, 99 66 C106 61, 104 53, 99 47 Z"
              fill="#2EE87A"
              opacity="0.82"
            />
            <Path
              d="M99 52 C96 56, 95 60, 99 64 C103 60, 102 56, 99 52 Z"
              fill="#C2FFD9"
            />
            {/* Brilho verde intenso nas fendas da máscara */}
            <Ellipse cx="50.5" cy="52" rx="3.8" ry="1.8" fill="#59FFA0" opacity="0.6" />
            <Ellipse cx="69.5" cy="52" rx="3.8" ry="1.8" fill="#59FFA0" opacity="0.6" />
          </Svg>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityB, transform: [{ translateY: floatB }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Circle cx="90" cy="48" r="2.2" fill="#59FFA0" />
            <Circle cx="109" cy="50" r="1.9" fill="#C2FFD9" />
            <Circle cx="23" cy="68" r="2.1" fill="#2EE87A" opacity="0.8" />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'sentry') {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, transform: [{ scale: scaleA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Halo solar dourado pulsante ("mil sóis explodindo") */}
            <Circle cx="60" cy="56" r="46" fill="none" stroke="#FFE066" strokeWidth="3.5" opacity="0.5" />
            <Circle cx="60" cy="56" r="38" fill="#FFE066" opacity="0.14" />
            <Line x1="16" y1="22" x2="25" y2="30" stroke="#FFE066" strokeWidth="2.8" strokeLinecap="round" />
            <Line x1="104" y1="22" x2="95" y2="30" stroke="#FFE066" strokeWidth="2.8" strokeLinecap="round" />
            <Line x1="60" y1="4" x2="60" y2="14" stroke="#FFF9C4" strokeWidth="3" strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityB, transform: [{ translateY: floatA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Circle cx="22" cy="56" r="2.6" fill="#FFF9C4" />
            <Circle cx="98" cy="52" r="2.8" fill="#FFE066" />
            <Circle cx="36" cy="20" r="2.2" fill="#FFE066" />
            <Circle cx="86" cy="20" r="2.1" fill="#FFF9C4" />
            <Circle cx="60" cy="112" r="10.5" fill="none" stroke="#FFE066" strokeWidth="1.8" opacity="0.65" />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'fantastic-four') {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, transform: [{ scale: scaleA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Brilho cósmico ao redor do emblema "4" */}
            <Circle cx="60" cy="100" r="13.5" fill="none" stroke="#7CE0FF" strokeWidth="2" opacity="0.7" />
            <Path d="M44 89 L45.5 92.5 L49 94 L45.5 95.5 L44 99 L42.5 95.5 L39 94 L42.5 92.5 Z" fill="#FFFFFF" />
            <Path d="M77 95 L78.3 98 L81.3 99.3 L78.3 100.6 L77 103.6 L75.7 100.6 L72.7 99.3 L75.7 98 Z" fill="#7CE0FF" />
          </Svg>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityB, transform: [{ translateY: floatB }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Path d="M26 30 L27.2 33 L30.2 34.2 L27.2 35.4 L26 38.4 L24.8 35.4 L21.8 34.2 L24.8 33 Z" fill="#7CE0FF" />
            <Circle cx="94" cy="36" r="2.2" fill="#FFFFFF" />
            <Circle cx="49" cy="112" r="1.8" fill="#7CE0FF" />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'cap-sam-wings') {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, transform: [{ translateY: floatA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Pulso energético sutil nas asas de Vibranium */}
            <Line x1="5" y1="48" x2="26" y2="55" stroke="#9EE6FF" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
            <Line x1="115" y1="48" x2="94" y2="55" stroke="#9EE6FF" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
            <Line x1="8" y1="77" x2="26" y2="80" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" opacity="0.8" />
            <Line x1="112" y1="77" x2="94" y2="80" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" opacity="0.8" />
          </Svg>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityB, transform: [{ scale: scaleB }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Circle cx="10" cy="49" r="3.4" fill="#9EE6FF" opacity="0.7" />
            <Circle cx="110" cy="49" r="3.4" fill="#9EE6FF" opacity="0.7" />
          </Svg>
        </Animated.View>
      </>
    );
  }

  if (conjuntoId === 'spiderman') {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: opacityA, transform: [{ scale: scaleA }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox={viewBox}>
            {/* Ondas ziguezague do Sentido Aranha nos dois lados da cabeça */}
            <Path
              d="M28 24 L22 29 L27 33 L20 39"
              stroke="#FFE047"
              strokeWidth="3.2"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M92 24 L98 29 L93 33 L100 39"
              stroke="#FFE047"
              strokeWidth="3.2"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opacityB }]}>
          <Svg width="100%" height="100%" viewBox={viewBox}>
            <Path
              d="M100 66 L119 14"
              stroke="#FFFDF7"
              strokeWidth="3.6"
              strokeLinecap="round"
              opacity="0.72"
            />
            <Circle cx="104" cy="54" r="2.6" fill="#FFFFFF" opacity="0.9" />
          </Svg>
        </Animated.View>
      </>
    );
  }

  // deadpool: brilho metálico travesso nas katanas + estrelinhas estilo HQ
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { opacity: opacityA, transform: [{ scale: scaleA }] },
        ]}
      >
        <Svg width="100%" height="100%" viewBox={viewBox}>
          <Path d="M16 49 L17.6 53 L21.6 54.6 L17.6 56.2 L16 60.2 L14.4 56.2 L10.4 54.6 L14.4 53 Z" fill="#FFF39A" stroke={INK} strokeWidth="0.9" />
          <Path d="M104 49 L105.6 53 L109.6 54.6 L105.6 56.2 L104 60.2 L102.4 56.2 L98.4 54.6 L102.4 53 Z" fill="#FFF39A" stroke={INK} strokeWidth="0.9" />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { opacity: opacityB, transform: [{ translateY: floatB }] },
        ]}
      >
        <Svg width="100%" height="100%" viewBox={viewBox}>
          <Circle cx="24" cy="40" r="2" fill="#EE6C52" />
          <Circle cx="97" cy="40" r="2" fill="#EE6C52" />
        </Svg>
      </Animated.View>
    </>
  );
}
