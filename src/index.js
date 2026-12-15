/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * Little buddies that hang out on your web page.
 *
 *   Danglets.add('cat');                                      // one buddy, on the whole page
 *   Danglets.add({ character: 'robot', area: '#hero', x: '30%', size: 'small' });
 *   const kiko = Danglets.add({ character: 'pirate', name: 'Kiko' });
 *   kiko.say('Ahoy!');
 *   kiko.remind({ text: 'Stand-up meeting', at: '09:30', repeat: 'weekdays' });
 */
import { Skins } from './skins.js';
import { SOUND_NAMES, setSound, setMutedAll, setVolumeAll } from './sound.js';
import {
  Buddy, CHARACTERS, addLanguage, setLanguage, getLanguage, configure, on, off, remindAny, cancelReminders, askToNotify, removeAll, allBuddies,
} from './stage.js';

export const VERSION = '0.1.0';

export const Danglets = {
  version: VERSION,

  // ----- buddies -----
  // a character name ('cat'), or options: { character, design, picture, name, area, x, size, behavior, ... }
  // an array adds several at once (and gives back an array)
  add(options) {
    if (Array.isArray(options)) return options.map((o) => new Buddy(o));
    return new Buddy(options);
  },
  get buddies() {
    return allBuddies();
  },
  get(id) {
    return allBuddies().find((b) => b.id === id) || null;
  },
  removeAll(options) {
    removeAll(options);
  },

  // ----- what they look like -----
  characters: CHARACTERS,
  // made-up characters: the parts and colours there are, the ready-made looks, and a surprise
  parts: Skins.custom.parts,
  colours: Skins.custom.colours,
  presets: Skins.custom.presets.map((p) => ({ id: p.id, name: p.name, design: { ...p.design } })),
  randomDesign: () => Skins.custom.random(),

  // ----- what they say -----
  addLanguage,
  setLanguage,
  language: (code) => getLanguage(code),

  // ----- sounds -----
  sounds: SOUND_NAMES,
  setSound,
  mute(on = true) {
    setMutedAll(on);
  },
  setVolume(v) {
    setVolumeAll(v);
  },

  // ----- reminders -----
  remind: remindAny,
  cancelReminders,
  askToNotify,

  // ----- everything else -----
  on,
  off,
  configure,
};

export default Danglets;

// <script src="danglets.js" data-buddies="cat, robot"></script>: buddies with no code at all
if (typeof document !== 'undefined' && document.currentScript && document.currentScript.dataset) {
  const ds = document.currentScript.dataset;
  const list = (ds.buddies || ds.buddy || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const character of list) Danglets.add({ character, area: ds.area || undefined, size: ds.size || undefined, behavior: ds.behavior || undefined });
}
