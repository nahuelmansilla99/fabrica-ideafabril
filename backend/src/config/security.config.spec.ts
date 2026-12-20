import {
  obtenerJwtSecret,
  obtenerSessionTtlDias,
  obtenerTrustProxyHops,
  validarConfiguracionSeguridad,
} from './security.config';

describe('security.config', () => {
  const envOriginal = { ...process.env };

  afterEach(() => {
    process.env = { ...envOriginal };
  });

  describe('obtenerJwtSecret', () => {
    it('rechaza JWT_SECRET faltante o corto en producción', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      expect(() => obtenerJwtSecret()).toThrow(/JWT_SECRET/);

      process.env.JWT_SECRET = 'demasiado-corto';
      expect(() => obtenerJwtSecret()).toThrow(/JWT_SECRET/);
    });

    it('rechaza valores de ejemplo inseguros en producción', () => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'dev-secret-cambiar-en-produccion';
      expect(() => obtenerJwtSecret()).toThrow(/inseguro/);
    });

    it('acepta JWT_SECRET fuerte en producción', () => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0';
      expect(obtenerJwtSecret()).toBe(process.env.JWT_SECRET);
    });
  });

  describe('obtenerTrustProxyHops', () => {
    it('usa 1 hop por defecto en producción y false fuera de producción', () => {
      delete process.env.TRUST_PROXY_HOPS;
      process.env.NODE_ENV = 'production';
      expect(obtenerTrustProxyHops()).toBe(1);

      process.env.NODE_ENV = 'development';
      expect(obtenerTrustProxyHops()).toBe(false);
    });

    it('acepta enteros válidos entre 1 y 10 y rechaza valores inválidos', () => {
      process.env.TRUST_PROXY_HOPS = '2';
      expect(obtenerTrustProxyHops()).toBe(2);

      process.env.TRUST_PROXY_HOPS = '0';
      expect(obtenerTrustProxyHops()).toBe(false);

      process.env.TRUST_PROXY_HOPS = 'abc';
      expect(() => obtenerTrustProxyHops()).toThrow(/TRUST_PROXY_HOPS/);
    });
  });

  describe('obtenerSessionTtlDias', () => {
    it('usa 30 días por defecto y acepta enteros entre 1 y 365', () => {
      delete process.env.SESSION_TTL_DAYS;
      expect(obtenerSessionTtlDias()).toBe(30);

      process.env.SESSION_TTL_DAYS = '15';
      expect(obtenerSessionTtlDias()).toBe(15);

      process.env.SESSION_TTL_DAYS = '365';
      expect(obtenerSessionTtlDias()).toBe(365);
    });

    it('rechaza valores fuera de rango o mal formateados', () => {
      process.env.SESSION_TTL_DAYS = '0';
      expect(() => obtenerSessionTtlDias()).toThrow(/SESSION_TTL_DAYS/);

      process.env.SESSION_TTL_DAYS = '400';
      expect(() => obtenerSessionTtlDias()).toThrow(/SESSION_TTL_DAYS/);

      process.env.SESSION_TTL_DAYS = '15d';
      expect(() => obtenerSessionTtlDias()).toThrow(/SESSION_TTL_DAYS/);
    });
  });

  describe('validarConfiguracionSeguridad', () => {
    it('exige secretos fuertes en producción', () => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0';
      process.env.DB_PASSWORD = 'ideafabril';
      process.env.TV_TOKEN = 'tv-token-largo-y-seguro-2026';

      expect(() => validarConfiguracionSeguridad()).toThrow(/DB_PASSWORD/);

      process.env.DB_PASSWORD = 'PasswordSeguroProduccion!2026';
      process.env.TV_TOKEN = 'corto';
      expect(() => validarConfiguracionSeguridad()).toThrow(/TV_TOKEN/);

      process.env.TV_TOKEN = 'tv-token-largo-y-seguro-2026';
      expect(() => validarConfiguracionSeguridad()).not.toThrow();
    });
  });
});
