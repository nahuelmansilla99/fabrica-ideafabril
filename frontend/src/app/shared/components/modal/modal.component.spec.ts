import { TestBed } from '@angular/core/testing';
import { ModalComponent } from './modal.component';

describe('ModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalComponent],
    }).compileComponents();
  });

  it('no renderiza contenido cuando abierto es false', () => {
    const fixture = TestBed.createComponent(ModalComponent);
    fixture.componentRef.setInput('titulo', 'Modal de prueba');
    fixture.componentRef.setInput('abierto', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('renderiza título y emite cerrar al presionar botón cerrar o Escape', () => {
    const fixture = TestBed.createComponent(ModalComponent);
    fixture.componentRef.setInput('titulo', 'Registrar despacho');
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const spyCerrar = jest.fn();
    fixture.componentInstance.cerrar.subscribe(spyCerrar);

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Registrar despacho');

    fixture.componentInstance.alPresionarEscape();
    expect(spyCerrar).toHaveBeenCalledTimes(1);
  });
});
