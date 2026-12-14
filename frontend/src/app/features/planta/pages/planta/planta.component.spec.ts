import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { PlantaComponent } from './planta.component';

describe('PlantaComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlantaComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            listarPedidosPlanta: jest.fn().mockResolvedValue([]),
            listarUsuariosPlanta: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: SseService, useValue: { conectar: jest.fn().mockReturnValue(EMPTY) } },
        {
          provide: AuthService,
          useValue: {
            esAdminOSysadmin: signal(false),
            esEstacionPlanta: signal(true),
            logout: jest.fn(),
          },
        },
        {
          provide: RelojService,
          useValue: { hora: signal('09:00:00'), fecha: signal('domingo') },
        },
      ],
    }).compileComponents();
  });

  it('se inicializa y muestra estado vacío cuando no hay pedidos abiertos', async () => {
    const fixture = TestBed.createComponent(PlantaComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No hay pedidos abiertos');
  });
});
