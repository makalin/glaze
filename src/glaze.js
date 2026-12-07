import { materials } from './materials/presets.js';
import { engine } from './renderer/engine.js';
import { toast } from './components/toast.js';
import './components/button.js';
import './components/action-button.js';
import './components/button-group.js';
import './components/card.js';
import './components/badge.js';
import './components/tabs.js';
import './components/switch.js';
import './components/checkbox.js';
import './components/radio.js';
import './components/range.js';
import './components/dropdown.js';
import './components/select.js';
import './components/popover.js';
import './components/dialog.js';
import './components/accordion.js';
import './components/search.js';
import './components/slide-confirm.js';
import './components/navbar.js';
import './components/dock.js';
import './components/tooltip.js';

export const Glaze = {
  version: '0.1.0',
  materials,
  get supported() {
    return engine.ok;
  },
  toast,
  refresh() {
    engine.refresh();
  },
  setQuality(level) {
    engine.setQuality(level);
  },
};

globalThis.Glaze = Glaze;
