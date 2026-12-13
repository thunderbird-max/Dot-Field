# dot-field Design System & UI Specification

Monochrome WebGL2 particle playground. Zero colored accents; all surfaces, controls, and telemetry use obsidian/mercury (dark) or alabaster/ink (light) values.

---

## 1. Color Tokens

### Dark Mode (`html.dark`)
| Token | Hex | Opacity / Usage |
| :--- | :--- | :--- |
| `obsidian-canvas` | `#050507` | Full-viewport canvas background; modal backdrop at `75%` |
| `obsidian-recessed` | `#07070A` | Segmented tablist track, dropzone, text input, preset inactive, code preview box, scrollbar track |
| `obsidian-dock` | `#0B0B0F` | Top bar (`75%` + `backdrop-blur-xl`), control dock (`85%` + `backdrop-blur-xl`), export modal (`95%` + `backdrop-blur-xl`) |
| `obsidian-surface` | `#0C0C10` | Icon button resting surface (`80%`) |
| `obsidian-elevated` | `#14141A` | Active tab, active preset, active file pill, secondary button, version badge, hover surface |
| `mercury-silver` | `#E8E8EC` | Primary dot ink (`rgba(232,232,236, alpha)`), primary text, primary CTA fill, slider thumb, focus outline |
| `on-mercury-silver` | `#050507` | Text on primary CTA |
| `mercury-muted` | `#9A9AA6` | Secondary text, inactive tabs, slider value readouts, telemetry readout |
| `mercury-dim` | `#5D5E62` | Tertiary / outline token |
| `hairline-white` | `#FFFFFF` | Hairline borders at `10%` (default), `15%` (dropzone dashed), `20%` (hover/active), `25%` (dropzone hover); slider track `12%` |
| `outline-variant` | `#2F3034` | Divider / subtle outline |

### Light Mode (`html:not(.dark)`)
| Token | Hex | Opacity / Usage |
| :--- | :--- | :--- |
| `alabaster-canvas` | `#F5F5F7` | Full-viewport canvas background |
| `alabaster-recessed` | `#EBEBF0` | Segmented tablist track, dropzone, text input, preset inactive, code preview box, scrollbar track |
| `alabaster-dock` | `#FFFFFF` | Top bar (`75%` + `backdrop-blur-xl`), control dock (`85%` + `backdrop-blur-xl`), export modal (`95%` + `backdrop-blur-xl`), active tab, active file pill |
| `alabaster-surface` | `#FAFAFC` | Icon button resting surface (`80%`) |
| `alabaster-elevated` | `#E4E4EA` | Active preset, secondary button, version badge, hover surface |
| `obsidian-ink` | `#0B0B0F` | Primary dot ink (`rgba(11,11,15, alpha)`), primary text, primary CTA fill, slider thumb, focus outline; modal backdrop at `35%` |
| `on-obsidian-ink` | `#F5F5F7` | Text on primary CTA |
| `ink-muted` | `#52525E` | Secondary text, inactive tabs, slider value readouts, telemetry readout |
| `hairline-ink` | `#000000` | Hairline borders at `10%` (default), `15%` (dropzone dashed), `20%` (hover/active), `25%` (dropzone hover); slider track `12%` |

---

## 2. Spacing, Radius & Motion Scale (8pt Grid)

- **Spacing**: `xs: 4px`, `sm: 8px`, `md: 12px`, `lg: 16px`, `xl: 24px`, `2xl: 32px`
- **Layout Widths**: `dock-width: 288px`, `modal-width: 640px`
- **Border Radius**: `sm: 4px` (badges, active tab), `DEFAULT: 8px` (inputs, dropzone, preset buttons, code box), `md: 12px`, `lg: 16px` (control dock, modal), `full: 9999px` (top bar, pills, icon buttons, primary CTAs, slider track/thumb)
- **Transitions**:
  - `state-change`: `100ms ease-out` (buttons, tabs, slider thumb hover scale `1.15`, active press `scale-[0.98]`)
  - `surface-enter`: `180ms cubic-bezier(0.2, 0, 0, 1)` (dock/modal enter)
  - `surface-exit`: `120ms cubic-bezier(0.3, 0, 1, 1)` (dock/modal exit)

---

## 3. Typography

- **UI Sans**: `"Inter", sans-serif` (`headline`, `title`, `body`, `label`)
  - `headline-md`: `18px / 24px`, `-0.2px`, `600`
  - `title-sm`: `14px / 20px`, `-0.1px`, `500`
  - `body-md`: `13px / 18px`, `0px`, `400`
  - `body-sm`: `12px / 16px`, `0px`, `400`
  - `label-md`: `12px / 16px`, `0px`, `500`
  - `label-sm`: `11px / 14px`, `0.2px`, `500`
