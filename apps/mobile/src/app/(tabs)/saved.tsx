import { Text, View } from 'react-native';

import { screenStyles } from '../../components/common';

export default function Saved() {
  return (
    <View style={screenStyles.screen}>
      <Text style={screenStyles.text}>Rien d'enregistré pour l'instant</Text>
    </View>
  );
}
