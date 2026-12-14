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

  it('suma correctamente los atajos de bultos sobre el formulario reactivo', () => {
    const fixture = TestBed.createComponent(CargaAvanceModalComponent);
    const comp = fixture.componentInstance;

    comp.sumarCantidad(50);
    comp.sumarCantidad(8);
    expect(comp.formCantidad.controls.cantidad.value).toBe(58);
    expect(comp.formCantidad.valid).toBe(true);
  });
});
