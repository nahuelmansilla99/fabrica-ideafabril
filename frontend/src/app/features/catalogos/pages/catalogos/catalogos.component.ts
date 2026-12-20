import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ClienteDto, ProductoDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import { ToggleSwitchComponent } from '../../../../shared/components/toggle-switch/toggle-switch.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-catalogos',
  standalone: true,
  imports: [ReactiveFormsModule, NavbarComponent, AlertaBannerComponent, ToggleSwitchComponent],
  templateUrl: './catalogos.component.html',
  styleUrl: './catalogos.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogosComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly productos = signal<ProductoDto[]>([]);
  readonly clientes = signal<ClienteDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly cambiandoProductoId = signal<string | null>(null);
  readonly cambiandoClienteId = signal<string | null>(null);

  readonly productosOrdenados = computed(() =>
    [...this.productos()].sort((a, b) => Number(b.activo) - Number(a.activo)),
  );
  readonly clientesOrdenados = computed(() =>
    [...this.clientes()].sort((a, b) => Number(b.activo) - Number(a.activo)),
  );

  readonly productoEditId = signal<string | null>(null);
  readonly formProducto = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    unidadesPorBulto: new FormControl<number | null>(null, [Validators.min(1)]),
  });

  readonly clienteEditId = signal<string | null>(null);
  readonly formCliente = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(150)]],
    observaciones: [''],
  });

  async ngOnInit(): Promise<void> {
    await this.cargarTodo();
  }

  async cargarTodo(): Promise<void> {
    const [productos, clientes] = await Promise.all([
      this.api.listarProductos(true),
      this.api.listarClientes(true),
    ]);
    this.productos.set(productos);
    this.clientes.set(clientes);
  }

  editarProducto(p: ProductoDto): void {
    this.productoEditId.set(p.id);
    this.formProducto.setValue({ nombre: p.nombre, unidadesPorBulto: p.unidadesPorBulto });
  }

  cancelarEdicionProducto(): void {
    this.productoEditId.set(null);
    this.formProducto.reset({ nombre: '', unidadesPorBulto: null });
  }

  async guardarProducto(): Promise<void> {
    if (this.formProducto.invalid) {
      this.formProducto.markAllAsTouched();
      return;
    }
    this.error.set(null);
    try {
      const raw = this.formProducto.getRawValue();
      const payload = {
        nombre: raw.nombre,
        unidadesPorBulto: raw.unidadesPorBulto ? Number(raw.unidadesPorBulto) : null,
      };
      const id = this.productoEditId();
      if (id) {
        await this.api.actualizarProducto(id, payload);
      } else {
        await this.api.crearProducto(payload);
      }
      this.cancelarEdicionProducto();
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al guardar producto.'));
    }
  }

  async toggleProducto(p: ProductoDto, activo: boolean): Promise<void> {
    this.error.set(null);
    this.cambiandoProductoId.set(p.id);
    try {
      if (!activo) await this.api.desactivarProducto(p.id);
      else await this.api.actualizarProducto(p.id, { activo: true });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al actualizar producto.'));
    } finally {
      this.cambiandoProductoId.set(null);
    }
  }

  editarCliente(c: ClienteDto): void {
    this.clienteEditId.set(c.id);
    this.formCliente.setValue({ nombre: c.nombre, observaciones: c.observaciones ?? '' });
  }

  cancelarEdicionCliente(): void {
    this.clienteEditId.set(null);
    this.formCliente.reset({ nombre: '', observaciones: '' });
  }

  async guardarCliente(): Promise<void> {
    if (this.formCliente.invalid) {
      this.formCliente.markAllAsTouched();
      return;
    }
    this.error.set(null);
    try {
      const raw = this.formCliente.getRawValue();
      const payload = {
        nombre: raw.nombre,
        observaciones: raw.observaciones || null,
      };
      const id = this.clienteEditId();
      if (id) {
        await this.api.actualizarCliente(id, payload);
      } else {
        await this.api.crearCliente(payload);
      }
      this.cancelarEdicionCliente();
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al guardar cliente.'));
    }
  }

  async toggleCliente(c: ClienteDto, activo: boolean): Promise<void> {
    this.error.set(null);
    this.cambiandoClienteId.set(c.id);
    try {
      if (!activo) await this.api.desactivarCliente(c.id);
      else await this.api.actualizarCliente(c.id, { activo: true });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al actualizar cliente.'));
    } finally {
      this.cambiandoClienteId.set(null);
    }
  }
}
