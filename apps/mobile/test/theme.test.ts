import { colors, familyColors } from '../src/theme';

describe('theme', () => {
  it("keeps Murphy's black and violet", () => {
    expect(colors.background).toBe('#000000');
    expect(colors.surface).toBe('#0A0A0A');
    expect(colors.accent).toBe('#A78BFA');
  });

  it('gives each family the colour of the validated mockups', () => {
    expect(familyColors).toEqual({
      news: '#FCD34D',
      culture: '#A78BFA',
      cinema: '#86EFAC',
      sport: '#7DD3FC',
    });
  });
});
