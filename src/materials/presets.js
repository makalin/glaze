/**
 * Glass looks. Lengths are CSS pixels; tint channels are 0–1; amounts are 0–1.
 *
 * tintAmount  how much the tint covers what is seen through (clear) or how solid the colour is (tinted)
 * frost       blur of what is seen through (0 = sharp, 1 = about 12px)
 * refract     how far the rim bends what is behind it
 * dispersion  colour split along the bend
 * specular    strength of the rim light, inner shading and top reflection
 * bevel       depth of the rim (null = from the size, as a button's)
 * shadow      drop shadow strength
 */
export const materials = {
  clear: {
    tint: [1, 1, 1],
    tintAmount: 0.32,
    frost: 0,
    refract: 15,
    magnify: 0.06,
    dispersion: 0.35,
    saturation: 1.15,
    specular: 1,
    bevel: null,
    shadow: 0.12,
  },
  frosted: {
    tint: [1, 1, 1],
    tintAmount: 0.58,
    frost: 0.32,
    refract: 12,
    magnify: 0,
    dispersion: 0,
    saturation: 1.5,
    specular: 0.8,
    bevel: null,
    shadow: 0.1,
  },
  tinted: {
    tint: [0.15, 0.39, 0.92],
    tintAmount: 0.9,
    frost: 0,
    refract: 13,
    magnify: 0,
    dispersion: 0.25,
    saturation: 1.1,
    specular: 1,
    bevel: null,
    shadow: 0.14,
  },
};
