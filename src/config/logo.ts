/**
 * Single source of truth for the QRwith mark: scan frame + chat bubble (no scan line) on a WHITE tile.
 * Geometry was measured from the supplied artwork (227 x 192 px, background #101B19, green #35C982) and is expressed in
 * that artwork's own coordinate space, so it can be drawn by the React logo, the favicon SVG and the sticker canvas alike.
 */
export const LOGO = {
  green: "#35C982",
  dark: "#101B19",
  /** Glyph extent in artwork coordinates: x 26..201, y 25..155 (centre of the frame + bubble, without the old scan line). */
  glyphCenter: [113.5, 89.8] as const,
  /** Four corner brackets: sharp outer corners (miter join), round arm ends, stroked 10 wide. */
  brackets: [
    "M31 60.9V30.2H61.7",
    "M196 60.9V30.2H165.3",
    "M31 118.6V149.4H61.7",
    "M196 118.6V149.4H165.3",
  ],
  bracketWidth: 10.4,
  /** Chat bubble with tail, filled. */
  bubble: "M73.5 46.25H153.5a10.5 10.5 0 0 1 10.5 10.5V105.6a10.5 10.5 0 0 1-10.5 10.5H111.8L89.5 134V116.1H73.5a10.5 10.5 0 0 1-10.5-10.5V56.75a10.5 10.5 0 0 1 10.5-10.5Z",
  /** The two text lines inside the bubble, stroked 7 wide, round caps, in the dark colour. */
  lines: ["M88.4 76H138.6", "M88.4 93.1H122.5"],
  lineWidth: 7,
  /** Palette of the mark: white tile, deep-green frame, brand-green bubble, white text lines. Used everywhere (site, icons, cards). */
  light: { tile: "#FFFFFF", frame: "#123C32", bubble: "#168B62", lines: "#FFFFFF", edge: "#123C32" },
  /** Scale of the glyph inside the square app-icon tile (leaves breathing room). */
  tileScale: 0.9,
} as const;

/** SVG markup of the glyph (no wrapper), usable by React or string templates. */
export const logoGlyphPaths = (L = LOGO) => ({
  brackets: L.brackets,
  bubble: L.bubble,
  lines: L.lines,
});
