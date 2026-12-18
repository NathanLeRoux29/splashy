// Repris de Murphy (ae6a511:apps/mobile/src/theme.ts), adapté à Splashy.
import type { Theme } from 'expo-router';
import { Platform } from 'react-native';

/**
 * Jetons du thème sombre de Splashy. C'est le seul fichier où une couleur, un rayon ou une police
 * est écrit en dur : les écrans et les composants passent par ces jetons.
 */

export const colors = Object.freeze({
  background: '#000000',
  /** Cartes, barre des onglets. */
  surface: '#0A0A0A',
  border: '#1A1A1A',
  borderStrong: '#262626',
  text: '#EDEDED',
  textStrong: '#FFFFFF',
  textSecondary: '#A1A1A1',
  /** Violet : la seule couleur vive de l'interface. */
  accent: '#A78BFA',
  /** Fond violet sombre. */
  accentDim: '#2A2140',
  danger: '#F87171',
  /** Texte de succès, posé sur `successBackground`. */
  success: '#86EFAC',
  successBackground: '#052E16',
  /** Bouton principal blanc, texte noir. */
  primaryButton: '#FFFFFF',
  onPrimaryButton: '#000000',
  /** Voile qui assombrit ce qui passe dessous : noir à 70 %. */
  backdrop: '#000000B3',
} as const);

/** The colour of each family (spec, « Catégories »): the strip above a title, the halo of a card. */
export const familyColors = Object.freeze({
  news: '#FCD34D',
  culture: '#A78BFA',
  cinema: '#86EFAC',
  sport: '#7DD3FC',
});

/** @public Token not used yet: the screens of the next tasks take it. */
export const radii = Object.freeze({
  /** Boutons et champs. */
  control: 8,
  card: 12,
  /** Panneau du bas. */
  sheet: 14,
} as const);

/** Échelle d'espacement de 4 en 4 : `spacing[n]` vaut `n × 4` px. @public Not used yet. */
export const spacing = Object.freeze({
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const);

/** Noms des polices chargées par le layout racine, une par graisse. */
export const fontFamily = Object.freeze({
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semiBold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
  /** Police à chasse fixe du système, pour le code : rien à charger. */
  mono: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
} as const);

export const fontSize = Object.freeze({
  caption: 13,
  body: 16,
  /** Le titre des barres du haut (20 px, gras). */
  heading: 20,
  title: 22,
} as const);

/** Taille minimale d'une zone tactile, en px. @public Not used yet. */
export const MIN_TOUCH = 44;

/**
 * Épaisseur du trait des icônes Lucide : celle des maquettes, en unités de la grille de 24 de
 * Lucide. La couleur est celle du composant qui pose l'icône, jamais écrite ici.
 */
export const ICON_STROKE = 2;

/** Tailles des icônes Lucide, en px. */
export const iconSize = Object.freeze({
  /** Icônes de la barre des onglets. */
  tab: 22,
} as const);

/**
 * Thème de React Navigation, fait des jetons. Sans lui, le conteneur des piles d'écrans reste gris clair.
 * La graisse est portée par le nom de la police : `fontWeight: 'normal'` évite qu'Android la grossisse encore.
 */
export const navigationTheme: Theme = Object.freeze({
  dark: true,
  colors: Object.freeze({
    primary: colors.accent,
    background: colors.background,
    card: colors.background,
    text: colors.textStrong,
    border: colors.border,
    notification: colors.danger,
  }),
  fonts: Object.freeze({
    regular: Object.freeze({ fontFamily: fontFamily.regular, fontWeight: 'normal' }),
    medium: Object.freeze({ fontFamily: fontFamily.medium, fontWeight: 'normal' }),
    bold: Object.freeze({ fontFamily: fontFamily.semiBold, fontWeight: 'normal' }),
    heavy: Object.freeze({ fontFamily: fontFamily.bold, fontWeight: 'normal' }),
  }),
} as const);
