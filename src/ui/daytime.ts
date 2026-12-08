/** Siang 06.00–17.59 menurut jam perangkat; selain itu malam. */
export const isDay = (d: Date = new Date()): boolean => d.getHours() >= 6 && d.getHours() < 18;
