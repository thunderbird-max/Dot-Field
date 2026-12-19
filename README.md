# dot-field

**Live Playground:** [dot-field.pages.dev](https://dot-field.pages.dev) · **Source:** [github.com/thunderbird-max/Dot-Field](https://github.com/thunderbird-max/Dot-Field)

Interactive monochrome WebGL1 particle playground and zero-dependency ES module for converting images, SVGs, and typography into responsive dot-burst fields.

## Features

- WebGL1 point-sprite renderer with smooth circular falloff and `Float32Array` particle buffers
- Image (PNG, JPG, SVG), typography seed, and built-in vector preset sampling via luminance thresholding
- Pointer scatter repulsion, click-to-burst impulse physics, and `prefers-reduced-motion` support
- Dark (`#050507`) and light (`#F5F5F7`) themes with live FPS and dot count telemetry
- Single-file self-contained `.html` export and ES module snippet generator

## Quick-Start (ESM)

```html
<canvas id="dot-canvas" style="width:100vw;height:100vh;display:block"></canvas>
<script type="module">
  import { DotField } from './src/dot-field.js';

  const canvas = document.getElementById('dot-canvas');
  const engine = new DotField(canvas, {
    density: 72,
    dotSize: 1.8,
    contrastThreshold: 0.42,
    scatterRadius: 96,
    burstForce: 1.45,
    damping: 0.86,
    fontFamily: 'system-ui, sans-serif',
    theme: 'dark'
  });

  engine.setText('dot-field');
  // Or load an image / data URI:
  // await engine.setImage('./assets/mark.png');
</script>
```

### API Methods

- `engine.setImage(src)` — loads and samples an image URL or data URI (returns a `Promise`)
- `engine.setText(text)` — renders and samples a typography string
- `engine.triggerBurst(force, x, y)` — applies a radial velocity impulse
- `engine.updateConfig(partial)` — updates physics or resampling parameters live
- `engine.setTheme('dark' | 'light')` — switches canvas and particle palette
- `engine.getStats()` — returns `{ fps, dotCount }`
- `engine.destroy()` — cancels animation frames, removes listeners, and frees WebGL buffers

## Controls

| Control | Range | Description |
| --- | --- | --- |
| Source Tabs | Image / Text / Presets | Switch between uploaded files, text seed, or built-in presets |
| Density | `20%` - `100%` | Sampling grid resolution |
| Dot Size | `0.8px` - `4.0px` | Base WebGL point radius |
| Contrast Threshold | `0.10` - `0.90` | Minimum luminance required to emit a dot |
| Scatter Radius | `24px` - `220px` | Pointer repulsion field radius |
| Burst Force | `0.20` - `3.00` | Click burst and pointer push strength |
| Spring Damping | `0.60` - `0.96` | Velocity decay factor toward rest position |
| Theme / Reset / Export | Top bar | Toggle theme, re-burst canvas, or export HTML/ESM |

## Contributing Presets

To contribute a preset, open a PR adding one `{ id, name, author, svg }` entry to `COMMUNITY_PRESETS` in [src/presets.js](src/presets.js). Keep SVGs white/silver monochrome on a transparent `256x256` `viewBox` so shapes remain legible across contrast thresholds.

Built by [Amogh Bhise](https://amoghbhise.is-a.dev) (Thunderbird).

## License

MIT
