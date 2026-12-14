import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { DespachoModalComponent } from './despacho-modal.component';

describe('DespachoModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DespachoModalComponent],
      providers: [{ provide: ApiService, useValue: { registrarDespacho: jest.fn() } }],
    }).compileComponents();
  });

  it('se crea correctamente con formulario reactivo vacío', () => {
    const fixture = TestBed.createComponent(DespachoModalComponent);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.lineasArray.length).toBe(0);
  });
});
