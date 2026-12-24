import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvatarCreatorStudio } from '../../src/components/AvatarCreatorStudio';
import { useProfileStore } from '../../src/stores/useProfileStore';
import { useRoomStore } from '../../src/stores/useRoomStore';
import { COLORS } from '../../src/theme/tokens';

export default function AvatarScreen() {
  const { nickname, avatar, updateProfile } = useProfileStore();
  const room = useRoomStore((s) => s.room);
  const updateRoomProfile = useRoomStore((s) => s.updateRoomProfile);

  const handleSave = async (nextNick: string, nextAvatar: string) => {
    await updateProfile(nextNick, nextAvatar);
    if (room) {
      void updateRoomProfile(nextNick, nextAvatar);
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.paperSheet}>
        <AvatarCreatorStudio
          initialNickname={nickname}
          initialAvatar={avatar}
          onSave={(n, a) => {
            void handleSave(n, a);
          }}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    minHeight: 0,
    backgroundColor: COLORS.frameBackdrop,
  },
  paperSheet: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    backgroundColor: COLORS.bgPrimary,
  },
});
