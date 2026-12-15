import { ZONA_HORARIA_ARGENTINA } from '../constants/dominio.constants';

export function fechaHoyArgentinaISO(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA_ARGENTINA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ahora);
  const mapa = Object.fromEntries(partes.map((p) => [p.type, p.value]));
  return `${mapa.year}-${mapa.month}-${mapa.day}`;
}

export function diferenciaDiasISO(desdeISO: string, hastaISO: string): number {
  const a = Date.parse(`${desdeISO}T00:00:00Z`);
  const b = Date.parse(`${hastaISO}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function contarDiasHabilesInclusive(desdeISO: string, hastaISO: string): number {
  const inicio = Date.parse(`${desdeISO}T00:00:00Z`);
  const fin = Date.parse(`${hastaISO}T00:00:00Z`);
  if (fin < inicio) return 1;

  let habiles = 0;
  for (let actual = inicio; actual <= fin; actual += 86_400_000) {
    const dia = new Date(actual).getUTCDay();
    if (dia !== 0 && dia !== 6) {
      habiles++;
    }
  }
  return Math.max(1, habiles);
}
