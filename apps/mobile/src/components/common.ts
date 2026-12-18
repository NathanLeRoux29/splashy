// Repris de Murphy (ae6a511:apps/mobile/src/components/common.ts), adapté à Splashy.
/** Spread on what is for the eye only (an icon, a mark, a chevron): screen readers skip it. */
export const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
