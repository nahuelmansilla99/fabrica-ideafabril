import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { TvComponent } from './tv.component';

describe('TvComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TvComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
        },
        { provide: ApiService, useValue: { obtenerTableroTv: jest.fn() } },
        { provide: SseService, useValue: { conectar: jest.fn().mockReturnValue(EMPTY) } },
        { provide: RelojService, useValue: { horaCorta: signal('11:00'), fecha: signal('domingo') } },
      ],
    }).compileComponents();
  });

  it('muestra error si falta el parámetro token en la URL', async () => {
    const fixture = TestBed.createComponent(TvComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Acceso TV no válido');
  });
});
