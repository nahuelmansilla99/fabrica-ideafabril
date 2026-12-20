import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { AuditoriaTabComponent } from './auditoria-tab.component';

describe('AuditoriaTabComponent', () => {
  const obtenerAuditoriaSpy = jest.fn();
  const desbloquearSpy = jest.fn();

  beforeEach(async () => {
    obtenerAuditoriaSpy.mockReset();
    desbloquearSpy.mockReset();

    await TestBed.configureTestingModule({
      imports: [AuditoriaTabComponent],
      providers: [
        {
          provide: ApiService,
          useValue: {
            obtenerAuditoriaAccesos: obtenerAuditoriaSpy,
            desbloquearAcceso: desbloquearSpy,
          },
        },
      ],
    }).compileComponents();
  });

  it('carga eventos de auditoría y permite desbloquear cuentas bloqueadas', async () => {
    obtenerAuditoriaSpy.mockResolvedValue({
      eventos: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          tipo: 'LOGIN',
          identificador: 'nahuel@ideafabril.com',
          usuarioId: null,
          usuarioNombre: null,
          exitoso: false,
          motivo: 'CLAVE_INCORRECTA',
          ip: '190.10.20.30',
          userAgent: 'Mozilla/5.0',
          creadoEn: '2026-12-20T15:00:00.000Z',
        },
      ],
      bloqueosActivos: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          tipo: 'LOGIN',
          identificador: 'nahuel@ideafabril.com',
          intentosFallidos: 5,
          bloqueadoHasta: '2026-12-20T15:15:00.000Z',
          actualizadoEn: '2026-12-20T15:10:00.000Z',
        },
      ],
      resumen: {
        ultimas24hExitosos: 4,
        ultimas24hFallidos: 5,
        bloqueosActivos: 1,
      },
    });
    desbloquearSpy.mockResolvedValue({ ok: true, identificador: 'nahuel@ideafabril.com' });

    const fixture = TestBed.createComponent(AuditoriaTabComponent);
    const exitoSpy = jest.fn();
    fixture.componentInstance.exito.subscribe(exitoSpy);

    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('nahuel@ideafabril.com');
    expect(fixture.nativeElement.textContent).toContain('Desbloquear ahora');

    await fixture.componentInstance.desbloquear(
      fixture.componentInstance.panel().bloqueosActivos[0],
    );

    expect(desbloquearSpy).toHaveBeenCalledWith('22222222-2222-4222-8222-222222222222');
    expect(exitoSpy).toHaveBeenCalledWith(
      'Se desbloqueó el acceso para "nahuel@ideafabril.com".',
    );
  });

  it('permite filtrar solo accesos exitosos o fallidos', async () => {
    obtenerAuditoriaSpy.mockResolvedValue({
      eventos: [],
      bloqueosActivos: [],
      resumen: { ultimas24hExitosos: 2, ultimas24hFallidos: 1, bloqueosActivos: 0 },
    });

    const fixture = TestBed.createComponent(AuditoriaTabComponent);
    await fixture.componentInstance.alternarFiltroResultado('exitosos');

    expect(obtenerAuditoriaSpy).toHaveBeenCalledWith(
      expect.objectContaining({ resultado: 'exitosos' }),
    );
  });
});
