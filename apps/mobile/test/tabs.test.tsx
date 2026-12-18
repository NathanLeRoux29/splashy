import { renderRouter, screen } from 'expo-router/testing-library';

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
    // React Navigation draws each tab as a button labelled « <title>, tab, <n> of 3 ».
    expect(screen.getByRole('button', { name: 'Fil, tab, 1 of 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enregistrés, tab, 2 of 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Réglages, tab, 3 of 3' })).toBeTruthy();
    expect(screen.getByText('Bientôt tes premiers posts')).toBeTruthy();
  });
});
