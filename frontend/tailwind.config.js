const conOpacidad = (variableCss) => `rgb(var(${variableCss}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        marca: {
          primario: conOpacidad('--color-marca-primario'),
          primarioOscuro: conOpacidad('--color-marca-primario-oscuro'),
          primarioSuave: conOpacidad('--color-marca-primario-suave'),
          acento: conOpacidad('--color-marca-acento'),
          acentoHover: conOpacidad('--color-marca-acento-hover'),
          acentoSuave: conOpacidad('--color-marca-acento-suave'),
        },
        ui: {
          fondo: conOpacidad('--color-superficie-fondo'),
          tarjeta: conOpacidad('--color-superficie-tarjeta'),
          sutil: conOpacidad('--color-superficie-sutil'),
          timeline: conOpacidad('--color-superficie-timeline'),
          borde: conOpacidad('--color-borde'),
          bordeFuerte: conOpacidad('--color-borde-fuerte'),
          texto: conOpacidad('--color-texto-principal'),
          textoSuave: conOpacidad('--color-texto-secundario'),
        },
        estado: {
          exito: conOpacidad('--color-estado-exito'),
          exitoSuave: conOpacidad('--color-estado-exito-suave'),
          aviso: conOpacidad('--color-estado-aviso'),
          avisoSuave: conOpacidad('--color-estado-aviso-suave'),
          peligro: conOpacidad('--color-estado-peligro'),
          peligroSuave: conOpacidad('--color-estado-peligro-suave'),
          info: conOpacidad('--color-estado-info'),
          infoSuave: conOpacidad('--color-estado-info-suave'),
        },
        progreso: {
          fabricado: conOpacidad('--color-progreso-fabricado'),
          hoy: conOpacidad('--color-progreso-hoy'),
          hoySuave: conOpacidad('--color-progreso-hoy-suave'),
          hoyTexto: conOpacidad('--color-progreso-hoy-texto'),
          despachado: conOpacidad('--color-progreso-despachado'),
          pista: conOpacidad('--color-progreso-pista'),
        },
        timeline: {
          transcurrido: conOpacidad('--color-timeline-transcurrido'),
          pista: conOpacidad('--color-timeline-pista'),
          finde: conOpacidad('--color-timeline-finde'),
        },
        tv: {
          fondo: conOpacidad('--color-tv-fondo'),
          tarjeta: conOpacidad('--color-tv-tarjeta'),
          sutil: conOpacidad('--color-tv-sutil'),
          borde: conOpacidad('--color-tv-borde'),
          texto: conOpacidad('--color-tv-texto'),
          textoSuave: conOpacidad('--color-tv-texto-suave'),
          progreso: conOpacidad('--color-tv-progreso'),
        },
      },
      borderRadius: {
        tarjeta: 'var(--radio-tarjeta)',
        control: 'var(--radio-control)',
      },
    },
  },
  plugins: [],
};
