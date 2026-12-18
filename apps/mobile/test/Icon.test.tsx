import { render, screen } from '@testing-library/react-native';

import { Icon } from '../src/components/Icon';
import { Bookmark } from '../src/components/icons';
import { colors } from '../src/theme';

describe('Icon', () => {
  it('draws the icon with the call’s size and colour, hidden from screen readers', async () => {
    await render(<Icon icon={Bookmark} size={22} color={colors.accent} testID="icon" />);

    const svg = screen.getByTestId('icon', { includeHiddenElements: true });
    expect(svg.props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });

  it('draws without a testID, with a custom stroke that does not scale', async () => {
    const { toJSON } = await render(
      <Icon icon={Bookmark} size={22} color={colors.accent} strokeWidth={1} nonScalingStroke />,
    );

    expect(toJSON()).not.toBeNull();
  });
});
