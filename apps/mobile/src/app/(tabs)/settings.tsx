import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, fontSize } from '../../theme';

export default function Settings() {
  return (
    <View style={styles.screen}>
      <Text style={styles.text}>Réglages</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  text: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.body,
    color: colors.textSecondary,
  },
});
