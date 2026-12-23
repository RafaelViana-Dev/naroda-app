import QRCode from 'qrcode';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface RoomQrCodeProps {
  value: string;
  size?: number;
}

export function RoomQrCode({ value, size = 148 }: RoomQrCodeProps) {
  const { pathData, moduleCount } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    let path = '';
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.modules.get(row, col)) {
          path += `M${col},${row}h1v1h-1z`;
        }
      }
    }
    return { pathData: path, moduleCount: count };
  }, [value]);

  return (
    <View style={styles.wrapper}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${moduleCount} ${moduleCount}`}
      >
        <Rect x="0" y="0" width={moduleCount} height={moduleCount} fill="#FFFFFF" />
        <Path d={pathData} fill={COLORS.bgPrimary} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    padding: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.paperBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
