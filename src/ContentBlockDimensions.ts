import { PixelRatio } from 'react-native';

export type ContentBlockDimensions = { width: number; height: number };

// Half a physical pixel: below it two heights cannot differ by a whole pixel.
const HEIGHT_TOLERANCE_IN_PIXELS = 0.5;

/**
 * State updater for the `onDimensChanged` event of the content block views.
 *
 * Returns `current` itself when the reported height is the same, so React skips
 * the re-render and the layout commit. Only the height is compared, because only
 * the height is applied to the style.
 *
 * Heights arrive in layout units (dp on Android, pt on iOS). Android measures
 * whole pixels, and one pixel is 1 / pixel ratio of a dp, so the heights are
 * compared in physical pixels. A fixed tolerance in layout units would drop
 * changes of up to 3 pixels on dense displays and leave the view shorter or
 * taller than its content.
 */
export function nextContentBlockDimensions(
  current: ContentBlockDimensions,
  reported: ContentBlockDimensions
): ContentBlockDimensions {
  // Never below 1: a missing or zero ratio must not make every height look unchanged
  const pixelRatio = Math.max(PixelRatio.get(), 1);
  const differenceInPixels =
    Math.abs(current.height - reported.height) * pixelRatio;
  return differenceInPixels < HEIGHT_TOLERANCE_IN_PIXELS ? current : reported;
}
