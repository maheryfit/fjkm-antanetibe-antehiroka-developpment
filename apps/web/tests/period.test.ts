import { describe, expect, it } from 'vitest';
import { currentYear, untilNow } from '../src/lib/period';

const AT = new Date('2026-06-15T10:00:00Z');

describe('période du site : la fin est l’année en cours', () => {
  it('remplace l’année de fin et garde le séparateur saisi', () => {
    expect(untilNow('1873–2023', AT)).toBe('1873–2026');
    expect(untilNow('1873-2023', AT)).toBe('1873-2026');
    expect(untilNow('1873 – 2023', AT)).toBe('1873 – 2026');
  });
  it('laisse tel quel un texte qui n’est pas une période', () => {
    expect(untilNow('Jobily faha 150 taona', AT)).toBe('Jobily faha 150 taona');
    expect(untilNow('1873', AT)).toBe('1873');
    expect(untilNow('1873–2023 · Antehiroka', AT)).toBe('1873–2023 · Antehiroka');
  });
  it('suit l’horloge, pas la valeur enregistrée', () => {
    expect(untilNow('1873–2023', new Date('2031-03-01T00:00:00Z'))).toBe('1873–2031');
  });
  it('compte l’année dans le fuseau d’Antananarivo (UTC+3), pas en UTC', () => {
    const newYearEveEvening = new Date('2026-12-31T22:30:00Z');
    expect(newYearEveEvening.getUTCFullYear()).toBe(2026);
    expect(currentYear(newYearEveEvening)).toBe(2027);
    expect(untilNow('1873–2023', newYearEveEvening)).toBe('1873–2027');
  });
});
