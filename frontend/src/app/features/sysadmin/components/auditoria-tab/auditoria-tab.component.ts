import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AuditoriaAccesoDto,
  BloqueoAccesoDto,
  PanelAuditoriaDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { KpiCardComponent } from '../../../../shared/components/kpi-card/kpi-card.component';
import {
  extraerMensajeError,
  formatFechaHoraArg,
} from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-auditoria-tab',
  standalone: true,
  imports: [ReactiveFormsModule, KpiCardComponent],
  templateUrl: './auditoria-tab.component.html',
  styleUrl: './auditoria-tab.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditoriaTabComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly exito = output<string>();
  readonly error = output<string | null>();

  readonly cargando = signal(false);
  readonly desbloqueandoId = signal<string | null>(null);
  readonly panel = signal<PanelAuditoriaDto>({
    eventos: [],
    bloqueosActivos: [],
    resumen: {
      ultimas24hExitosos: 0,
      ultimas24hFallidos: 0,
      bloqueosActivos: 0,
    },
  });

  readonly formFiltros = this.fb.group({
    busqueda: [''],
    tipo: [''],
    resultado: ['' as '' | 'exitosos' | 'fallidos'],
  });

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.emit(null);
    try {
      const { busqueda, tipo, resultado } = this.formFiltros.getRawValue();
      const data = await this.api.obtenerAuditoriaAccesos({
        busqueda: busqueda.trim() || undefined,
        tipo: tipo || undefined,
        resultado: resultado || undefined,
        limite: 100,
      });
      this.panel.set(data);
    } catch (err: unknown) {
      this.error.emit(
        extraerMensajeError(err, 'No se pudo cargar la auditoría de accesos.'),
      );
    } finally {
      this.cargando.set(false);
    }
  }

  async alternarFiltroResultado(objetivo: 'exitosos' | 'fallidos'): Promise<void> {
    const actual = this.formFiltros.controls.resultado.value;
    this.formFiltros.controls.resultado.setValue(actual === objetivo ? '' : objetivo);
    await this.cargar();
  }

  async desbloquear(bloqueo: BloqueoAccesoDto): Promise<void> {
    this.desbloqueandoId.set(bloqueo.id);
    this.error.emit(null);
    try {
      await this.api.desbloquearAcceso(bloqueo.id);
      this.exito.emit(`Se desbloqueó el acceso para "${bloqueo.identificador}".`);
      await this.cargar();
    } catch (err: unknown) {
      this.error.emit(
        extraerMensajeError(err, 'No se pudo desbloquear el acceso.'),
      );
    } finally {
      this.desbloqueandoId.set(null);
    }
  }

  formatearFecha(iso: string | null): string {
    return iso ? formatFechaHoraArg(iso) : '—';
  }

  etiquetaTipo(tipo: string): string {
    switch (tipo) {
      case 'LOGIN':
        return 'Inicio de sesión';
      case 'PIN':
        return 'PIN de planta';
      case 'DESBLOQUEO':
        return 'Desbloqueo manual';
      case 'REVOCAR_SESIONES':
        return 'Cierre de sesiones';
      case 'CIERRE_ESTACION':
        return 'Cierre de estación';
      default:
        return tipo;
    }
  }

  etiquetaMotivo(evento: AuditoriaAccesoDto): string {
    const motivo = evento.motivo ?? '';
    if (motivo === 'OK') return 'Acceso concedido';
    if (motivo === 'CREDENCIALES_INVALIDAS') return 'Usuario inexistente o inactivo';
    if (motivo === 'CLAVE_INCORRECTA') return 'Contraseña incorrecta';
    if (motivo === 'CUENTA_BLOQUEADA') return 'Intento rechazado (cuenta bloqueada)';
    if (motivo === 'PIN_INCORRECTO') return 'PIN incorrecto';
    if (motivo === 'PIN_BLOQUEADO') return 'Intento rechazado (PIN bloqueado)';
    if (motivo === 'PIN_NO_AUTORIZADO') return 'Usuario sin permiso de PIN';
    if (motivo.startsWith('CLAVE_INCORRECTA_BLOQUEADO_')) {
      return `Contraseña incorrecta (bloqueo activado · ${motivo.split('_').pop()} fallos)`;
    }
    if (motivo.startsWith('CREDENCIALES_INVALIDAS_BLOQUEADO_')) {
      return `Usuario inválido (bloqueo activado · ${motivo.split('_').pop()} fallos)`;
    }
    if (motivo.startsWith('PIN_INCORRECTO_BLOQUEADO_')) {
      return `PIN incorrecto (bloqueo activado · ${motivo.split('_').pop()} fallos)`;
    }
    if (motivo.startsWith('DESBLOQUEADO_POR_')) {
      return `Desbloqueado por ${motivo.replace('DESBLOQUEADO_POR_', '')}`;
    }
    if (motivo.startsWith('REVOCADO_POR_')) {
      return `Sesiones cerradas por ${motivo.replace('REVOCADO_POR_', '')}`;
    }
    if (motivo === 'ESTACION_CERRADA') return 'Estación cerrada con clave de terminal';
    if (motivo.startsWith('ESTACION_CERRADA_POR_')) {
      return `Estación cerrada por ${motivo.replace('ESTACION_CERRADA_POR_', '')}`;
    }
    if (motivo === 'SIN_PERMISO_CIERRE_ESTACION') {
      return 'Cuenta sin permiso de administrador para cerrar estación';
    }
    if (motivo.startsWith('SIN_PERMISO_CIERRE_BLOQUEADO_')) {
      return `Sin permiso para cerrar estación (bloqueo activado · ${motivo.split('_').pop()} fallos)`;
    }
    return motivo || '—';
  }
}
