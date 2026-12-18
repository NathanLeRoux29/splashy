import { Text, View } from 'react-native';

import { screenStyles } from '../../components/common';

export default function Feed() {
  return (
    <View style={screenStyles.screen}>
      <Text style={screenStyles.text}>Bientôt tes premiers posts</Text>
    </View>
  );
}
