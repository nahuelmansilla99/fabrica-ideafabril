import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  viewChild,
} from '@angular/core';
import { Chart, ChartConfiguration, ChartType, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-chart-canvas',
  standalone: true,
  templateUrl: './chart-canvas.component.html',
  styleUrl: './chart-canvas.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCanvasComponent implements OnDestroy {
  readonly config = input.required<ChartConfiguration<ChartType>>();
  readonly altura = input<number>(300);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart | null = null;

  constructor() {
    effect(() => {
      const ref = this.canvasRef();
      const cfg = this.config();
      if (!ref) return;
      this.chart?.destroy();
      const ctx = ref.nativeElement.getContext('2d');
      if (!ctx) return;
      this.chart = new Chart(ctx, cfg);
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    this.chart = null;
  }
}
