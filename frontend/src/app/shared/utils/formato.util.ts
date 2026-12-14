export function formatNumero(valor: number): string {
  return valor.toLocaleString('es-AR');
}

export function formatFechaCorta(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatFechaHoraArg(iso: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

export function extraerMensajeError(err: unknown, respaldo: string): string {
  const msg = (err as { error?: { message?: string | string[] } })?.error?.message;
  if (Array.isArray(msg)) {
    return msg[0] ?? respaldo;
  }
  return msg ?? respaldo;
}
