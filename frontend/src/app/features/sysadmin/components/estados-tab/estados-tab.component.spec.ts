import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { EstadosTabComponent } from './estados-tab.component';

describe('EstadosTabComponent', () => {
  const actualizarEstadoSpy = jest.fn();

  beforeEach(async () => {
    actualizarEstadoSpy.mockReset();
    actualizarEstadoSpy.mockResolvedValue({});

    await TestBed.configureTestingModule({
      imports: [EstadosTabComponent],
      providers: [
        {
          provide: ApiService,
          useValue: {
            crearEstado: jest.fn(),
            actualizarEstado: actualizarEstadoSpy,
            desactivarEstado: jest.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  it('rellena el formulario al editar un estado y envía la actualización', async () => {
    const fixture = TestBed.createComponent(EstadosTabComponent);
    fixture.componentRef.setInput('estados', [
      {
        id: '11111111-1111-4111-8111-111111111111',
        nombre: 'PAUSADO',
        descripcion: 'En espera',
        activo: true,
        creadoEn: '',
      },
    ]);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.editar(comp.estados()[0]);
    comp.form.controls.descripcion.setValue('Esperando insumos');
    await comp.guardar();

    expect(actualizarEstadoSpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', {
      nombre: 'PAUSADO',
      descripcion: 'Esperando insumos',
    });
  });
});
