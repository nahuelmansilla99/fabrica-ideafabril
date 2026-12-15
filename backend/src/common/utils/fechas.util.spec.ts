import {
  contarDiasHabilesInclusive,
  diferenciaDiasISO,
  fechaHoyArgentinaISO,
} from './fechas.util';

describe('fechas.util', () => {
  it('calcula correctamente la diferencia de días entre fechas ISO', () => {
    expect(diferenciaDiasISO('2026-12-10', '2026-12-10')).toBe(0);
    expect(diferenciaDiasISO('2026-12-10', '2026-12-12')).toBe(2);
    expect(diferenciaDiasISO('2026-12-12', '2026-12-10')).toBe(-2);
  });

  it('convierte correctamente un instante UTC a fecha de Argentina (UTC-3)', () => {
    const fecha = fechaHoyArgentinaISO(new Date('2026-12-14T01:30:00Z'));
    expect(fecha).toBe('2026-12-13');
  });

  it('cuenta días hábiles excluyendo sábados y domingos', () => {
    // 2026-12-11 (vie) a 2026-12-15 (mar) -> vie, lun, mar = 3 días hábiles
    expect(contarDiasHabilesInclusive('2026-12-11', '2026-12-15')).toBe(3);
    // Si ya venció, devuelve mínimo 1
    expect(contarDiasHabilesInclusive('2026-12-15', '2026-12-10')).toBe(1);
  });
});
