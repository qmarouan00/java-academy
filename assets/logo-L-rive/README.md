# Circled **L** Logo — SVG & Rive Path-Drawing Animation

## Files
- [`../logo-L.svg`](../logo-L.svg) — Clean, transparent centerline SVG (`480x480` viewBox) with two named single-stroke paths (`circle_path` and `letter_L_path`), rounded caps/joins, and `--logo-stroke` CSS variable support (default `#0E1629`).
- [`scene.rml`](scene.rml) — Native Rive CLI project with exact cubic Bézier strokes, `TrimPath` pure path-drawing animation (`0.0s–0.6s` circle, `0.4s–1.2s` handwritten `L`, smooth cubic ease-in-out), `LogoStateMachine` (`Draw` -> `Idle`, replay via `Draw` trigger), and `LogoTheme.strokeColor` ViewModel data binding (`Default` `#0E1629` and `Light` `#F8FAFC`).

## Preview & Export (`.riv` / `.rev`)

Preview live locally (no login required):
```bash
rive assets/logo-L-rive
```

Export signed `.riv` and editable `.rev` (requires `rive login`):
```bash
rive login
rive assets/logo-L-rive --publish --rev=build/logo-L.rev
```
This writes `assets/logo-L-rive/build/logo-L-rive.riv` and `assets/logo-L-rive/build/logo-L.rev`.

---

## Vanilla JS Integration (`@rive-app/canvas`)

```html
<canvas id="logo-L" width="120" height="120" aria-label="Logo L"></canvas>
<script src="https://unpkg.com/@rive-app/canvas"></script>
<script>
  const canvas = document.getElementById('logo-L');
  const r = new rive.Rive({
    src: 'assets/logo-L-rive/build/logo-L-rive.riv',
    canvas,
    artboard: 'logo-L',
    stateMachines: 'LogoStateMachine',
    autoplay: true,
    autoBind: true,
    onLoad: () => {
      r.resizeDrawingSurfaceToCanvas();
      const inputs = r.stateMachineInputs('LogoStateMachine');
      const drawTrigger = inputs.find((i) => i.name === 'Draw');

      // Optional: replay on hover
      canvas.addEventListener('mouseenter', () => drawTrigger?.fire());

      // Optional: switch stroke color for dark mode
      // r.viewModelInstance?.color('strokeColor')?.rgb(248, 250, 252);
    },
  });
</script>
```

## React / Next.js Integration (`@rive-app/react-canvas`)

```tsx
import { useRive, useStateMachineInput } from '@rive-app/react-canvas';

export function LogoL({ size = 96 }: { size?: number }) {
  const { rive, RiveComponent } = useRive({
    src: '/assets/logo-L-rive/build/logo-L-rive.riv',
    artboard: 'logo-L',
    stateMachines: 'LogoStateMachine',
    autoplay: true,
    autoBind: true,
  });

  const drawTrigger = useStateMachineInput(rive, 'LogoStateMachine', 'Draw');

  return (
    <div
      style={{ width: size, height: size }}
      onMouseEnter={() => drawTrigger?.fire()}
    >
      <RiveComponent />
    </div>
  );
}
```
