// Repris de Murphy (ae6a511:apps/mobile/test/noIconSigns.test.tsx), adapté à Splashy.
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '../src/app/(tabs)/_layout';
import Feed from '../src/app/(tabs)/index';
import Saved from '../src/app/(tabs)/saved';
import SettingsScreen from '../src/app/(tabs)/settings';

/**
 * The signs that used to be drawn as text instead of icons: plus, menu, back, send, stop, settings,
 * cross (✕ and ×), tick, ban, chevrons (‹ › ⌄), external link, scroll arrow, bullet.
 */
const SIGNS = /[＋☰←→↑↓■⚙✕×✓⊘›‹⌄✦↗•]/;
/** The app puts no emoji, in its texts as in its icons. */
const EMOJI = /\p{Extended_Pictographic}/u;

/** The texts of the subtree of `node`, nested texts included. */
function renderedTexts(node: ReturnType<typeof screen.toJSON> | null): string[] {
  if (node === null) return [];
  const texts: string[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') {
      if (node.type === 'Text') texts.push(child);
    } else if (typeof child === 'object') texts.push(...renderedTexts(child));
  }
  return texts;
}

/** Fails with the offending texts, empty when the interface shows no sign and no emoji. */
function expectNoIconSign(): void {
  const offenders = renderedTexts(screen.toJSON()).filter(
    (text) => SIGNS.test(text) || EMOJI.test(text),
  );
  expect(offenders).toEqual([]);
}

describe('no sign or emoji drawn as an icon', () => {
  it('shows none on any of the three tabs', async () => {
    await renderRouter(
      {
        '(tabs)/_layout': TabsLayout,
        '(tabs)/index': Feed,
        '(tabs)/saved': Saved,
        '(tabs)/settings': SettingsScreen,
      },
      { initialUrl: '/' },
    );
    expectNoIconSign();
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrés, tab, 2 of 3' }));
    expectNoIconSign();
    await fireEvent.press(screen.getByRole('button', { name: 'Réglages, tab, 3 of 3' }));
    expectNoIconSign();
  });
});
