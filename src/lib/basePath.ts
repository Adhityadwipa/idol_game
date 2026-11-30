// Awalan path saat situs dilayani dari subfolder (mis. GitHub Pages: /idol_game).
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const asset = (p: string) => `${BASE_PATH}${p}`;
