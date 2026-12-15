import { TestBed } from '@angular/core/testing';
import { ConfirmarModalComponent } from './confirmar-modal.component';

describe('ConfirmarModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmarModalComponent],
    }).compileComponents();
  });

  it('muestra mensaje y emite confirmar/cancelar correctamente', () => {
    const fixture = TestBed.createComponent(ConfirmarModalComponent);
    fixture.componentRef.setInput('abierto', true);
    fixture.componentRef.setInput('titulo', 'Eliminar pedido');
    fixture.componentRef.setInput('mensaje', '¿Seguro que querés eliminar este pedido?');
    fixture.componentRef.setInput('textoConfirmar', 'Sí, eliminar');
    fixture.detectChanges();

    const spyConfirmar = jest.spyOn(fixture.componentInstance.confirmar, 'emit');
    const spyCancelar = jest.spyOn(fixture.componentInstance.cancelar, 'emit');

    const botones = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    );
    botones.find((b) => b.textContent?.includes('Sí, eliminar'))?.click();
    expect(spyConfirmar).toHaveBeenCalled();

    botones.find((b) => b.textContent?.includes('Cancelar'))?.click();
    expect(spyCancelar).toHaveBeenCalled();
  });
});
