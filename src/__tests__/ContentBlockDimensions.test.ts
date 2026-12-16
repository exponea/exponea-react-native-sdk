import { PixelRatio } from 'react-native';
import { nextContentBlockDimensions } from '../ContentBlockDimensions';

// Android densities from ldpi to xxxhdpi, including the fractional ones of common
// phones (420, 440 and 560 dpi) and tvdpi; 2 and 3 are also the iOS screen scales.
const densities = [0.75, 1, 1.33125, 1.5, 2, 2.625, 2.75, 3, 3.5, 4];

// The Android view managers convert whole pixels to dp with 32-bit floats.
function pxToDp(px: number, density: number): number {
  return Math.fround(px / Math.fround(density));
}

function dimensions(height: number, width = 0) {
  return { width, height };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe.each(densities)('at pixel ratio %p', (density: number) => {
  beforeEach(() => {
    jest.spyOn(PixelRatio, 'get').mockReturnValue(density);
  });

  test('keeps the current object when the same pixel height is reported again', () => {
    const kept: number[] = [];
    for (let px = 1; px <= 3000; px++) {
      const current = dimensions(pxToDp(px, density));
      const reported = dimensions(pxToDp(px, density));
      if (nextContentBlockDimensions(current, reported) === current) {
        kept.push(px);
      }
    }

    expect(kept).toHaveLength(3000);
  });

  test('ignores the rounding noise of the pixel to dp conversion', () => {
    const current = dimensions(pxToDp(473, density));
    const reported = dimensions(473 / density);

    expect(nextContentBlockDimensions(current, reported)).toBe(current);
  });

  // One pixel is less than one dp on every display denser than mdpi, so a threshold
  // in dp would leave the view a few pixels shorter or taller than its content.
  test('applies every change of one physical pixel', () => {
    const missed: number[] = [];
    for (let px = 1; px <= 3000; px++) {
      const current = dimensions(pxToDp(px, density));
      const taller = dimensions(pxToDp(px + 1, density));
      const shorter = dimensions(pxToDp(px - 1, density));
      if (
        nextContentBlockDimensions(current, taller) !== taller ||
        nextContentBlockDimensions(current, shorter) !== shorter
      ) {
        missed.push(px);
      }
    }

    expect(missed).toEqual([]);
  });

  test('applies the first height and the collapse back to zero', () => {
    const empty = dimensions(0);
    const shown = dimensions(pxToDp(473, density), pxToDp(1080, density));

    expect(nextContentBlockDimensions(empty, shown)).toBe(shown);
    expect(nextContentBlockDimensions(shown, empty)).toBe(empty);
  });
});

describe('with an unusable pixel ratio', () => {
  // A ratio the comparison cannot use must not freeze the view at its first height.
  test.each([0, -1, NaN, undefined])(
    '%p still applies a real height change',
    (ratio: number | undefined) => {
      jest.spyOn(PixelRatio, 'get').mockReturnValue(ratio as number);
      const current = dimensions(0);
      const reported = dimensions(180);

      expect(nextContentBlockDimensions(current, reported)).toBe(reported);
    }
  );
});
