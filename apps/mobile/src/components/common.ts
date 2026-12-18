// Repris de Murphy (ae6a511:apps/mobile/src/components/common.ts), adapté à Splashy.
import { StyleSheet } from 'react-native';

import { colors, fontFamily, fontSize } from '../theme';

/** Spread on what is for the eye only (an icon, a mark, a chevron): screen readers skip it. */
export const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** The placeholder screens of the tabs: black, one grey line in the middle. */
export const screenStyles = StyleSheet.create({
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
