/** Pixelify Sans draws the fi / fl ligatures as odd glyphs (« Enfin », « Trafic »): a zero-width non-joiner keeps the letters apart. */
export const lig = (t: string): string => t.replace(/f(?=[ilf])/g, 'f\u200C');
