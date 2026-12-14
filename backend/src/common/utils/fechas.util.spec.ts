import { diferenciaDiasISO, fechaHoyArgentinaISO } from './fechas.util';

describe('fechas.util', () => {
  it('calcula correctamente la diferencia de días entre fechas ISO', () => {
    expect(diferenciaDiasISO('2026-12-10', '2026-12-10')).toBe(0);
    expect(diferenciaDiasISO('2026-12-10', '2026-12-12')).toBe(2);
    expect(diferenciaDiasISO('2026-12-12', '2026-12-10')).toBe(-2);
  });

  it('convierte correctamente un instante UTC a fecha de Argentina (UTC-3)', () => {
    // 2026-12-14T01:30:00Z en UTC todavía es 2026-12-13 22:30 en Argentina
    const fecha = fechaHoyArgentinaISO(new Date('2026-12-14T01:30:00Z'));
    expect(fecha).toBe('2026-12-13');
  });
});
