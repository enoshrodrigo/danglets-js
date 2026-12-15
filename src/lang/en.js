/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * English: everything the buddies say.
 * A language of your own (Danglets.addLanguage) needs only the parts you want to change: anything
 * it leaves out is taken from here. Lists are picked from at random, so a list can be any length.
 * {name}, {a}, {b} and {time} are filled in where they appear.
 */
export const en = {
  // ----- one buddy -----
  // what it says when you click it: lines for everyone, while hanging or standing, and per character
  // (custom: made-up characters; leave it out and they use lines that fit their outfit)
  lines: {
    any: [
      'Hey!', 'Get back to work!', "Don't poke me!", 'Is it lunch yet?', 'Boop!', 'You again?',
      'Stop clicking, start working!', 'Nice cursor you got there.', 'Rude.', 'That tickles!',
    ],
    hang: ["I'm just hanging out.", "I'm not lazy, I'm hanging.", 'Blood is rushing to my head...', 'Who turned the world upside down?'],
    ground: ["I'm walking here!", 'Watch your step!', 'Nice page you got.', 'Are we there yet?', 'Got any snacks?'],
    ninja: ["You didn't see me.", 'Silent... but deadly.', 'Hiyaa!', "I'm on a secret mission.", "Ninja stuff. Don't ask."],
    cat: ['Meow?!', 'Feed me.', 'Hiss!', 'Purrr...', "Don't touch the tail.", 'I will knock your coffee over.'],
    robot: ['BEEP BOOP.', 'POKE DETECTED.', 'ERROR 404: PERSONAL SPACE NOT FOUND', 'Battery at 3%...', 'I am 100% not a virus.', 'Calculating... you are bored.'],
    monkey: ['Ooh ooh! Banana?', 'Monkey business!', 'Eee eee!', 'Got any bananas?', 'Ook!'],
    spider: ['8 legs, 0 worries.', "Don't squish me!", "I'm the friendly kind.", 'Web designer. Literally.', 'I caught a bug! ...in your code.'],
    picture: ['Say cheese! 📸', 'Picture perfect!', "I'm worth a thousand words.", 'Is this my good side?', 'Frame me! 🖼️', 'Do I look pixelated to you?'],
  },
  // hello when it drops in (custom: made-up characters; leave it out and they greet in their own way)
  hello: { ninja: 'Ninja reporting for duty!', cat: "Meow! I'm here.", robot: 'HELLO, HUMAN.', monkey: 'Ooh ooh! Hi!', spider: 'Just dropping in!', picture: 'Say cheese! 📸' },
  helloNamed: "Hi! I'm {name}! 👋",
  hi: 'Hi!',
  angry: ['OK STOP POKING ME! 😠', 'Enough!! 😤', "I'm telling your boss!", 'Poke me ONE more time...'],
  wake: ["Huh?! I'm awake!", 'Five more minutes...', "Wasn't sleeping! Just resting my eyes."],
  dizzy: ["I'm gonna be sick... 🤢", 'Everything is spinning!', '@_@'],
  whee: ['Wheeee!', 'Woohoo!', 'Yeehaw!'],
  wall: ['Oof!', 'Ouch!', 'My face!'],
  wind: ['Whoa, windy!', 'Hold on tight!', 'Brrr!'],
  snap: ['AAAAAH!', 'Nooooo!', 'Whoaaa!'],
  snapWeb: ['My web!!'], // only the spider says this one
  bump: ['Hey!', 'Ouch!', 'Watch it!', 'Oof!', 'Excuse you!'],
  bumpHard: ['Who did that?!', 'Incoming!! 😱', 'OOF! 💥', 'Not again!', 'I got hit!'],
  oops: ['Oops! 😅', 'Sorry!', 'Excuse me!', 'Beep beep!'],
  strike: ['Strike! 🎳', 'Bullseye! 🎯', 'Sorry not sorry! 😜', 'Coming through!!'],
  landed: ['Ow...', 'Who did that?!', 'I meant to do that.', 'My back...'],
  landedPoke: ['Ow!', "Hey, I'm down here!", 'Give me a sec...'],
  back: ["I'm back! 😎", 'Miss me?', "Don't do that again!", 'Ta-da!'],
  travel: ['See you over there! 👋', 'Road trip!'],
  arrive: ['Made it! 😎', 'Nice view from here.'],
  noScreen: ["There's nowhere else to go! 🤷", 'Nowhere to go...'],
  nag: ["Hey! Don't ignore me!", 'Seriously, do it!', "I'll keep hanging here..."],
  shake: {
    any: ['Whoa whoa whoa!', 'Hey! Easy!', "I'm not a snow globe!", 'What are you doing?!'],
    ninja: ['A ninja is never shaken!', 'Hiyaa— whoa!'],
    cat: ['MRRROW!', 'The claws are coming out!'],
    robot: ['WARNING: SHAKE DETECTED', 'G-G-G-GLITCHING...'],
    monkey: ['Eee! Eee! EEE!', 'My bananas!'],
    spider: ['My legs are tangling!', 'All eight legs are dizzy!'],
    picture: ['My pixels are scrambling!', "I'm getting blurry!"],
    custom: ["You'll wrinkle my outfit!", 'Careful, I am one of a kind!'],
  },
  shakeHard: ['Stooop! 😵', 'The room is spinning!', 'Put me dooown!'],
  shakeSick: ["I'm gonna be sick... 🤢", 'Bleh... 🤢', 'Why would you do that?!'],
  shakeAfter: ['Never. Do that. Again.', 'Everything is spinning... 😵', 'Wobble wobble...', 'Where am I?'],
  shakeSleepy: ['I WAS SLEEPING! 😠', "Earthquake?! Oh. It's you."],
  shakeFun: ['Again! Again!', 'Wheee, that was fun!', 'Hehe, that tickles!'],
  rideFun: ['Wheee! ✨', 'This is fun!', 'Woohoo!', 'Higher! Higher!'],
  rideFast: ['Whoa, slow down! 😮', 'Too fast!!', 'Easy, easy!', 'My stomach!'],
  walk: ['La la la ♪', 'Just taking a stroll.', 'Patrolling the page.', 'Stretching my legs!', 'Hmm hmm hmm ♪'],
  climb: ['Up I go!', 'Climbing time! 🧗', 'Parkour!'],
  top: ['Nice view from up here!', "Don't look down...", 'I can see the whole page!'],
  jump: ['Hup!', 'Wheee!', 'Ta-da! 🤸', 'Stuck the landing!'],
  slip: ['Whoa—!', 'Hey! I was climbing!', 'Lost my grip!'],
  held: ['Put me down!', 'Where are we going?', 'Wheee!', 'I can fly!'],
  mode: { hang: "Let's hang! 🕸️", walk: 'Time for a walk! 🚶', stay: "I'll stay right here. 🙂" },
  // the robot falling to pieces
  break: ['CRITICAL FAILURE! 💥', 'OW! My everything!', 'Oops. I dropped myself.', 'That was NOT in the manual!'],
  scattered: ['Uh... a little help?', 'Has anyone seen my arm?', 'Reassembling in 3... 2...', 'Magnets... activate!'],
  rebuilt: ['REBOOT COMPLETE ✓', 'All parts accounted for! 🔧', 'Good as new!', "I'm fine. Totally fine."],
  flick: ['Hey! I need that!', 'Stop kicking my parts!', 'That one is load-bearing!'],
  flickHead: ['Hey!! That is my HEAD!', 'My head is spinning. Literally.'],
  // ...and a picture, which cracks like glass
  picBreak: ['CRACK! 💥', "I'm in pieces!", 'Shattered! 😵', 'That broke me...'],
  picScattered: ['A little help here?', 'Puzzle time! 🧩', 'Pulling myself together...', 'Where did my corner go?'],
  picRebuilt: ['Picture perfect! 📸', 'All pieces back! 🧩', 'Good as new!', "I'm fine. Totally fine."],
  picFlick: ['Hey! I need that piece!', 'Stop scattering me!', "That's my good side!"],
  picFlickHead: ['Hey!! That is my FACE!', 'My face is spinning!'],
  // now and then, by itself
  idle: {
    wave: ['Hi there! 👋', 'Hello!', 'Hey you!'],
    scratch: ['Hmm...', 'What was I doing?'],
    twirl: ['Wheee~'],
    bounce: ['Boing!', 'Thwip!'],
    kick: ['La la la ♪'],
  },
  yawn: '*yaaawn*',
  alreadyHere: "I'm already here! 👋",
  noPicture: "Hmm, I couldn't open that picture. 🤔",

  // ----- reminders -----
  remind: {
    custom: {
      titles: ['⏰ Reminder!'],
      done: ['Done! ✅', 'Good job! 🎉', 'Nice one! 👍', 'Checked off! ✓'],
    },
    water: {
      titles: ['💧 Time to drink some water!', '💧 Hydration check!', '💧 Sip sip! Water break'],
      done: ['Hydrated! 💧', 'Good job! 🎉', 'Refreshing!'],
    },
    break: {
      titles: ['🧘 Break time! Stand up & stretch', '🚶 Get up and walk a bit!', '👀 Rest your eyes for a minute'],
      done: ['Feels better, right? 😌', 'Good job! 🎉', 'Back to work... slowly.'],
    },
  },
  remindCall: ['Psst!', 'Hey you!', 'Reminder time!'],
  remindSub: "Click me when you're done ✓",
  remindLate: 'Was due {time} · click me when done',
  notifyBody: 'Your reminder',

  // ----- buddies together -----
  // a script is a list of [who, line, action?]: who 0 speaks first, 1 answers; {a} is the one
  // speaking first and {b} the other. Actions: wave, twirl, bounce, scratch, yawn, look, kick.
  chats: [
    [[0, 'Hey {b}! 👋'], [1, 'Oh hi, {a}! 😄']],
    [[0, 'Nice day for hanging around!'], [1, 'Every day is! 🕸️']],
    [[0, 'Did you see that mouse pointer?'], [1, 'So fast! 🖱️'], [0, "One day I'll catch it."]],
    [[0, 'Do you think they are reading this?'], [1, 'Shh... act natural! 🤫']],
    [[0, 'What are we doing today?'], [1, 'Keeping our visitor company. 😊'], [0, 'Best job ever!']],
    [[0, 'Knock knock!'], [1, "Who's there?"], [0, 'Buddy.'], [1, 'Buddy who?'], [0, "Buddy, I'm glad you're here! 🤗"]],
    [[0, "I'm bored."], [1, 'Want to see a twirl?', 'twirl'], [0, 'Wow! 👏']],
    [[0, 'How long have we been up here?'], [1, 'Since the page opened.'], [0, 'Time flies! ⏰']],
    [[0, 'Psst, {b}...'], [1, 'What?'], [0, '...Nothing. Just saying hi! 😁']],
    [[0, 'You look great today, {b}!'], [1, 'Aww, thanks {a}! You too! 💖']],
    [[0, 'Is it snack time yet?'], [1, "It's always snack time! 🍪"]],
    [[0, 'Want to hear a secret?'], [1, 'Yes!'], [0, "I've never seen the back of this page. 🤫"]],
    [[0, 'Do you ever get dizzy up here?'], [1, 'Only when someone shakes me! 😵‍💫']],
    [[0, 'High five, {b}!'], [1, 'Up high! ✋', 'wave']],
  ],
  // about the other one's character
  about: {
    robot: [[0, 'Hey {b}, are you a real robot?'], [1, 'Beep boop. Define "real". 🤖']],
    cat: [[0, 'Here kitty kitty!'], [1, "I'm not a regular cat. I'm a hanging cat. 😼"]],
    monkey: [[0, 'Got any bananas, {b}?'], [1, 'Fresh out, sorry! 🍌']],
    spider: [[0, 'How many legs do you have again?'], [1, 'Eight. Want to count? 🕷️']],
    ninja: [[0, 'Where did you learn to hang like that?'], [1, "Ninja school. It's a secret. 🥷"]],
    picture: [[0, 'You look a bit... flat today, {b}.'], [1, "I'm a picture! That's my thing. 📸"]],
    custom: [[0, 'Nice outfit, {b}! Where did you get it?'], [1, 'Custom made. One of a kind! ✨']],
  },
  // everyone at once
  together: [
    { call: 'Everybody wave! 👋', action: 'wave', after: 'Hi there! 👋' },
    { call: 'Dance break! 💃', action: 'twirl', after: 'Woohoo! 🎉' },
    { call: 'Everybody jump! 🦘', action: 'bounce', after: 'Boing! ✨' },
    { call: 'Stretch time! 🙆', action: 'yawn', after: 'Ahh, much better.' },
  ],
  // two buddies meet
  near: [
    [[0, 'Oh, hi {b}! 👋', 'wave'], [1, 'Hey {a}! 👋', 'wave']],
    [[0, 'Excuse me, coming through!'], [1, 'After you! 😊', 'wave']],
    [[0, 'Fancy meeting you here, {b}!', 'wave'], [1, 'Small page! 😄']],
    [[0, 'High five, {b}! ✋', 'bounce'], [1, 'Yeah! ✋', 'bounce']],
    [[0, 'Psst, {b}... nice moves today.'], [1, 'Thanks! I practice a lot. 😎', 'twirl']],
  ],
  // when a buddy has a name ({b} is the named one)
  named: [
    [[0, '{b}! {b}! Look at me! 🤸', 'twirl'], [1, 'Wow, {a}! 👏']],
    [[0, '{b} is such a nice name.'], [1, 'Thanks, {a}! 😊']],
    [[0, 'Hey {b}, want to hang out?'], [1, 'Always, {a}! 🕸️']],
    [[0, '{b}, are you awake?'], [1, 'Wide awake, {a}! 👀']],
    [[0, 'Good job today, {b}!'], [1, 'You too, {a}! 🙌']],
  ],
  // you clicked one: another one comments ({b} is the one you clicked)
  pokeWatch: ['Leave {b} alone! 😄', 'Hehe, {b} is ticklish!', 'My turn next! 🙋', '{b}, are you OK?', 'Poke {b} again! 😆', 'Be nice to {b}!'],
  // one crashed into another ({a} was hit, {b} came flying)
  bumpTalk: [
    [[0, 'Hey {b}! Watch where you fly! 😠'], [1, 'Sorry {a}! Somebody threw me! 😅']],
    [[0, 'Ow! {b}, really?!'], [1, "Wasn't me! 🙈"]],
    [[0, 'What was that for, {b}?!'], [1, 'Bowling practice! 🎳'], [0, '😤']],
    [[0, 'Did you just throw yourself at me, {b}?'], [1, 'It was the mouse! 🖱️']],
    [[0, 'Rude! 😤'], [1, 'Oops, my bad! 🙏']],
  ],
  welcome: [[0, 'Hi everyone! 👋'], [1, 'Welcome, {a}! 🎉']],
  farewell: [[0, 'Bye everyone! 👋', 'wave'], [1, 'Bye {a}! See you soon! 😢']],
  worry: ['Whoa! Careful with {b}! 😮', 'Are you OK, {b}?! 😟', 'Hang in there, {b}!', 'Yikes! 😬'],
  // what the others call a buddy without a name of its own
  names: {
    ninja: 'Ninja', cat: 'Cat', robot: 'Robot', monkey: 'Monkey', spider: 'Spider', picture: 'Picture', custom: 'Buddy',
    buddy: 'Buddy', pirate: 'Pirate', wizard: 'Wizard', astronaut: 'Astronaut', chef: 'Chef', viking: 'Viking',
    fairy: 'Fairy', farmer: 'Farmer', rocker: 'Rocker', royal: 'Royal', hero: 'Hero', skater: 'Skater',
  },
};
