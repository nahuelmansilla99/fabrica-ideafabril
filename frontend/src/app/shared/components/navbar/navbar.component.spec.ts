import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { RelojService } from '../../../core/services/reloj.service';
import { NavbarComponent } from './navbar.component';

describe('NavbarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            usuario: signal({
              id: '11111111-1111-4111-8111-111111111111',
              nombre: 'Sistemas',
              usuario: 'sysadmin',
              rolId: '22222222-2222-4222-8222-222222222222',
              rolNombre: 'SYSADMIN',
            }),
            esSysadmin: signal(true),
            tienePermiso: () => true,
            logout: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: RelojService,
          useValue: {
            horaCorta: signal('12:30'),
            fecha: signal('domingo, 13 de diciembre de 2026'),
          },
        },
      ],
    }).compileComponents();
  });

  it('muestra la marca Idea Fabril, el enlace Sysadmin y la hora', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('IDEA FABRIL');
    expect(texto).toContain('Sysadmin');
    expect(texto).toContain('12:30');
  });
});
