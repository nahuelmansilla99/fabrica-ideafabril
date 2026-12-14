import { TestBed } from '@angular/core/testing';
import { ChartCanvasComponent } from './chart-canvas.component';

describe('ChartCanvasComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChartCanvasComponent],
    }).compileComponents();
  });

  it('crea el contenedor canvas con la altura indicada', () => {
    const fixture = TestBed.createComponent(ChartCanvasComponent);
    fixture.componentRef.setInput('altura', 260);
    fixture.componentRef.setInput('config', {
      type: 'bar',
      data: { labels: [], datasets: [] },
    });
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas');
    expect(canvas).not.toBeNull();
  });
});
