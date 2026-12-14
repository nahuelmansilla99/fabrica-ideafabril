---
name: angular-standards
description: >-
  Estándares obligatorios para crear, refactorizar y testear componentes, formularios,
  estilos con variables CSS y features en Angular + Tailwind + Jest. Usar siempre que se
  cree o modifique código en frontend/.
---

# Estándares de Desarrollo Frontend (Angular + Tailwind + Jest)

Seguí esta guía al pie de la letra cada vez que crees o modifiques cualquier componente, modal, servicio o vista en Angular.

## 1. Estructura obligatoria de archivos por componente

Todo componente **sin excepción** vive en su propia carpeta con los **4 archivos estándar de Angular**:

```text
mi-componente/
├── mi-componente.component.ts
├── mi-componente.component.html
├── mi-componente.component.css
└── mi-componente.component.spec.ts
```

* **Prohibido** usar `template: \`...\`` o `styles: [...]` inline.
* Usar siempre `templateUrl` y `styleUrl` apuntando a sus archivos hermanos.
* El archivo `.component.css` se crea **siempre**, aunque inicialmente esté vacío o use solo clases Tailwind en el `.html`.

## 2. Arquitectura de carpetas y descomposición

```text
src/app/
├── core/
│   ├── guards/
│   ├── interceptors/
│   ├── models/
│   └── services/
├── shared/
│   ├── components/       # UI 100% reutilizable: modal, badge-alerta, barra-progreso, kpi-card, alerta-banner, navbar, timeline-pedido, chart-canvas
│   └── utils/
└── features/
    └── <dominio>/
        ├── pages/        # Páginas livianas que orquestan estado y subcomponentes
        └── components/   # Subcomponentes específicos del feature (ej. pedido-card, pedido-form-modal, despacho-modal)
```

### Regla de reutilización (DRY)
1. **Antes de crear un componente**, revisá `src/app/shared/components/` para no duplicar UI existente.
2. **Modales:** Nunca reescribir overlays, backdrops ni cabeceras de modal. Usar siempre `app-modal` (`shared/components/modal/`) pasando `[abierto]`, `[titulo]`, `[subtitulo]`, `[tamano]`, `[variante]` y proyectando el cuerpo y pie con `ng-content`.
3. **Tamaño de componentes:** Mantener las páginas livianas (idealmente < 180–200 líneas de TS y < 150 líneas de HTML). Si una vista incluye modales, tabs o tarjetas complejas, extraerlos como subcomponentes en `features/<dominio>/components/`.

## 3. Convenciones Angular obligatorias

* **`standalone: true`** en todos los componentes.
* **`changeDetection: ChangeDetectionStrategy.OnPush`** en **todos** los componentes.
* **Signals:** Usar `signal()`, `computed()`, `input()`, `input.required()`, `output()` y `viewChild()`.
* **Inyección de dependencias:** Preferir `inject(...)` en lugar de inyección por constructor.
* **Control de flujo moderno:** `@if`, `@else`, `@for (...; track ...)` y `@switch`.
* **Formularios Reactivos (`ReactiveFormsModule`):** Obligatorio en todos los formularios de creación, edición, login y carga. Usar `NonNullableFormBuilder` (`FormGroup` / `FormArray`) tipados con validadores declarativos; evitar `ngModel` en formularios de datos.
* **TypeScript estricto:** Prohibido usar `any`. Tipar explícitamente modelos, eventos y formularios.

## 4. Sistema centralizado de colores y estilos (Variables CSS)

* **Única fuente de verdad:** Todas las variables de color, superficies, bordes y estados se definen en `:root` dentro de `src/styles.css` (ej. `--color-primario`, `--color-acento`, `--color-superficie`, `--color-exito`, `--color-alerta`, `--color-peligro`, `--color-info`, `--color-tv-fondo`, etc.).
* **Integración con Tailwind:** `tailwind.config.js` consume esas variables CSS (ej. `bg-marca-primario`, `text-estado-peligro`, `border-ui-borde`) usando `rgb(var(--...) / <alpha-value>)` para soportar opacidades (`bg-marca-primario/20`).
* **Prohibido hardcodear colores hex (`#...`)** en `.html` o `.ts` (incluida la paleta de Chart.js: leer las variables CSS desde `getComputedStyle(document.documentElement)` con helper centralizado).
* Cambiar **una sola línea** en `:root` de `src/styles.css` debe actualizar ese color en toda la aplicación.

## 5. Testing obligatorio con Jest

* Cada componente debe incluir su `.component.spec.ts` verificando como mínimo:
  1. Creación correcta del componente con `TestBed`.
  2. Comportamiento principal (inputs, outputs, filtros, validaciones de `ReactiveFormsModule` o llamadas a servicios mockeados).
* Ejecutar siempre antes de cerrar la tarea:
  ```bash
  npx tsc -p tsconfig.app.json --noEmit
  npm test
  npm run build
  ```
