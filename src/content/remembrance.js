// Content for "The Trial of Remembrance" (game: remembrance). Kept in its own
// file because the question bank is long; src/quest.js pulls it in as the
// stage's config, so it's still server-only (answers never reach a browser
// unless the game puts them in a view).
//
// Question shape (per world, per tier: fan / hardcore / deep):
//   q        — the question. [Brackets] mark words Lethe may wash out on a
//              "damaged tome"; they're stripped before showing. Never bracket
//              the key noun.
//   answers  — all accepted spellings. Multiple choice shows answers[0].
//   wrong    — the three wrong options.
//   spoiler  — late-series spoiler (informational only).

module.exports = {
  // --- Tuning (see "How long the trial takes" in the design doc) -------------
  questionSeconds: 40, // the timer per multiple-choice stone
  // (the open 19th stone has no time limit)
  spineSeconds: 6, // inscription shown before each question; no timer then
  whisperSeconds: 5, // Grimble speaks when this much time is left
  grimbleChance: 0.75, // chance per eligible stone (he still never visits two in a row)
  grimbleMinPerRun: 2,
  grimbleFromStone: 4, // never on stones 1–3 (nor 19)
  damageChance: 0.1, // ~1 in 10 Fan + Hardcore stones lose a word or an option
  // The stones a fall sends you back to (1-based): a fall on stone 9 returns
  // you to 5.
  waystones: [1, 5, 10, 15],
  // Stones 1–6 Fan, 7–12 Hardcore, 13–18 Deep cut.
  tiers: ['fan', 'fan', 'fan', 'fan', 'fan', 'fan',
    'hardcore', 'hardcore', 'hardcore', 'hardcore', 'hardcore', 'hardcore',
    'deep', 'deep', 'deep', 'deep', 'deep', 'deep'],

  // --- Words ------------------------------------------------------------------
  // The intro from the design doc. (Lethe, Grimble, Mnemosyne and the
  // Lantern of Names are mentioned on purpose: the 19th stone asks about them.)
  intro: [
    'You leave the Hall of Echoes carrying the warm Lantern of Names, stepping into the deepest room of the Library. Before you lies Lethe, the river of forgetting, spanned by a bridge of eighteen stones—each one carved from the spine of a world you once knew in a life before this one, then drank away. The dark river is rising, its waters lapping hungrily at the lower stones.',
    'Three waystones stand high above the current like silent anchors. As you step onto the bridge, the Lantern’s steady glow pierces the gloom, though where the dark water has soaked into the pages, the ancient text has grown pale. You are not alone in the crossing: Grimble the Rhetorician has followed you into the dark. A stubborn shade who died rather than lose an argument, he lingers at your shoulder, whispering smooth, convincing falsehoods just as you search your memory for a name.',
    'Beyond the last of the eighteen stones stands a nineteenth, pale and uncarved. Past it shimmers the silver pool of Mnemosyne, where the Orphic dead once drank to reclaim everything they had lost. Step onto the first stone and speak true; the path forward belongs entirely to what you refuse to let go.',
  ],
  rememberedGreeting: '“This one you knew. Do you still?”',
  finalLead: 'The nineteenth stone stands alone. No spine, no choices. Only the trial itself.',
  pool: [
    'The last stone holds. The Lantern burns steady, and the river falls silent behind you.',
    'You kneel at Mnemosyne’s pool and drink. Every world on the shelves comes back at once.',
  ],

  // Shown when the player falls. Picked in this order: Grimble trap → timeout
  // → the world's own line (half the time) → a general Mnemosyne line.
  fallLines: {
    grimble: [
      '“Told you so. Well. I told you something.”',
      '“You trusted a Rhetorician. In a trial about memory. Remarkable.”',
      '“I’d say I’m sorry, but I’d be lying. …Hm. Which means I am sorry?”',
      '“Winning an argument against you is barely a challenge.”',
    ],
    timeout: [
      '“Silence is not an answer. Wittgenstein would disagree, but he isn’t judging this trial.”',
      '“The flame went out while you were thinking. Think faster.”',
      '“You hesitated. The river never does.”',
    ],
    general: [
      '“You knew this once. Know it again.”',
      '“Close. The river doesn’t grade on close.”',
      '“Forgetting is easy. That’s the whole problem.”',
      '“The Lantern flickers. It’s embarrassed for you.”',
      '“Lethe is patient. It has all the time in the world. You don’t.”',
      '“Even Socrates said he knew nothing. He didn’t mean it like that.”',
    ],
    // After a fall in stretches 2 and 3 (a waystone other than stone 1).
    waystone: [
      '“The waystone catches you. Barely.”',
      '“The stone holds. Your dignity does not.”',
    ],
    // Failing the 19th stone: back to stone 1.
    final: [
      'The river rises without a sound. Stone by stone, the bridge goes under, and you wake on the near shore with the Lantern guttering.',
      '“Lethe took your path,” Mnemosyne says. “It could not take what you truly knew. Walk it again.”',
    ],
  },

  // Grimble, the Rhetorician, always lies. {x} = a wrong option he pushes.
  grimble: {
    onRight: [ // the player has the right answer selected
      '“Are you sure? It’s {x}.”',
      '“I’d change that if I were you. {x}.”',
      '“Hm. No. It’s {x}, obviously.”',
    ],
    onWrong: [ // the player has a wrong answer selected
      '“Yes… that’s the one.”',
      '“Oh, definitely that one.”',
      '“Lock it in. I’d bet my tongue on it.”',
    ],
    onNothing: [ // nothing selected yet
      '“It’s {x}. Trust me.”',
      '“{x}. Everyone knows that.”',
      '“Psst. {x}.”',
    ],
  },

  // --- The 19th stone: open questions about the trial itself --------------------
  final: [
    { q: 'What is the name of the river beneath you?', answers: ['Lethe', 'River Lethe'] },
    { q: 'Who followed you onto the bridge?', answers: ['Grimble', 'Rhetorician', 'Grimble the Rhetorician'] },
    { q: 'Whose pool waits beyond the last stone?', answers: ['Mnemosyne'] },
    { q: 'What have you carried across the bridge?', answers: ['Lantern of Names', 'Lantern'] },
  ],

  // --- The eighteen worlds ---------------------------------------------------------
  worlds: [
    {
      id: 'owl-house',
      name: 'The Owl House',
      spine: 'Glyphs drawn on paper; a palace built on a titan’s bones.',
      fallLine: '“Even Hooty would have gotten that one. Hoot.”',
      questions: {
        fan: [
          { q: 'What is the name of Emperor Belos’s plan to [drain] all magic from the [Boiling] Isles?', answers: ['Day of Unity'], wrong: ['Night of Eclipse', 'Coven Ascension', 'Titan’s Return'] },
          { q: 'What is the name of Hunter’s [cardinal] palisman?', answers: ['Flapjack'], wrong: ['Stringbean', 'Owlbert', 'Clover'] },
        ],
        hardcore: [
          { q: 'What is the name of Eda and [Lilith’s] mother?', answers: ['Gwendolyn Clawthorne', 'Gwendolyn'], wrong: ['Evelyn Clawthorne', 'Camila Clawthorne', 'Odalia Clawthorne'] },
          { q: 'What is Emperor Belos’s real [human] name?', answers: ['Philip Wittebane', 'Philip'], wrong: ['Caleb Wittebane', 'Jacob Hopkins', 'Hunter Wittebane'], spoiler: true },
        ],
        deep: [
          { q: 'What is the name of Luz’s hometown in Connecticut?', answers: ['Gravesfield'], wrong: ['Hollowbrook', 'Salem Falls', 'Briarwood'] },
          { q: 'Which coven is Raine Whispers the head of?', answers: ['Bard Coven', 'Bard'], wrong: ['Oracle Coven', 'Abomination Coven', 'Illusion Coven'] },
        ],
      },
    },
    {
      id: 'amphibia',
      name: 'Amphibia',
      spine: 'Three girls, one music box, a valley of frogs.',
      fallLine: '“The music box snaps shut. Back to the valley with you.”',
      questions: {
        fan: [
          { q: 'What is [King] Andrias’s surname?', answers: ['Leviathan'], wrong: ['Grime', 'Bufo', 'Valentine'] },
          { q: 'What [colour] is Marcy’s gem?', answers: ['Green'], wrong: ['Blue', 'Pink', 'Purple'] },
        ],
        hardcore: [
          { q: 'Name the [frog] and the [toad] who were young Andrias’s best friends.', answers: ['Leif and Barrel'], wrong: ['Grime and Bufo', 'Toadie and Frobo', 'Hop Pop and Sprig'] },
          { q: 'What is the name of the Plantar family’s [giant] pet snail?', answers: ['Bessie'], wrong: ['Frobo', 'Maddie', 'Domino'] },
        ],
        deep: [
          { q: 'What name is given to Marcy when she is possessed by the Core?', answers: ['Darcy'], wrong: ['Core-cy', 'Marcore', 'Dark Marcy'] },
          { q: 'What is the name of the robot that becomes Polly’s friend?', answers: ['Frobo'], wrong: ['Robo-Hop', 'Bessie', 'Toadbot'] },
        ],
      },
    },
    {
      id: 'wednesday',
      name: 'Wednesday',
      spine: 'A school for outcasts, and a girl who will not smile.',
      fallLine: '“Wednesday isn’t disappointed. She is simply staring.”',
      questions: {
        fan: [
          { q: 'What is the name of [Nevermore’s] principal in season 1?', answers: ['Larissa Weems', 'Weems'], wrong: ['Marilyn Thornhill', 'Barry Dort', 'Valerie Kinbott'] },
          { q: 'Which [Puritan] rises from the grave in the season 1 [finale]?', answers: ['Joseph Crackstone', 'Crackstone'], wrong: ['Garrett Gates', 'Gideon Gates', 'Noble Walker'] },
        ],
        hardcore: [
          { q: 'What is the name of the [detective] heroine of the novel Wednesday is [writing]?', answers: ['Viper', 'Viper De La Muerte'], wrong: ['Raven Nightshade', 'Morgana Black', 'Lucrezia Grimm'] },
          { q: 'What is Marilyn Thornhill’s [real] name?', answers: ['Laurel Gates'], wrong: ['Laurel Crackstone', 'Laura Galpin', 'Lydia Gates'], spoiler: true },
        ],
        deep: [
          { q: 'Which ancestor appears to Wednesday in her visions in season 1?', answers: ['Goody Addams', 'Goody'], wrong: ['Hester Addams', 'Morticia Frump', 'Ophelia Addams'] },
          { q: 'What is the name of Morticia’s mother, introduced in season 2?', answers: ['Hester Frump', 'Hester'], wrong: ['Goody Frump', 'Ophelia Frump', 'Grandmama Addams'] },
        ],
      },
    },
    {
      id: 'lotr',
      name: 'The Lord of the Rings',
      spine: 'Nine walkers, one burden, a long road east.',
      fallLine: '“A hobbit would have remembered. Then had second breakfast.”',
      questions: {
        fan: [
          { q: 'What is the name of Aragorn’s [reforged] sword?', answers: ['Andúril', 'Anduril'], wrong: ['Narsil', 'Sting', 'Glamdring'] },
          { q: 'What is the name of the pony Sam has to [release] outside [Moria]?', answers: ['Bill'], wrong: ['Bob', 'Fatty', 'Strider'] },
        ],
        hardcore: [
          { q: 'Which of the three [Elven] rings does Gandalf [bear]?', answers: ['Narya'], wrong: ['Nenya', 'Vilya', 'Narsil'] },
          { q: 'What is the [name] of Aragorn’s mother?', answers: ['Gilraen'], wrong: ['Gilwen', 'Idril', 'Elrondë'] },
        ],
        deep: [
          { q: 'What is the name of Tom Bombadil’s wife?', answers: ['Goldberry'], wrong: ['Lúthien', 'Melian', 'Nimrodel'] },
          { q: 'What is the name of Sam’s first child?', answers: ['Elanor'], wrong: ['Rose', 'Primula', 'Goldilocks'] },
        ],
      },
    },
    {
      id: 'shadow-slave',
      name: 'Shadow Slave',
      spine: 'A boy who cannot lie, a nightmare spell, and his own shadow.',
      fallLine: '“The Spell is not impressed. Try again, Sleeper.”',
      questions: {
        fan: [
          { q: 'What is the name of the [ruined] city on the Forgotten [Shore]?', answers: ['Dark City', 'the Dark City'], wrong: ['Sunken City', 'Ivory City', 'Ashen Citadel'] },
          { q: 'Which [Legacy] clan is Nephis the [heir] of?', answers: ['Immortal Flame'], wrong: ['Valor', 'Song', 'Changing Star'] },
        ],
        hardcore: [
          { q: 'What is the name of Sunny’s [stone] knight Shadow?', answers: ['Saint'], wrong: ['Sentinel', 'Warden', 'Paladin'] },
          { q: 'What is the [name] of Sunny’s Aspect?', answers: ['Shadow Slave'], wrong: ['Shadow Weaver', 'Shadow Puppeteer', 'Sunless Shadow'] },
        ],
        deep: [
          { q: 'Which Daemon does Sunny’s divine bloodline trace back to?', answers: ['Weaver'], wrong: ['Mirror', 'Shadow', 'Condemnation'] },
          { q: 'What are people called once they have survived their First Nightmare and entered the Dream Realm?', answers: ['Sleepers'], wrong: ['Dreamers', 'Awakened', 'Ascended'] },
        ],
      },
    },
    {
      id: 'lotm',
      name: 'Lord of the Mysteries',
      spine: 'Above the grey fog, a fool presides over a table of cards.',
      fallLine: '“Above the grey fog, someone laughs very quietly.”',
      questions: {
        fan: [
          { q: 'What is Sequence 7 of the Seer [pathway]?', answers: ['Magician'], wrong: ['Clown', 'Faceless', 'Marionettist'] },
          { q: 'What is Sequence 6 of the Seer [pathway]?', answers: ['Faceless'], wrong: ['Magician', 'Marionettist', 'Bizarro Sorcerer'] },
        ],
        hardcore: [
          { q: 'What is Sequence 5 of the Seer [pathway]?', answers: ['Marionettist'], wrong: ['Faceless', 'Bizarro Sorcerer', 'Scholar of Yore'] },
          { q: 'What is the [real] name of “The Hanged Man” in the [Tarot] Club?', answers: ['Alger Wilson'], wrong: ['Derrick Berg', 'Leonard Mitchell', 'Fors Wall'] },
        ],
        deep: [
          { q: 'Which detective alias does Klein use in Backlund?', answers: ['Sherlock Moriarty'], wrong: ['Gehrman Sparrow', 'Dwayne Dantes', 'Merlin Hermes'] },
          { q: 'Which alias does Klein use as a ruthless adventurer at sea?', answers: ['Gehrman Sparrow'], wrong: ['Sherlock Moriarty', 'Dwayne Dantes', 'Merlin Hermes'] },
        ],
      },
    },
    {
      id: 'she-ra',
      name: 'She-Ra and the Princesses of Power (2018)',
      spine: 'A sword in the woods, and a best friend on the other side of the war.',
      fallLine: '“No sword cuts through that much forgetting.”',
      questions: {
        fan: [
          { q: 'What are the names of Bow’s [two] dads?', answers: ['George and Lance'], wrong: ['Micah and Angella', 'Frank and Leo', 'Henry and Mark'] },
          { q: 'What is the name of the First Ones’ AI that [guides] Adora in the Crystal [Castle]?', answers: ['Light Hope'], wrong: ['Mara', 'Horde Prime', 'Razz'] },
        ],
        hardcore: [
          { q: 'What is the name of Entrapta’s [robot] companion?', answers: ['Emily'], wrong: ['Imp', 'Bot-Bot', 'Rogelio'] },
          { q: 'What is the [name] of Glimmer’s father?', answers: ['Micah'], wrong: ['Lance', 'Sea Hawk', 'Rogelio'] },
        ],
        deep: [
          { q: 'What was the name of the She-Ra who came before Adora?', answers: ['Mara'], wrong: ['Angella', 'Serenia', 'Light Hope'] },
          { q: 'What was Shadow Weaver’s name before she turned to dark magic?', answers: ['Light Spinner'], wrong: ['Shadow Spinner', 'Night Weaver', 'Castaspella'] },
        ],
      },
    },
    {
      id: 'inheritance',
      name: 'Inheritance Cycle',
      spine: 'A blue stone found in the mountains that was never a stone.',
      fallLine: '“Saphira would have bitten you for that.”',
      questions: {
        fan: [
          { q: 'What is the name of Galbatorix’s [black] dragon?', answers: ['Shruikan'], wrong: ['Glaedr', 'Thorn', 'Fírnen'] },
          { q: 'What is the name of Oromis’s [golden] dragon?', answers: ['Glaedr'], wrong: ['Shruikan', 'Umaroth', 'Fírnen'] },
        ],
        hardcore: [
          { q: 'What was the [name] of Vrael’s dragon?', answers: ['Umaroth'], wrong: ['Glaedr', 'Valdr', 'Shruikan'] },
          { q: 'What is the name of the werecat who travels with Angela the [herbalist]?', answers: ['Solembum'], wrong: ['Grimrr Halfpaw', 'Snowfire', 'Tornac'] },
        ],
        deep: [
          { q: 'Where were the hidden Eldunarí and dragon eggs kept on Vroengard?', answers: ['Vault of Souls'], wrong: ['Crags of Tel’naéír', 'Tronjheim', 'Ilirea Library'] },
          { q: 'What was the name of Brom’s dragon?', answers: ['Saphira'], wrong: ['Glaedr', 'Thorn', 'Umaroth'] },
        ],
      },
    },
    {
      id: 'league',
      name: 'League of Legends',
      spine: 'Three lanes, one rift, and a world with too many champions.',
      fallLine: '“Teemo has seen enough. Back to base.”',
      questions: {
        fan: [
          { q: 'Which [yordle] homeland is Teemo from?', answers: ['Bandle City'], wrong: ['Piltover', 'Ionia', 'Targon'] },
          { q: 'What is the [family] name of Garen and Lux?', answers: ['Crownguard'], wrong: ['Lightshield', 'Buvelle', 'Vayne'] },
        ],
        hardcore: [
          { q: 'In which year was League of Legends [released]?', answers: ['2009'], wrong: ['2007', '2011', '2012'] },
          { q: 'Azir was emperor of which [ancient] empire?', answers: ['Shurima'], wrong: ['Noxus', 'Icathia', 'Targon'] },
        ],
        deep: [
          { q: 'What is the name of Viego’s wife, whose death caused the Ruination?', answers: ['Isolde'], wrong: ['Kalista', 'Senna', 'Gwen'] },
          { q: 'What is the name of the Zaun bar in Arcane where Vander works?', answers: ['The Last Drop', 'Last Drop'], wrong: ['The Lanes', 'The Sump', 'The Hexgate'] },
        ],
      },
    },
    {
      id: 'one-piece',
      name: 'One Piece',
      spine: 'A straw hat, a rubber grin, and a treasure no one has seen.',
      fallLine: '“That answer wasn’t worth a single berry.”',
      questions: {
        fan: [
          { q: 'What is Sanji’s [family] name?', answers: ['Vinsmoke'], wrong: ['Charlotte', 'Donquixote', 'Gol'] },
          { q: 'On which [island] did Luffy grow up?', answers: ['Dawn Island'], wrong: ['Syrup Village', 'Wano', 'Sabaody'] },
        ],
        hardcore: [
          { q: 'What is the [true] name of Luffy’s [Devil] Fruit?', answers: ['Hito Hito no Mi, Model: Nika', 'Model Nika'], wrong: ['Gomu Gomu no Mi', 'Uo Uo no Mi, Model: Seiryu', 'Tori Tori no Mi, Model: Phoenix'] },
          { q: 'What is the name of Zoro’s [childhood] rival who died [young]?', answers: ['Kuina'], wrong: ['Tashigi', 'Koshiro', 'Kaku'] },
        ],
        deep: [
          { q: 'What was the name of Gol D. Roger’s ship?', answers: ['Oro Jackson'], wrong: ['Moby Dick', 'Red Force', 'Going Merry'] },
          { q: 'What was the name of Brook’s crew before he joined the Straw Hats?', answers: ['Rumbar Pirates'], wrong: ['Sun Pirates', 'Rocks Pirates', 'Spade Pirates'] },
        ],
      },
    },
    {
      id: 'fairy-tail',
      name: 'Fairy Tail',
      spine: 'A guild that breaks more than it saves; a son searching for a dragon.',
      fallLine: '“The guild would have thrown a table at you for that one.”',
      questions: {
        fan: [
          { q: 'Who was Fairy Tail’s first [guild] master?', answers: ['Mavis Vermillion', 'Mavis'], wrong: ['Makarov Dreyar', 'Precht Gaebolg', 'Gildarts Clive'] },
          { q: 'What does E.N.D. [stand] for?', answers: ['Etherious Natsu Dragneel'], wrong: ['Eternal Night Demon', 'Etherious Nightmare of Destruction', 'Ember Natsu Dragneel'], spoiler: true },
        ],
        hardcore: [
          { q: 'On which island is the S-Class [promotion] trial held?', answers: ['Tenrou Island', 'Tenrou'], wrong: ['Galuna Island', 'Akane Island', 'Caracole Island'] },
          { q: 'Who is Erza’s mother?', answers: ['Irene Belserion', 'Irene'], wrong: ['Ultear Milkovich', 'Brandish', 'Eileen Scarlet'], spoiler: true },
        ],
        deep: [
          { q: 'What is the name of the guild’s secret, Fairy Heart?', answers: ['Lumen Histoire'], wrong: ['Fairy Glitter', 'Fairy Law', 'Fairy Sphere'] },
          { q: 'Where was Igneel hiding during the years he was missing?', answers: ['Inside Natsu', 'inside Natsu’s body'], wrong: ['Inside the Book of E.N.D.', 'On Tenrou Island', 'In the Dragon Graveyard'] },
        ],
      },
    },
    {
      id: 'bleach',
      name: 'Bleach',
      spine: 'A borrowed blade, a black robe, and souls to ferry home.',
      fallLine: '“Your Zanpakuto refuses to speak to you.”',
      questions: {
        fan: [
          { q: 'What is the [name] of Ichigo’s Bankai?', answers: ['Tensa Zangetsu'], wrong: ['Senbonzakura Kageyoshi', 'Getsuga Tenshō', 'Sode no Shirayuki'] },
          { q: 'What is the [name] of Aizen’s Zanpakuto?', answers: ['Kyōka Suigetsu', 'Kyoka Suigetsu'], wrong: ['Zangetsu', 'Senbonzakura', 'Ryūjin Jakka'] },
        ],
        hardcore: [
          { q: 'What is the [name] of Urahara’s Zanpakuto?', answers: ['Benihime'], wrong: ['Senbonzakura', 'Ashisogi Jizō', 'Hōzukimaru'] },
          { q: 'What is the [name] of Ichigo’s mother?', answers: ['Masaki', 'Masaki Kurosaki'], wrong: ['Misaki', 'Yuzu', 'Karin'] },
        ],
        deep: [
          { q: 'Who was the first Kenpachi?', answers: ['Yachiru Unohana', 'Unohana', 'Retsu Unohana'], wrong: ['Shunsui Kyōraku', 'Genryūsai Yamamoto', 'Yachiru Kusajishi'] },
          { q: 'What is the name of Yamamoto’s Bankai?', answers: ['Zanka no Tachi'], wrong: ['Ryūjin Jakka', 'Katen Kyōkotsu', 'Kōkō Gonryō Rikyū'] },
        ],
      },
    },
    {
      id: 'kpop-demon-hunters',
      name: 'KPop Demon Hunters',
      spine: 'Three voices sing a wall against the dark.',
      fallLine: '“Off-key. The barrier flickers.”',
      questions: {
        fan: [
          { q: 'What is the name of the demon [king]?', answers: ['Gwi-Ma', 'Gwima'], wrong: ['Jinu', 'Hwang', 'Dokkaebi'] },
          { q: 'Name the blue [tiger] and the [hat-wearing] magpie.', answers: ['Derpy and Sussie'], wrong: ['Horangi and Kkachi', 'Bobby and Celine', 'Soda and Pop'] },
        ],
        hardcore: [
          { q: 'What is the name of HUNTR/X’s [mentor], a [former] hunter?', answers: ['Celine'], wrong: ['Bobby', 'Hana', 'Seo-yeon'] },
          { q: 'Which song is Rumi and Jinu’s [duet]?', answers: ['Free'], wrong: ['Golden', 'Takedown', 'What It Sounds Like'] },
        ],
        deep: [
          { q: 'Who provides Rumi’s singing voice?', answers: ['EJAE'], wrong: ['Arden Cho', 'Audrey Nuna', 'Rei Ami'] },
          { q: 'Who co-directed the film with Chris Appelhans?', answers: ['Maggie Kang'], wrong: ['Domee Shi', 'Jennifer Yuh Nelson', 'Peter Ramsey'] },
        ],
      },
    },
    {
      id: 'alita',
      name: 'Alita: Battle Angel',
      spine: 'A cyborg heart found in the scrap beneath a floating city.',
      fallLine: '“Right heart. Wrong answer.”',
      questions: {
        fan: [
          { q: 'What is the name of Alita’s [Martian] martial art?', answers: ['Panzer Kunst'], wrong: ['Mars Kunst', 'Berserker Kunst', 'Hunter Arts'] },
          { q: 'Who is the scientist in Zalem pulling the [strings], seen through others’ [eyes]?', answers: ['Nova'], wrong: ['Vector', 'Grewishka', 'Chiren'] },
        ],
        hardcore: [
          { q: 'Alita was a soldier of which [Martian] federation?', answers: ['United Republics of Mars', 'URM'], wrong: ['Martian Empire', 'Mars Federation', 'Zalem Coalition'] },
          { q: 'What is the [name] of Ido’s ex-wife?', answers: ['Chiren'], wrong: ['Gelda', 'Koyomi', 'Lydia'] },
        ],
        deep: [
          { q: 'What is the original Japanese title of the manga the film is based on?', answers: ['Gunnm', 'Ganmu'], wrong: ['Gally', 'Ganso', 'Kishiro Senki'] },
          { q: 'Who was Alita named after?', answers: ['Ido’s daughter', 'Ido’s late daughter'], wrong: ['Ido’s mother', 'Chiren’s sister', 'A Martian queen'] },
        ],
      },
    },
    {
      id: 'httyd',
      name: 'How to Train Your Dragon',
      spine: 'A Viking who would not strike the final blow.',
      fallLine: '“Toothless tilts his head. That’s a no.”',
      questions: {
        fan: [
          { q: 'What is Hiccup’s [full] name?', answers: ['Hiccup Horrendous Haddock III', 'Hiccup Horrendous Haddock the Third'], wrong: ['Hiccup Stoick Haddock II', 'Hiccup Hamish Haddock III', 'Hiccup Horrendous Hofferson I'] },
          { q: 'Who is the Night Fury [hunter] who is the villain of The [Hidden] World?', answers: ['Grimmel', 'Grimmel the Grisly'], wrong: ['Drago Bludvist', 'Viggo Grimborn', 'Alvin the Treacherous'] },
        ],
        hardcore: [
          { q: 'What is the [name] of Valka’s Stormcutter?', answers: ['Cloudjumper'], wrong: ['Skullcrusher', 'Hookfang', 'Windshear'] },
          { q: 'What [species] is the Alpha dragon in How to Train Your Dragon [2]?', answers: ['Bewilderbeast'], wrong: ['Red Death', 'Bonestormer', 'Screaming Death'] },
        ],
        deep: [
          { q: 'Who wrote the original How to Train Your Dragon books?', answers: ['Cressida Cowell'], wrong: ['Cornelia Funke', 'Christopher Paolini', 'Tui T. Sutherland'] },
          { q: 'In the books, what species is Toothless?', answers: ['Common or Garden Dragon', 'Common or Garden'], wrong: ['Night Fury', 'Monstrous Nightmare', 'Gronckle'] },
        ],
      },
    },
    {
      id: 'frozen',
      name: 'Frozen',
      spine: 'A queen whose touch turns summer into winter.',
      fallLine: '“Let it go. Then come back and get it right.”',
      questions: {
        fan: [
          { q: 'How many [older] brothers does Prince Hans have?', answers: ['12', 'twelve'], wrong: ['3', '7', '13'] },
          { q: 'What is the [water-spirit] horse Elsa tames in Frozen II called?', answers: ['Nokk', 'the Nokk'], wrong: ['Bruni', 'Gale', 'Kelpie'] },
        ],
        hardcore: [
          { q: 'What are the people of the [Enchanted] Forest called?', answers: ['Northuldra'], wrong: ['Weseltonians', 'Thornuldra', 'Earth Giants'] },
          { q: 'What is the name of the river that holds all [memories] of the past?', answers: ['Ahtohallan'], wrong: ['The Dark Sea', 'Valley of the Living Rock', 'Arenvale'] },
        ],
        deep: [
          { q: 'What is the name of Elsa and Anna’s grandfather?', answers: ['Runeard', 'King Runeard'], wrong: ['Agnarr', 'Iduna', 'Mattias'] },
          { q: 'What is the full name of Oaken’s shop?', answers: ['Wandering Oaken’s Trading Post and Sauna', 'Wandering Oaken’s Trading Post'], wrong: ['Oaken’s Big Summer Blowout', 'Oaken’s Hoo-Hoo Lodge', 'North Mountain Supply'] },
        ],
      },
    },
    {
      id: 'tangled',
      name: 'Tangled',
      spine: 'A tower, a frying pan, and a sky full of lanterns.',
      fallLine: '“Frying pan. To the head. Back to the start.”',
      questions: {
        fan: [
          { q: 'What kind of flower healed the [pregnant] queen?', answers: ['Sundrop', 'Sundrop Flower'], wrong: ['Moonstone', 'Golden Rose', 'Moonflower'] },
          { q: 'What is the name of Rapunzel’s [home] kingdom?', answers: ['Corona'], wrong: ['Arendelle', 'Saporia', 'Florin'] },
        ],
        hardcore: [
          { q: 'What are the [twin] thieves Flynn [double-crosses] called?', answers: ['Stabbington Brothers', 'the Stabbingtons'], wrong: ['Snuggly Twins', 'Dagger Brothers', 'Hookhand Brothers'] },
          { q: 'Which [storybook] hero did Eugene take his [alias] from?', answers: ['Flynnigan Rider'], wrong: ['Flynn Majesty', 'Eugene Rider', 'Captain Rider'] },
        ],
        deep: [
          { q: 'What does Hook Hand dream of becoming in “I’ve Got a Dream”?', answers: ['Concert pianist', 'pianist'], wrong: ['Mime', 'Baker', 'Florist'] },
          { q: 'Which birthday does Rapunzel turn during the film?', answers: ['18', 'eighteenth'], wrong: ['16', '17', '21'] },
        ],
      },
    },
    {
      id: 'expedition-33',
      name: 'Clair Obscur: Expedition 33',
      spine: 'Each year a number is painted, and each year an expedition sets out.',
      fallLine: '“The Paintress paints a new number. Yours.”',
      questions: {
        fan: [
          { q: 'What is the name of the [giant], friendly creature the party rides across the [continent]?', answers: ['Esquie'], wrong: ['Monoco', 'Golgra', 'François'] },
          { q: 'What is Maelle’s [true] name?', answers: ['Alicia', 'Alicia Dessendre'], wrong: ['Clea Dessendre', 'Aline Dessendre', 'Maelle Dessendre'], spoiler: true },
        ],
        hardcore: [
          { q: 'Which studio [developed] the game?', answers: ['Sandfall Interactive', 'Sandfall'], wrong: ['Don’t Nod', 'Spiders', 'Kepler Interactive'] },
          { q: 'What is Renoir’s [relationship] to Verso?', answers: ['Father'], wrong: ['Brother', 'Uncle', 'Grandfather'], spoiler: true },
        ],
        deep: [
          { q: 'Who is the Paintress?', answers: ['Aline', 'Aline Dessendre'], wrong: ['Clea', 'Alicia', 'Maelle'], spoiler: true },
          { q: 'Who composed the game’s soundtrack?', answers: ['Lorien Testard'], wrong: ['Alice Duport-Percier', 'Gustavo Santaolalla', 'Austin Wintory'] },
        ],
      },
    },
  ],
};
