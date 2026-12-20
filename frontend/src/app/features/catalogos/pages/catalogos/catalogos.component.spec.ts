import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { CatalogosComponent } from './catalogos.component';

describe('CatalogosComponent', () => {
  const crearProductoSpy = jest.fn();

  beforeEach(async () => {
    crearProductoSpy.mockReset();
    crearProductoSpy.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      nombre: 'Tapa nueva',
      unidadesPorBulto: 50,
      activo: true,
      creadoEn: '',
    });

    await TestBed.configureTestingModule({
      imports: [CatalogosComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            listarProductos: jest.fn().mockResolvedValue([]),
            listarClientes: jest.fn().mockResolvedValue([]),
            crearProducto: crearProductoSpy,
            actualizarProducto: jest.fn().mockResolvedValue({}),
            desactivarProducto: jest.fn().mockResolvedValue({}),
            actualizarCliente: jest.fn().mockResolvedValue({}),
            desactivarCliente: jest.fn().mockResolvedValue({}),
          },
        },
        {
          provide: AuthService,
          useValue: {
            usuario: signal(null),
            esSysadmin: signal(false),
            tienePermiso: () => true,
            logout: jest.fn(),
          },
        },
        {
          provide: RelojService,
          useValue: { horaCorta: signal('12:00'), fecha: signal('domingo') },
        },
      ],
    }).compileComponents();
  });

  it('valida el formulario reactivo de producto y crea el registro', async () => {
    const fixture = TestBed.createComponent(CatalogosComponent);
    const comp = fixture.componentInstance;
    await comp.ngOnInit();

    expect(comp.formProducto.invalid).toBe(true);
    comp.formProducto.setValue({ nombre: 'Tapa nueva', unidadesPorBulto: 50 });
    await comp.guardarProducto();
    expect(crearProductoSpy).toHaveBeenCalledWith({ nombre: 'Tapa nueva', unidadesPorBulto: 50 });
  });

  it('carga incluyendo inactivos, los ordena al final y permite alternar estado con switch', async () => {
    const fixture = TestBed.createComponent(CatalogosComponent);
    const api = TestBed.inject(ApiService);
    (api.listarProductos as jest.Mock).mockResolvedValue([
      { id: 'p-inactivo', nombre: 'A Tapa vieja', unidadesPorBulto: 20, activo: false, creadoEn: '' },
      { id: 'p-activo', nombre: 'Z Tapa activa', unidadesPorBulto: 44, activo: true, creadoEn: '' },
    ]);
    (api.listarClientes as jest.Mock).mockResolvedValue([
      { id: 'c-inactivo', nombre: 'A Cliente viejo', observaciones: null, activo: false, creadoEn: '' },
      { id: 'c-activo', nombre: 'Z Cliente activo', observaciones: null, activo: true, creadoEn: '' },
    ]);

    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(api.listarProductos).toHaveBeenCalledWith(true);
    expect(api.listarClientes).toHaveBeenCalledWith(true);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Mostrar inactivos');

    expect(fixture.componentInstance.productosOrdenados().map((p) => p.id)).toEqual([
      'p-activo',
      'p-inactivo',
    ]);
    expect(fixture.componentInstance.clientesOrdenados().map((c) => c.id)).toEqual([
      'c-activo',
      'c-inactivo',
    ]);

    const switches = fixture.nativeElement.querySelectorAll(
      'button[role="switch"]',
    ) as NodeListOf<HTMLButtonElement>;
    expect(switches.length).toBe(4);

    switches[0].click();
    await fixture.whenStable();
    expect(api.desactivarProducto).toHaveBeenCalledWith('p-activo');

    switches[1].click();
    await fixture.whenStable();
    expect(api.actualizarProducto).toHaveBeenCalledWith('p-inactivo', { activo: true });

    switches[2].click();
    await fixture.whenStable();
    expect(api.desactivarCliente).toHaveBeenCalledWith('c-activo');

    switches[3].click();
    await fixture.whenStable();
    expect(api.actualizarCliente).toHaveBeenCalledWith('c-inactivo', { activo: true });
  });
});
