/**
 * ONE place for the card's measurements (millimetres, y measured from the top of the TRIM edge). The raster card
 * (sticker.ts: PNG for screen / office printer) and the vector card (sticker-vector.ts: PDF for the print shop) both read it,
 * so they always agree.
 *
 * Card: 60 x 98 mm = dark green top part (74.5 mm, QR) + light green tear-off strip (23.5 mm, activation code).
 * The dashed tear line sits between them; both parts are 5 mm taller than before so the perforation has plenty of room.
 */
export const STICKER_MM = { w: 60, top: 74.5, strip: 23.5 } as const;
export const STICKER_H_MM = STICKER_MM.top + STICKER_MM.strip; // 98

export const LAYOUT = {
  corner: 4,
  logo: { size: 7.4, gap: 2.2, y: 3.2, nameSize: 4.8, nameDy: 0.1 },
  caption: { y: 14.3, size: 3 },
  qr: { card: 46, y: 16.6, radius: 3, pad: 2.6, quiet: 1 },
  serial: { y: 65.4, size: 2.6 },
  tear: { inset: 3, width: 0.35, dash: [1.4, 1] as const },
  /** Strip texts, measured from the tear line downwards. */
  strip: { label: { dy: 6.6, size: 2.2 }, code: { dy: 13, size: 4.6, maxW: 54 }, note: { dy: 19.4, size: 2.5, maxW: 54 } },
} as const;

export const COLORS = {
  dark: "#123C32", light: "#DDF3E9", mint: "#B8DDAE", white: "#FFFFFF", brand: "#168B62", ink: "#202722",
  codeMasked: "#6F8A82", // the masked placeholder (the raster card draws the dark green at 45 % opacity)
} as const;

/** Print-shop bleed around the trim edge in the vector PDF. */
export const BLEED_MM = 3;
