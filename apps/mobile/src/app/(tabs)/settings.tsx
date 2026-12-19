import { Text, View } from 'react-native';

import { screenStyles } from '../../components/common';

export default function Settings() {
  return (
    <View style={screenStyles.screen}>
      <Text style={screenStyles.text}>Réglages</Text>
    </View>
  );
}
