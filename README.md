# GLAZE

**Liquid glass. Pure JavaScript. Zero dependencies.**

GLAZE is a lightweight, framework-independent UI library featuring real-time glass refraction, optical distortion, fluid animations, and interactive components powered by WebGL2.

## Philosophy

- No React
- No TypeScript
- No Tailwind CSS
- No runtime dependencies
- No mandatory build process
- Native browser technologies
- GPU-accelerated rendering
- Compatible with existing web projects

## Technology Stack

- Vanilla JavaScript (ES Modules)
- WebGL2 / GLSL
- HTML5
- Native CSS
- Web Components
- Custom spring physics engine
- Web Animations API

## Planned Components

- Button
- Action Button
- Button Group
- Card
- Badge
- Tabs
- Switch
- Checkbox
- Radio
- Range Slider
- Dropdown
- Select
- Popover
- Dialog
- Accordion
- Search
- Toast
- Slide to Confirm
- Navigation Bar
- Dock
- Tooltip

## Rendering Engine

- Real-time refraction
- Optical distortion
- Chromatic aberration
- Dynamic reflections
- Frosted glass
- Specular highlights
- Liquid merging effects
- Spring-based animations
- Configurable glass materials
- CSS fallback for unsupported devices
- Adaptive rendering quality

## Usage

```html
<link rel="stylesheet" href="glaze.css">
<script type="module" src="glaze.js"></script>

<glaze-button>Continue</glaze-button>

<glaze-switch checked></glaze-switch>

<glaze-card>
    <h2>Hello GLAZE</h2>
    <p>Glass without frameworks.</p>
</glaze-card>
```

### Materials

Every glass element takes the same attributes:

| Attribute | Values | What it does |
| --- | --- | --- |
| `material` | `clear` · `frosted` · `tinted` | Clear bends what is behind it, frosted blurs it, tinted lays its own colour over the bend. |
| `tint` | any CSS colour | The glass's colour. |
| `tint-amount` | 0–1 | How much of the tint covers what shows through. |
| `frost` | 0–1 | Blur of what is behind (1 ≈ 12px). |
| `refract` | px | How far the rim bends the backdrop. |
| `dispersion` | 0–1 | Colour split along the bend. |
| `specular` | 0–2 | Rim light, inner shading and top reflection. |
| `bevel` | px | Depth of the rim (default: from the element's size). |
| `shadow` | 0–1 | Drop shadow strength. |
| `radius` | px | Corner radius; left out, the glass is a pill. |
| `still` | boolean | No swell under the pointer. |

### Action Button

The arrow is a separate droplet. Press it and the droplet melts into the body: a spinner while
the action runs, a check when it lands. If the action throws, the droplet splits off again.

```html
<glaze-action-button id="deploy" working-label="Deploying" done-label="Deployed"
  error-label="Failed · Retry" reset-after="2400">Deploy</glaze-action-button>

<script type="module">
  const button = document.querySelector('#deploy');
  button.action = () => fetch('/deploy', { method: 'POST' }); // stays merged until it settles
  button.addEventListener('glaze-done', () => Glaze.toast('Deployed', { kind: 'success' }));
</script>
```

| Attribute / API | What it does |
| --- | --- |
| `action` (property) | Function run on press; return a promise to stay merged until it settles. |
| `working-label` · `done-label` · `error-label` | Labels while running, after a success, after a failure. |
| `reset-after` | Ms after a success before the droplet splits off; `0` (default) stays merged. |
| `size` | `sm` · `md` · `lg`. |
| `icon` | Text in the droplet in place of the arrow. |
| `reset()` | Back to idle; a running action's result is dropped. |
| `glaze-action` · `glaze-done` · `glaze-error` | Events: before (cancelable), success, failure. |

## Try it

Serve the folder over HTTP (ES modules do not load from `file://` in every browser):

```sh
python3 -m http.server 8080
```

| Page | What it is |
| --- | --- |
| `index.html` | Landing page |
| `docs/index.html` | Every component, live |
| `playground/index.html` | Material editor with copyable markup |
| `examples/` | Basic page, form, dashboard, and a PHP page |
| `tests/index.html` | Browser checks |

`npm test` runs the physics and color checks. `npm run bundle` writes a single `dist/glaze.js` and `dist/glaze.css`. Neither step is required to use the library: pages import `glaze.js` and `glaze.css` at the project root.

## Project Structure

```
glaze/
├── src/
│   ├── core/
│   ├── renderer/
│   ├── shaders/
│   ├── physics/
│   ├── components/
│   ├── materials/
│   ├── styles/
│   └── glaze.js
├── dist/
├── examples/
├── playground/
├── docs/
├── tests/
├── README.md
└── LICENSE
```

## Compatibility

GLAZE is designed to integrate with:

- Plain HTML and JavaScript
- PHP
- HTMX
- Go web applications
- Rust web applications
- Electron
- Existing frontend frameworks

## Roadmap

### Phase 1 — Core Engine

- Port WebGL rendering
- Implement glass materials
- Develop spring physics
- Establish component architecture

### Phase 2 — UI Components

- Port original Liquid Glass components
- Implement native browser interactions
- Keyboard navigation and accessibility

### Phase 3 — Playground

- Interactive material editor
- Live shader configuration
- Component customization
- Exportable HTML and CSS

### Phase 4 — Distribution

- Standalone JavaScript bundle
- ES module distribution
- npm package
- CDN support
- Documentation and examples

## Credits

Inspired by [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) by Bilal Gürsen.

GLAZE aims to bring liquid glass interfaces to the web without framework dependencies. The glass optics in `src/shaders/glass.js` (bevel height field, rim bend, frost, rim light, inner shading, shadow, the light of a press) and the Action Button's droplet behaviour are ported from it (MIT); the shader file keeps that notice.

## License

MIT
