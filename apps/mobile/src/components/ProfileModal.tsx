import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../theme/tokens';
import { AvatarCreatorStudio } from './AvatarCreatorStudio';

interface ProfileModalProps {
  visible: boolean;
  initialNickname: string;
  initialAvatar: string;
  title?: string;
  onSave: (nickname: string, avatar: string) => void;
  onClose?: () => void;
}

export function ProfileModal({
  visible,
  initialNickname,
  initialAvatar,
  onSave,
  onClose,
}: ProfileModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.sheet}>
          <AvatarCreatorStudio
            initialNickname={initialNickname}
            initialAvatar={initialAvatar}
            onSave={onSave}
            onBack={onClose}
            compactModal
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    minHeight: 0,
    backgroundColor: COLORS.frameBackdrop,
  },
  sheet: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    backgroundColor: COLORS.bgPrimary,
  },
});
