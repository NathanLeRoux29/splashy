import { renderRouter, screen, within } from 'expo-router/testing-library';

import TabsLayout from '../src/app/(tabs)/_layout';
import Feed from '../src/app/(tabs)/index';
import Saved from '../src/app/(tabs)/saved';
import SettingsScreen from '../src/app/(tabs)/settings';

describe('tabs', () => {
  it('shows the three tabs, the feed first', async () => {
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/index': Feed,
        '(tabs)/saved': Saved,
        '(tabs)/settings': SettingsScreen,
      },
      { initialUrl: '/' },
    );
    // Found by testID, not by React Navigation's English accessibility labels.
    expect(within(screen.getByTestId('tab-feed')).getByText('Fil')).toBeTruthy();
    expect(within(screen.getByTestId('tab-saved')).getByText('Enregistrés')).toBeTruthy();
    expect(within(screen.getByTestId('tab-settings')).getByText('Réglages')).toBeTruthy();
    expect(screen.getByText('Bientôt tes premiers posts')).toBeTruthy();
  });
});