- **Monospace**: `"JetBrains Mono", monospace` (`tabular-nums` on all numeric readouts)
  - `mono-md`: `12px / 18px`, `0px`, `400` (code preview, text seed input)
  - `mono-sm`: `11px / 16px`, `0px`, `500` (version badge, slider values, file pill, FPS/dot telemetry, export size)

---

## 4. Component Layouts & States

### 4.1 Floating Top Bar (`header`, `z-20`)
- **Position**: Fixed `top-lg left-lg right-lg`, `rounded-full`, `px-md md:px-lg py-sm`, frosted glass (`bg-*-dock/75 backdrop-blur-xl border border-hairline-*/10`).
- **Left**: `24px` circular dot-grid emblem + `dot-field` wordmark (`title-sm`) + `v1.0` version badge (`mono-sm`, hidden on `< sm`).
- **Right**:
  - **Mobile Dock Toggle** (`md:hidden`, `32px` circle, `tune` icon, `aria-expanded`).
  - **Theme Toggle** (`32px` circle icon button, toggles `html.dark` and canvas dark/light palette).
  - **GitHub Link** (`32px` circle icon button).
  - **Reset Canvas** (`32px` circle icon button, `refresh` icon, rebuilds particle field).
  - **Export Code CTA** (solid pill `bg-mercury-silver text-on-mercury-silver` in dark; `bg-obsidian-ink text-on-obsidian-ink` in light).

### 4.2 Collapsible Control Dock (`aside`, `288px`, `z-20`)
- **Position**: Fixed `left-lg bottom-lg md:bottom-auto md:top-2xl md:mt-2xl`, `w-[288px] max-w-[calc(100vw-32px)]`, `rounded-lg p-lg gap-lg`, `bg-*-dock/85 backdrop-blur-xl border border-hairline-*/10`. Hidden by default on `< md` until toggled.
- **1. Source Switcher**: 3-column segmented `tablist` (`Image` | `Text` | `Presets`) inside `bg-*-recessed` with `4px` padding. Active tab uses `bg-obsidian-elevated` (dark) or `bg-alabaster-dock` (light) + `10%` hairline border.
- **2. Source Input Panels**:
  - **Image**: Dashed dropzone (`border-dashed border-hairline-*/15`, accepts `PNG, JPG, SVG`) + active file pill (`6px` dot + filename + size in `mono-sm`).
  - **Text**: `Typography Seed` input (`maxlength="16"`, `mono-md`).
  - **Presets**: `2x2` grid (`Sculpture Bust`, `Torus Knot`, `Orbital Rings`, `Monolith`). Active preset uses `bg-*-elevated border-hairline-*/20`.
- **3. Six Parameter Sliders**: `4px` track (`rgba(255,255,255,0.12)` / `rgba(0,0,0,0.12)`), `12px` circular thumb, `label-md` title + `mono-sm tabular-nums` readout:
  1. `Density`: `20`–`100` (step `1`, default `72%`)
  2. `Dot Size`: `0.8`–`4.0` (step `0.1`, default `1.8px`)
  3. `Contrast Threshold`: `0.10`–`0.90` (step `0.02`, default `0.42`)
  4. `Scatter Radius`: `24`–`220` (step `4`, default `96px`)
  5. `Burst Force`: `0.20`–`3.00` (step `0.05`, default `1.45`)
  6. `Spring Damping`: `0.60`–`0.96` (step `0.01`, default `0.86`)
- **4. Bottom Action Row**: `Trigger Burst` secondary button + live `60 FPS · 48,200 dots` readout (`mono-sm tabular-nums`).

### 4.3 Export Code Modal (`dialog`, `640px`, `z-30`)
- **Backdrop**: `fixed inset-0 bg-obsidian-canvas/75` (dark) or `bg-obsidian-ink/35` (light) + `backdrop-blur-sm`.
- **Card**: `max-w-[640px] rounded-lg bg-*-dock/95 backdrop-blur-xl border border-hairline-*/10`.
- **Header**: `Export Code` (`title-sm`) + `WebGL2` (`mono-sm`) + `32px` close button.
- **Body**: 2-tab segmented bar (`Standalone HTML` | `JS Module`) + scrollable `max-h-72` monochrome code preview (`bg-*-recessed`, `mono-md`).
- **Footer**: Size readout (`14.2 KB self-contained`, `mono-sm`) + `Download .html` (secondary) + `Copy Code` (solid primary pill).
