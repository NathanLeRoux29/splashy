import { render, screen } from '@testing-library/react-native';

import { Icon } from '../src/components/Icon';
import { Bookmark } from '../src/components/icons';
import { colors, ICON_STROKE } from '../src/theme';

describe('Icon', () => {
  it('draws the icon with the call’s size and colour and the theme’s stroke', async () => {
    await render(<Icon icon={Bookmark} size={22} color={colors.accent} testID="icon" />);

    const svg = screen.getByTestId('icon', { includeHiddenElements: true });
    expect(svg.props).toMatchObject({
      width: 22,
      height: 22,
      stroke: colors.accent,
      strokeWidth: ICON_STROKE,
    });
    expect(JSON.stringify(screen.toJSON())).not.toContain('vectorEffect');
  });

  it('is hidden from screen readers', async () => {
    await render(<Icon icon={Bookmark} size={22} color={colors.accent} testID="icon" />);

    expect(screen.getByTestId('icon', { includeHiddenElements: true }).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });

  it('takes a custom stroke, and a stroke that does not scale', async () => {
    await render(
      <Icon icon={Bookmark} size={22} color={colors.accent} strokeWidth={1} nonScalingStroke />,
    );

    const svg = screen.toJSON();
    expect(svg).toMatchObject({ props: { strokeWidth: 1 } });
    // The drawn shapes ask for the stroke to stay at its px width, whatever the size.
    expect(JSON.stringify(svg)).toContain('"vectorEffect":1');
  });

  it('has no testID unless the call gives one', async () => {
    await render(<Icon icon={Bookmark} size={22} color={colors.accent} />);

    const svg = screen.toJSON();
    expect(svg).not.toBeNull();
    expect(JSON.stringify(svg)).not.toContain('testID');
  });
});
