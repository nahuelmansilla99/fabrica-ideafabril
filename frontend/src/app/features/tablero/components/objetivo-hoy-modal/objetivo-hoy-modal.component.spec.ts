import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { ObjetivoHoyModalComponent } from './objetivo-hoy-modal.component';

describe('ObjetivoHoyModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ObjetivoHoyModalComponent],
      providers: [{ provide: ApiService, useValue: { actualizarPedido: jest.fn() } }],
    }).compileComponents();
  });

  it('se crea con el modo manual HOY por defecto', () => {
    const fixture = TestBed.createComponent(ObjetivoHoyModalComponent);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.form.controls.metaTipo.value).toBe('HOY');
  });
});
