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
});
