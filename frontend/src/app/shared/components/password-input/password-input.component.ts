import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type TamanoPasswordInput = 'md' | 'sm';

@Component({
  selector: 'app-password-input',
  standalone: true,
  templateUrl: './password-input.component.html',
  styleUrl: './password-input.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PasswordInputComponent),
      multi: true,
    },
  ],
})
export class PasswordInputComponent implements ControlValueAccessor {
  readonly inputId = input<string>('');
  readonly placeholder = input<string>('••••••••');
  readonly autocomplete = input<string>('current-password');
  readonly inputmode = input<string | null>(null);
  readonly maxlength = input<number | null>(null);
  readonly invalido = input<boolean>(false);
  readonly tamano = input<TamanoPasswordInput>('md');
  readonly etiquetaMostrar = input<string>('Mostrar contraseña');
  readonly etiquetaOcultar = input<string>('Ocultar contraseña');

  readonly valor = signal<string>('');
  readonly deshabilitado = signal<boolean>(false);
  readonly visible = signal<boolean>(false);

  private onChange: (val: string) => void = () => {};
  private onTouched: () => void = () => {};

  readonly clasesInput = computed(() => {
    const borde = this.invalido()
      ? 'border-estado-peligro ring-1 ring-estado-peligro'
      : 'border-ui-bordeFuerte';
    const textoYBg = this.tamano() === 'sm' ? 'text-sm bg-ui-tarjeta' : 'bg-ui-tarjeta';
    return `${borde} ${textoYBg}`;
  });

  toggleVisibilidad(): void {
    if (this.deshabilitado()) return;
    this.visible.update((actual) => !actual);
  }

  alEscribir(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.valor.set(target.value);
    this.onChange(target.value);
  }

  alPerderFoco(): void {
    this.onTouched();
  }

  writeValue(value: string | null | undefined): void {
    const normalizado = value ?? '';
    this.valor.set(normalizado);
    if (!normalizado) {
      this.visible.set(false);
    }
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.deshabilitado.set(isDisabled);
  }
}
