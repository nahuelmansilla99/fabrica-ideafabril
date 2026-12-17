import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CargaAvanceModalComponent } from './carga-avance-modal.component';

describe('CargaAvanceModalComponent', () => {
  const validarPinSpy = jest.fn();
  const registrarAvanceSpy = jest.fn();

  beforeEach(async () => {
    validarPinSpy.mockReset();
    registrarAvanceSpy.mockReset();

    await TestBed.configureTestingModule({
      imports: [CargaAvanceModalComponent],
      providers: [
        { provide: AuthService, useValue: { validarPin: validarPinSpy } },
        { provide: ApiService, useValue: { registrarAvancePlanta: registrarAvanceSpy } },
      ],
    }).compileComponents();
  });

  it('suma correctamente los atajos de bultos y limita al pendiente del ítem', () => {
    const fixture = TestBed.createComponent(CargaAvanceModalComponent);
    fixture.componentRef.setInput('item', {
      id: 'item-1',
      productoId: 'prod-1',
      productoNombre: 'Tapa A',
      unidadesPorBulto: 44,
      cantidadPedida: 100,
      metaCantidad: null,
      fabricado: 40,
      fabricadoHoy: 0,
      despachado: 0,
      listoEnPlanta: 40,
      pendienteFabricar: 60,
      porcentajeFabricado: 40,
      porcentajeDespachado: 0,
      ultimoAvanceEn: null,
      objetivoHoy: null,
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.sumarCantidad(50);
    expect(comp.formCantidad.controls.cantidad.value).toBe(50);
    expect(comp.formCantidad.valid).toBe(true);

    // No puede superar las 60 pendientes
    comp.sumarCantidad(30);
    expect(comp.formCantidad.controls.cantidad.value).toBe(60);

    // Si se ingresa manualmente más del pendiente, el formulario es inválido
    comp.formCantidad.controls.cantidad.setValue(61);
    expect(comp.formCantidad.valid).toBe(false);
    expect(comp.formCantidad.controls.cantidad.hasError('max')).toBe(true);
  });

  it('incluye el atajo de 10 bultos y ubica Completar restante fuera del bloque del input', () => {
    const fixture = TestBed.createComponent(CargaAvanceModalComponent);
    fixture.componentRef.setInput('abierto', true);
    fixture.componentRef.setInput('item', {
      id: 'item-1',
      productoId: 'prod-1',
      productoNombre: 'Tapa A',
      unidadesPorBulto: 50,
      cantidadPedida: 1000,
      metaCantidad: null,
      fabricado: 100,
      fabricadoHoy: 0,
      despachado: 0,
      listoEnPlanta: 100,
      pendienteFabricar: 900,
      porcentajeFabricado: 10,
      porcentajeDespachado: 0,
      ultimoAvanceEn: null,
      objetivoHoy: null,
    });
    const comp = fixture.componentInstance;
    comp.pinToken.set('token-ok');
    comp.operarioVerificadoNombre.set('Operario 1');
    fixture.detectChanges();

    expect(comp.atajosBultos).toEqual([1, 2, 3, 5, 10]);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('+10 bultos');
    expect(el.textContent).toContain('+500 tapas');

    const inputRow = el.querySelector('#planta-cantidad')?.parentElement;
    expect(inputRow?.textContent).not.toContain('Completar restante');

    comp.completarRestante();
    expect(comp.formCantidad.controls.cantidad.value).toBe(900);
    expect(comp.segundosRestantes()).toBe(60);
  });
});
