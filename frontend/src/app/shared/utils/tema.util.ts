export function leerColorCss(nombreVariable: string, fallbackRgb = '24 56 44'): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return `rgb(${fallbackRgb})`;
  }
  const valor = getComputedStyle(document.documentElement).getPropertyValue(nombreVariable).trim();
  return `rgb(${valor || fallbackRgb})`;
}

export function paletaGraficosDesdeCss(): string[] {
  return [
    leerColorCss('--color-grafico-1', '24 56 44'),
    leerColorCss('--color-grafico-2', '165 31 43'),
    leerColorCss('--color-grafico-3', '2 132 199'),
    leerColorCss('--color-grafico-4', '217 119 6'),
    leerColorCss('--color-grafico-5', '124 58 237'),
    leerColorCss('--color-grafico-6', '13 148 136'),
  ];
}
