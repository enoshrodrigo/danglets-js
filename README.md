# Danglets for the web

Little buddies that hang out on your web page. They hang from a thread, swing, walk around, chat with each other, get thrown around (the robot falls to pieces and puts itself back together) and hold up your reminders.

The same buddies as the [Danglets desktop app](https://danglets.enagames.site), for any web page. No images, no audio files, no dependencies: everything is drawn and played by code.

**[Try it live](https://danglets.enagames.site/web/)**: change a buddy in the playground and copy the code for it.

![Buddies on a page: one hanging over the whole page holding a reminder sign, two inside a box](docs/demo.png)

## Install

```sh
npm install danglets
```

```js
import Danglets from 'danglets';

Danglets.add('cat');
```

Or with a script tag from a CDN (it sets `window.Danglets`):

```html
<script src="https://cdn.jsdelivr.net/npm/danglets"></script>
<script>
  Danglets.add('cat');
</script>
```

Or with no code at all:

```html
<script src="https://cdn.jsdelivr.net/npm/danglets" data-buddies="cat, robot"></script>
```

## The basics

```js
// one buddy on the whole page
const cat = Danglets.add('cat');

// one inside an element, a third of the way across, small, walking around
const robot = Danglets.add({ character: 'robot', area: '#hero', x: '30%', size: 'small', behavior: 'walk' });

cat.say('Welcome! 👋');
cat.do('wave');
cat.on('poke', () => console.log('somebody clicked the cat'));
```

The page under a buddy stays usable: clicks, scrolling and text selection only go to a buddy when the pointer is right on it. On phones, dragging a buddy doesn't scroll the page; swiping anywhere else does.

## Options

| Option | What it does | Default |
| --- | --- | --- |
| `character` | `'ninja'`, `'cat'`, `'robot'`, `'monkey'`, `'spider'`, a ready-made look (`'pirate'`, `'wizard'`, `'astronaut'`, `'chef'`, `'viking'`, `'fairy'`, `'farmer'`, `'rocker'`, `'royal'`, `'hero'`, `'skater'`, `'buddy'`) or `'random'` | one the area doesn't have yet |
| `design` | a made-up character (see below) | |
| `picture` | your own picture as the buddy: a URL, or `{ src, eyes, removeBackground }` | |
| `name` | it introduces itself, and the other buddies call it that | |
| `area` | `'screen'` (the whole page), a CSS selector or an element | `'screen'` |
| `x` | where its thread hangs: px from the area's left, `'30%'`, `'left'`, `'center'`, `'right'`, `'random'` | a free spot |
| `top`, `bottom` | px to keep free at the top (a sticky header) and the bottom | `0` |
| `size` | `'small'`, `'medium'`, `'big'` or its height in px | medium (small in small areas and on phones) |
| `behavior` | `'hang'` from a thread, `'walk'` around (and climb the sides), `'stay'` in one spot | `'hang'` |
| `language` | a language added with `Danglets.addLanguage` | English |
| `lines` | what it says when clicked (`['Feed me!', 'Purr...']`), or any of its lines (same shape as a language) | |
| `hello` | its first words, or `false` for none | its own hello |
| `chatty` | says things by itself and joins chats (it always answers when clicked) | `true` |
| `muted`, `volume` | its sounds (`volume` 0..1) | `false`, `0.8` |
| `sounds` | sound files just for this buddy: `{ boing: '/boing.mp3' }` | |
| `zIndex` | stacking inside an element area | `10` |

Change anything later with `set`:

```js
cat.set({ character: 'wizard', size: 'big' }); // it climbs away and comes back as a wizard
cat.set({ x: 'left' });                        // ...or moves its thread over there
```

## Buddies

```js
const b = Danglets.add({ character: 'monkey' });

b.say('Hello!', 3);      // seconds (before it has dropped in, it waits until after its hello)
b.do('twirl');           // wave, twirl, bounce, scratch, yawn, look, kick
b.hide();                // climbs away...
b.show();                // ...and drops back in
b.remove();              // says bye and climbs away for good ({ now: true }: gone at once)

Danglets.buddies;        // every buddy
Danglets.removeAll();
```

### Several buddies

Buddies in the same area see each other: they say hello when a new one arrives, chat now and then, meet and high-five, do things together ("Dance break! 💃") and crash into each other when you throw one at another. Turn the chatting off with `Danglets.configure({ talk: false })`, or for one buddy with `chatty: false`.

### Made-up characters

```js
Danglets.add({ design: { hair: 'long', hairCol: '#c8622b', hat: 'crown', top: 'robe', topCol: '#5b3fb8', hand: 'wand' } });

// a ready-made look with your own changes
Danglets.add({ character: 'pirate', design: { hatCol: '#2b2e43' } });

// a surprise
Danglets.add({ character: 'random' });
```

`Danglets.parts` lists every part (`{ hair: [{ id, label }], hat: [...], ... }`), `Danglets.colours` the colours on offer, and `Danglets.presets` the ready-made looks, so you can build your own character maker.

### Your picture as a buddy

```js
Danglets.add({ picture: '/me.png' });
Danglets.add({ picture: { src: '/logo.png', eyes: [{ x: 0.35, y: 0.4, r: 0.08 }, { x: 0.65, y: 0.4, r: 0.08 }] } });
```

It moves by squashing, stretching and wobbling, and cracks like glass when thrown hard. A plain background is removed. The picture must come from your own site (or be served with CORS).

## Events

```js
b.on('poke', () => {});                       // clicked or tapped
b.on('grab', () => {});                       // picked up, or pulled on its thread
b.on('throw', () => {});                      // thrown so hard its thread snapped
b.on('say', ({ text }) => {});
b.on('done', ({ id, title }) => {});          // a reminder was ticked off

Danglets.on('poke', (detail, buddy) => {});   // from every buddy
```

All events: `ready`, `poke`, `grab`, `throw`, `bump`, `say`, `remind`, `done`, `due`, `menu` (right-click: the browser's own menu stays unless you listen for it), `hide`, `remove`.

## Languages

A language needs only the lines you want to change; everything else comes from English. Lists are picked from at random, so give as many lines as you like.

```js
Danglets.addLanguage('es', {
  lines: { any: ['¡Hola!', '¡Vuelve al trabajo!', '¡No me toques!'] },
  hello: { cat: '¡Miau! Ya estoy aquí.' },
  helloNamed: '¡Hola! ¡Soy {name}! 👋',
  remindSub: 'Haz clic cuando termines ✓',
});

Danglets.setLanguage('es');                       // for every buddy
Danglets.add({ character: 'robot', language: 'es' }); // or just one
Danglets.add({ character: 'cat', lines: ['Feed me tuna.', 'Purr...'] }); // one buddy's own click lines
```

Everything there is to say is in [`src/lang/en.js`](src/lang/en.js): what buddies say when clicked, shaken, thrown, dropped and woken up, the reminder lines, and the chats between buddies.

## Sounds

Every sound is made on the fly. Swap any of them for a file of your own:

```js
Danglets.setSound('boing', '/sounds/boing.mp3');         // every buddy
Danglets.setSound('chime', { src: '/ding.mp3', volume: 0.5 });
Danglets.setSound('crash', false);                        // silent
Danglets.setSound('crash', null);                         // the built-in one again

Danglets.add({ character: 'cat', sounds: { pop: '/meow.mp3' } }); // one buddy

Danglets.mute();          // all of them
Danglets.setVolume(0.5);
```

Sounds: `thwip` (shooting a thread), `boing` (grabbed, bumped), `pop` (poked), `zip` (climbing away), `snap` (thread snaps), `thud` (landing hard), `chime` (a reminder), `crash` (the robot falling apart), `shatter` (a picture breaking), `clink`, `whirr`, `powerUp` (the robot putting itself together).

Browsers allow sound only after the visitor has clicked, tapped or typed on the page, so buddies stay quiet until then.

## Reminders

A buddy drops a little, says "Psst!" and holds up a sign. Clicking the sign ticks it off.

```js
b.remind('Drink some water');                                       // right now
b.remind({ text: 'Stretch', in: 20 });                              // in 20 minutes
b.remind({ text: 'Water', every: 45 });                             // every 45 minutes
b.remind({ text: 'Stand-up', at: '09:30', repeat: 'weekdays' });    // also 'daily', 'weekends', ['mon', 'thu']
b.remind({ text: 'Launch!', at: new Date('2027-01-15T10:00') });

const r = Danglets.remind({ text: 'Lunch', at: '12:30', icon: '🍽️', onDone: () => console.log('eaten') });
r.next;      // when it comes next
r.cancel();
```

`Danglets.remind` uses the first buddy on the page. Reminders work while the page is open; nothing is saved between visits. In a background tab, browsers may hold timers back, so a reminder can be up to a minute late there.

While the page is hidden, a reminder also shows as a notification if the visitor allowed them. Ask from a click:

```js
button.onclick = () => Danglets.askToNotify(); // 'granted', 'denied', 'default' or 'unsupported'
```

Reminders are also read out by screen readers.

## Fast or slow devices

Buddies draw only as often as what they're doing needs: every frame while thrown or dragged, less often while they hang about, a few times a second asleep, and hardly at all while the page is hidden or their area is scrolled out of view. With `performance: 'auto'` (the default) they go lighter by themselves on small devices (4 cores or less, 4 GB or less, data saver on), on battery, and whenever the device starts falling behind, and go back up when it catches up.

```js
Danglets.configure({
  performance: 'auto',  // or 'smooth' (always), 'light' (always easy on the device)
  maxPixelRatio: 2,     // sharpest the canvases get
  zIndex: 2147483000,   // the whole-page layer
  talk: true,           // buddies chat with each other
});
```

Visitors who ask their system for less motion get buddies that stand in one spot (unless you set `behavior` yourself).

## With frameworks

React:

```jsx
useEffect(() => {
  const b = Danglets.add({ character: 'cat', area: ref.current });
  return () => b.remove({ now: true });
}, []);
```

Vue:

```js
onMounted(() => { buddy = Danglets.add({ character: 'cat', area: el.value }); });
onUnmounted(() => buddy.remove({ now: true }));
```

Importing on the server (Next.js, Nuxt, SvelteKit) is safe; add buddies in the browser only (in an effect or `onMounted`).

TypeScript types are included.

## Browsers

Current Chrome, Edge, Firefox and Safari, on desktop and phones. Buddies use canvas, pointer events and (for sounds) Web Audio.

## Working on it

```sh
npm run build   # dist/danglets.js (script tag), dist/danglets.mjs (import), dist/danglets.cjs (require)
npm test        # builds, then checks the API, languages, sounds and reminder times
```

Then open `demo/index.html` in a browser. The build has no dependencies.

## Credits

Developed by [Enosh Rodrigo](https://github.com/enoshrodrigo). Every character is original, cartoon-style and drawn with code.

## Licence

[MIT](LICENSE) © Enosh Rodrigo
