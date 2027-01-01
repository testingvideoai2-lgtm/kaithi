import type {
  ChapterId,
  CutsceneDefinition,
  DialogueScene,
  EndingId,
  LocalizedLine,
} from './types';

export interface CharacterBio {
  id: 'vetri' | 'selvi' | 'murugesan' | 'durai' | 'kayal';
  name: string;
  tamilName: string;
  role: string;
  tamilRole: string;
  bio: string;
  tamilBio: string;
  accent: string;
}

export interface ChapterMeta {
  id: ChapterId;
  title: string;
  tamilTitle: string;
  location: string;
  modeLabel: string;
  summary: string;
  objectiveEn: string;
  objectiveTa: string;
  cassetteId: number;
}

export interface CassetteMeta {
  id: number;
  chapter: ChapterId;
  title: string;
  tamilTitle: string;
  line: LocalizedLine;
}

export const SPEAKER_NAMES: Record<LocalizedLine['speakerId'], { en: string; ta: string }> = {
  vetri: { en: 'Vetri', ta: 'வெற்றி' },
  selvi: { en: 'Selvi', ta: 'செல்வி' },
  murugesan: { en: 'Murugesan', ta: 'முருகேசன்' },
  durai: { en: 'Durai', ta: 'துரை' },
  kayal: { en: "Kayal (Cassette)", ta: 'கயல் (கேஸட்)' },
  guard: { en: "Durai's Man", ta: 'துரையின் ஆள்' },
  narrator: { en: '1994 · Western Ghats', ta: '1994 · மேற்கு தொடர்ச்சி மலை' },
};

export const UI_TEXT = {
  title: 'Vidiyal · விடியல்',
  tamilTitle: 'விடியல்',
  tamilTagline: '1994',
  subtitle: 'Monsoon Hill Road · Medicine Before Sunrise',
  menu: {
    continue: 'Continue',
    newGame: 'New Game',
    chapters: 'Chapters',
    characters: 'Characters',
    settings: 'Settings',
    howToPlay: 'How to Play',
    credits: 'Credits',
    installGame: 'Install Game',
    installIos: 'Add to Home Screen',
    updateAvailable: 'Update available',
    offlineReady: 'Offline ready',
    back: 'Back',
    close: 'Close',
    play: 'Play',
    resume: 'Resume',
    restartCheckpoint: 'Restart Checkpoint',
    mainMenu: 'Main Menu',
    skipCutscene: 'Skip',
    next: 'Next',
    nextChapter: 'Next Chapter',
    retry: 'Try Again',
    playAgain: 'Play Again',
    pauseTitle: 'Paused',
    gameOverTitle: 'Journey Halted',
    chapterComplete: 'Chapter Complete',
    cassetteFound: 'Cassette Recovered',
    replayCassette: 'Listen to Tape',
    iosTitle: 'Install on iPhone / iPad',
    iosStep1: 'Tap the Share icon at the bottom of Safari.',
    iosStep2: 'Scroll down and tap "Add to Home Screen".',
    iosStep3: 'Tap "Add" in the top corner to play offline anytime.',
    offlineBadge: 'Offline',
  },
  hud: {
    fuel: 'Fuel',
    hull: 'Lorry',
    medicine: 'Medicine',
    trust: 'Trust',
    dawn: 'Sunrise',
    kmh: 'km/h',
    alert: 'Seen',
    hidden: 'Hidden',
    duraiBehind: 'Durai behind',
    crouch: 'Crouch',
    stand: 'Stand',
    horn: 'Horn',
    interact: 'Action',
    distract: 'Toss Stone',
    tape: 'Tape',
    pause: 'Pause',
    camera: 'Camera',
    camChase: 'Chase',
    camCabin: 'Cabin',
    camFps: 'FPS',
  },
  settings: {
    title: 'Settings',
    difficulty: 'Difficulty',
    easy: 'Easy',
    normal: 'Normal',
    hard: 'Hard',
    graphics: 'Graphics',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    autoDetected: 'Auto-detected',
    musicVolume: 'Music Volume',
    sfxVolume: 'Effects Volume',
    muteAudio: 'Mute All Audio',
    touchControls: 'Touch Controls',
    auto: 'Auto',
    always: 'Always',
    off: 'Off',
    tamilSubtitles: 'Show Spoken Tamil',
    invertCamera: 'Invert Camera Look',
    resetProgress: 'Erase Saved Progress',
    resetConfirm: 'Tap again to erase',
    erased: 'Progress erased',
  },
  howToPlay: {
    title: 'How to Play',
    drivingTitle: 'Driving (Chapters 2 & 5)',
    drivingBody:
      'Steer around fallen trees, floodwater, barrels, and falling boulders. Collect amber fuel cans to stay moving and use your horn to clear stray obstacles and warn Durai.',
    onFootTitle: 'On Foot (Chapters 1, 3, 4 & 6)',
    onFootBody:
      'Walk with WASD or Left Stick. Press E / Action near highlighted crates, people, switches, and bridge winches. In Chapter 4, crouch behind crates and toss stones to draw guards away without hurting anyone.',
    controls: [
      { label: 'Move / Steer', keys: 'WASD / Arrow Keys / Left Stick' },
      { label: 'Action / Interact / Handbrake', keys: 'E / Space / A button' },
      { label: 'Sprint / Crouch (Stealth)', keys: 'Shift / C / B button' },
      { label: 'Lorry Horn / Toss Stone', keys: 'H / F / X button' },
      { label: 'Play Kayal Cassette', keys: 'T / Y button' },
      { label: 'Camera Toggle (Chase / Cabin / FPS)', keys: 'V / Right Stick Press' },
      { label: 'Camera Look (On Foot)', keys: 'Mouse Drag / Q & Z / Right Stick' },
      { label: 'Pause / Resume', keys: 'Esc / P / Start' },
    ],
  },
  credits: {
    title: 'Credits',
    subtitle: 'An original interactive story set in 1990s Tamil Nadu.',
    rows: [
      { role: 'Concept, Story & Tamil Dialogue', value: 'Original Production — Vidiyal' },
      { role: '3D Engine & Low-Poly World', value: 'Three.js + Procedural Geometry' },
      { role: 'Music & Sound Synthesis', value: 'Web Audio API (Parai & Flute)' },
      { role: 'Tamil Typography', value: 'Noto Sans Tamil (Bundled Locally)' },
      { role: 'Offline Delivery', value: 'Progressive Web App · Cloudflare Assets' },
    ],
    note: 'All characters, dialogue, music, and scenes are original works created for this game.',
  },
  gameOverReasons: {
    damage: {
      en: 'The lorry axle gave out in the storm before reaching the hill village.',
      ta: 'மலையை அடையும் முன்பே மழையில் லாரி முறிந்து போய்விட்டது.',
    },
    fuel: {
      en: 'The diesel tank ran dry on a dark stretch of road.',
      ta: 'இருண்ட சாலையில் டீசல் தீர்ந்து வண்டி நின்று போனது.',
    },
    time: {
      en: 'Sunrise broke over the ridge before the medicine arrived.',
      ta: 'மருந்து சேரும் முன்பே மலை மேல் விடிந்துவிட்டது.',
    },
    caught: {
      en: "Durai's men locked down the blockade. Try slipping past quietly.",
      ta: 'துரையின் ஆட்கள் மறித்து விட்டார்கள். சத்தமில்லாமல் கடந்து போங்க.',
    },
    medicine: {
      en: 'Too many medicine crates were damaged in the crossing.',
      ta: 'பயணத்தில் நிறைய மருந்துப் பெட்டிகள் சேதமாகிவிட்டன.',
    },
  },
};

export const CHARACTERS: CharacterBio[] = [
  {
    id: 'vetri',
    name: 'Vetri',
    tamilName: 'வெற்றி',
    role: 'Lorry Driver',
    tamilRole: 'லாரி ஓட்டுநர்',
    bio: 'Quiet, stubborn, and haunted by the years he spent away on night highways instead of beside his daughter Kayal. Tonight he carries more than crates up the ghat road.',
    tamilBio:
      'அமைதியானவர், பிடிவாதக்காரர். மகள் கயல் வளரும் போது அருகில் இல்லாத குற்றவுணர்வு அவர் மனதில் உள்ளது.',
    accent: '#f59e0b',
  },
  {
    id: 'selvi',
    name: 'Selvi',
    tamilName: 'செல்வி',
    role: 'Hill Clinic Nurse',
    tamilRole: 'மலை மருத்துவமனை செவிலியர்',
    bio: 'Sharp-eyed and relentless. She rides shotgun through the storm guarding the fever medicine that sixty families in the flooded village are waiting for.',
    tamilBio:
      'கூர்மையான பார்வையும் துணிச்சலும் கொண்டவர். வெள்ளத்தில் சிக்கிய கிராமத்திற்கு மருந்து சேர்ப்பதில் உறுதியாக இருக்கிறார்.',
    accent: '#38bdf8',
  },
  {
    id: 'murugesan',
    name: 'Murugesan',
    tamilName: 'முருகேசன்',
    role: 'Tea-Stall Owner',
    tamilRole: 'டீக்கடை உரிமையாளர்',
    bio: 'Sixty-eight winters on the highway have taught him every culvert, mud shortcut, and landslide scar before the weather bureau calls it.',
    tamilBio:
      'இந்த நெடுஞ்சாலையின் ஒவ்வொரு குறுக்கு வழியும், மழைக் கால ஆபத்தும் இவருக்கு அத்துப்படி.',
    accent: '#fbbf24',
  },
  {
    id: 'durai',
    name: 'Durai',
    tamilName: 'துரை',
    role: 'Hoarder & Broker',
    tamilRole: 'பதுக்கல்காரர்',
    bio: 'A local contractor who closed the road after the flood so he can buy up or seize the emergency stock and sell it at ten times the price.',
    tamilBio:
      'வெள்ளத்தை பயன்படுத்தி மருந்தை கைப்பற்றி அதிக விலைக்கு விற்க சதி செய்யும் வியாபாரி.',
    accent: '#ef4444',
  },
  {
    id: 'kayal',
    name: 'Kayal',
    tamilName: 'கயல்',
    role: "Vetri's Daughter (Voice Notes)",
    tamilRole: 'வெற்றியின் மகள் (கேஸட் குரல்)',
    bio: 'Ten years old, speaking onto a worn yellow cassette tape she tucked inside Vetri’s glovebox. She only asked him not to miss her morning school function.',
    tamilBio:
      'பத்து வயது மகள். காலையில் பள்ளியில் நடக்கும் விழாவிற்கு அப்பா வர வேண்டும் என்று கேஸட்டில் பேசி வைத்திருக்கிறாள்.',
    accent: '#fde68a',
  },
];

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 1,
    title: 'The Depot',
    tamilTitle: 'கிடங்கு',
    location: 'Pollachi Foothills Depot',
    modeLabel: 'On Foot · Tutorial',
    summary: 'Load the three emergency medicine crates onto the lorry before the rain worsens.',
    objectiveEn: 'Pick up and load 3 medicine crates onto the lorry',
    objectiveTa: 'மூன்று மருந்துப் பெட்டிகளையும் லாரியில் ஏற்றுங்கள்',
    cassetteId: 1,
  },
  {
    id: 2,
    title: 'Highway Rain',
    tamilTitle: 'மழை நெடுஞ்சாலை',
    location: 'State Highway 44',
    modeLabel: 'Driving',
    summary: 'Push through monsoon rain, dodge road hazards, and gather fuel before reaching the tea stall.',
    objectiveEn: 'Drive to Murugesan’s Tea Stall — avoid hazards & grab fuel',
    objectiveTa: 'முருகேசன் டீக்கடைக்கு வண்டியை ஓட்டுங்கள்',
    cassetteId: 2,
  },
  {
    id: 3,
    title: 'Tea Stall',
    tamilTitle: 'டீக்கடை',
    location: 'Karumathur Junction',
    modeLabel: 'On Foot · Choices',
    summary: 'Speak with Murugesan and Selvi, repair the radiator fan, and choose how to treat the villagers.',
    objectiveEn: 'Repair the lorry and talk to Murugesan & Selvi',
    objectiveTa: 'வண்டியை சரி செய்து முருகேசனிடம் பேசுங்கள்',
    cassetteId: 3,
  },
  {
    id: 4,
    title: 'The Blockade',
    tamilTitle: 'சாலை மறிப்பு',
    location: 'Valparai Checkpost',
    modeLabel: 'On Foot · Stealth',
    summary: 'Slip quietly past Durai’s torch-bearing men, distract patrols with stones, and open the gate.',
    objectiveEn: 'Reach the gate switch quietly and unlock the barrier',
    objectiveTa: 'காவலர்கள் கண்ணில் படாமல் கேட்டு சாவியை திறவுங்கள்',
    cassetteId: 4,
  },
  {
    id: 5,
    title: 'Ghat Road',
    tamilTitle: 'மலைப் பாதை',
    location: 'Hairpin Bends 1–9',
    modeLabel: 'Driving · Boss Chase',
    summary: 'Climb wet hairpin bends through falling boulders with Durai’s jeep closing in behind.',
    objectiveEn: 'Outrun Durai up the ghat road to the broken bridge',
    objectiveTa: 'துரையின் ஜீப்பிடம் மாட்டாமல் பாலத்திற்கு செல்லுங்கள்',
    cassetteId: 5,
  },
  {
    id: 6,
    title: 'Broken Bridge',
    tamilTitle: 'உடைந்த பாலம்',
    location: 'Vellimalai River Crossing',
    modeLabel: 'Timed Puzzle · Finale',
    summary: 'Crank three timber bridge winches aligned before sunrise, then cross into the dawn-lit village.',
    objectiveEn: 'Align 3 bridge winches before sunrise and cross to the village',
    objectiveTa: 'விடியும் முன் மூன்று பால விஞ்சுகளையும் இணைத்து கடந்து செல்லுங்கள்',
    cassetteId: 6,
  },
];

export const CASSETTES: CassetteMeta[] = [
  {
    id: 1,
    chapter: 1,
    title: 'Tape 1 — School Uniform',
    tamilTitle: 'டேப் 1 — பள்ளிச் சீருடை',
    line: {
      speakerId: 'kayal',
      tamil: 'அப்பா, காலையில நீல ரிப்பன் கட்டிக்கிட்டு பாடுவேன். கடைசி வரிசையிலாவது நில்லுங்க.',
      english: "Appa, I'll tie the blue ribbon and sing tomorrow morning. Stand even in the back row.",
    },
  },
  {
    id: 2,
    chapter: 2,
    title: 'Tape 2 — Two Tickets',
    tamilTitle: 'டேப் 2 — ரெண்டு டிக்கெட்',
    line: {
      speakerId: 'kayal',
      tamil: 'நீங்க வரும்போது மழை பெய்யுதா? வண்டி ஸ்லோவா ஓட்டுங்கப்பா, நான் தூங்கல.',
      english: "Is it raining where you're driving? Go slow, Appa... I'm still awake waiting.",
    },
  },
  {
    id: 3,
    chapter: 3,
    title: 'Tape 3 — The Whistle',
    tamilTitle: 'டேப் 3 — ஊதல் சத்தம்',
    line: {
      speakerId: 'kayal',
      tamil: 'அம்மா சொன்னாங்க, நீங்க ஹாரன் அடிச்சா ஊரே கேட்குமாம். வீட்டுப் பக்கம் அடிச்சிட்டு போங்க.',
      english: 'Amma said the whole street hears your lorry horn. Blow it once when you pass our lane.',
    },
  },
  {
    id: 4,
    chapter: 4,
    title: 'Tape 4 — Red Chalk',
    tamilTitle: 'டேப் 4 — சிவப்பு சாக்பீஸ்',
    line: {
      speakerId: 'kayal',
      tamil: 'உங்க பேர் போர்டுல எழுதியிருக்கேன் அப்பா. வரலைன்னா அழ மாட்டேன்... ஆனா ரொம்ப காத்திருப்பேன்.',
      english: "I wrote your name on the slate, Appa. If you miss it I won't cry... I'll just wait.",
    },
  },
  {
    id: 5,
    chapter: 5,
    title: 'Tape 5 — Hill Song',
    tamilTitle: 'டேப் 5 — மலைப் பாட்டு',
    line: {
      speakerId: 'kayal',
      tamil: 'அப்பா, இந்த பாட்டை நானும் டீச்சரும் சேர்ந்து போட்டோம். நீங்க திரும்பி வந்ததும் பாடிக்காட்டுவேன்.',
      english: 'Teacher and I rehearsed this song together. When you come back, I will sing it for you.',
    },
  },
  {
    id: 6,
    chapter: 6,
    title: 'Tape 6 — Sunrise Promise',
    tamilTitle: 'டேப் 6 — விடியல் வாக்கு',
    line: {
      speakerId: 'kayal',
      tamil: 'விடிஞ்சிடுச்சா அப்பா? நீங்க எப்ப வந்தாலும் என் அப்பாதான். பத்திரமா வந்து சேருங்க.',
      english: 'Is the sun coming up, Appa? Whenever you reach, you are still my Appa. Come safe.',
    },
  },
];

export const CHAPTER_CUTSCENES: Record<ChapterId, { intro: CutsceneDefinition; outro: CutsceneDefinition }> = {
  1: {
    intro: {
      id: 'ch1_intro',
      theme: 'emotion',
      shots: [
        {
          fromPos: [14, 7.5, 16],
          toPos: [7.5, 3.6, 10],
          fromTarget: [0, 1.5, 0],
          toTarget: [0, 1.4, -1.5],
          fadeIn: true,
          line: {
            speakerId: 'narrator',
            tamil: 'ஆத்துல வெள்ளம் ஏறிடுச்சு. மலைக் கிராமத்துக்குப் போற கடைசி மருந்து வண்டி இதுதான்.',
            english: 'The river breached its banks. This lorry is the last medicine run up the hill.',
            duration: 4.5,
          },
        },
        {
          fromPos: [-4.5, 2.2, 6],
          toPos: [-1.8, 1.9, 3.2],
          fromTarget: [0, 1.3, 0],
          toTarget: [0.5, 1.3, -1],
          line: {
            speakerId: 'selvi',
            tamil: 'வெற்றி, காலையில கயல் பள்ளி விழா இருக்குன்னு சொன்னீங்க. இதுக்கு மேல யோசிக்க நேரமில்லை.',
            english: "Vetri, I know you promised Kayal's school morning. We have no one else left to drive.",
            duration: 4.8,
          },
        },
        {
          fromPos: [2.8, 1.9, 5.2],
          toPos: [5.5, 2.4, 7.2],
          fromTarget: [-1, 1.2, -1],
          toTarget: [0, 1.2, -3],
          line: {
            speakerId: 'vetri',
            tamil: 'பெட்டியை ஏத்துங்க செவிலியரே. விடியறதுக்குள்ள மலைக்குப் போயிடலாம்.',
            english: "Load the crates, Nurse. We'll reach the ridge before sunrise.",
            duration: 4.2,
          },
        },
      ],
    },
    outro: {
      id: 'ch1_outro',
      theme: 'drive',
      shots: [
        {
          fromPos: [5, 2.5, 8],
          toPos: [8, 3.4, 4],
          fromTarget: [0, 1.5, -1],
          toTarget: [0, 1.5, -8],
          fadeOut: true,
          line: {
            speakerId: 'selvi',
            tamil: 'மூணு பெட்டியும் பத்திரமா இருக்கு. வண்டியை எடுங்க, மழை இன்னும் கூடுது.',
            english: 'All three crates are strapped down. Pull out—the storm is thickening ahead.',
            duration: 4.2,
          },
        },
      ],
    },
  },
  2: {
    intro: {
      id: 'ch2_intro',
      theme: 'drive',
      shots: [
        {
          fromPos: [6, 3.5, 12],
          toPos: [2.5, 2.8, 9],
          fromTarget: [0, 1.4, -18],
          toTarget: [0, 1.2, -32],
          fadeIn: true,
          line: {
            speakerId: 'selvi',
            tamil: 'மரம் விழுந்திருக்கு, வெள்ளமும் ஓடுது. டீசல் அளவையும் பாத்துக்கோங்க.',
            english: 'Fallen branches and flooded dips ahead. Keep one eye on the diesel gauge.',
            duration: 4.4,
          },
        },
        {
          fromPos: [-4, 2.2, 5],
          toPos: [-1, 2.5, 7],
          fromTarget: [0, 1.4, -4],
          toTarget: [0, 1.3, -15],
          line: {
            speakerId: 'vetri',
            tamil: 'முருகேசன் அண்ணா டீக்கடை வரைக்கும் இந்த வண்டி போகும். பிடிச்சு உட்காருங்க.',
            english: "She'll hold until Murugesan's tea stall. Hold on tight.",
            duration: 3.8,
          },
        },
      ],
    },
    outro: {
      id: 'ch2_outro',
      theme: 'emotion',
      shots: [
        {
          fromPos: [-7, 2.8, 8],
          toPos: [-3.5, 2.0, 5],
          fromTarget: [0, 1.6, -2],
          toTarget: [0, 1.6, -4],
          fadeOut: true,
          line: {
            speakerId: 'vetri',
            tamil: 'குழாய் விளக்கு தெரியுது... முருகேசன் கடை வந்துடுச்சு. கொஞ்சம் நின்னு பாக்கலாம்.',
            english: "There's the tube light... Murugesan's stall. Let's check the engine here.",
            duration: 4.2,
          },
        },
      ],
    },
  },
  3: {
    intro: {
      id: 'ch3_intro',
      theme: 'emotion',
      shots: [
        {
          fromPos: [10, 4.2, 10],
          toPos: [4.5, 2.2, 5.5],
          fromTarget: [0, 1.5, -2],
          toTarget: [-1.5, 1.5, -2.5],
          fadeIn: true,
          line: {
            speakerId: 'murugesan',
            tamil: 'வாடா வெற்றி! இந்த மழையில மலையேறுறதா? முதல்ல சூடா ஒரு டீ குடி.',
            english: 'Come in, Vetri! Climbing the ghat in this downpour? Drink hot tea first.',
            duration: 4.4,
          },
        },
        {
          fromPos: [-5.5, 2.4, 5],
          toPos: [-2, 1.8, 3.8],
          fromTarget: [0, 1.4, -1],
          toTarget: [2, 1.2, 0.5],
          line: {
            speakerId: 'selvi',
            tamil: 'ரேடியேட்டர்ல புகை வருது. இந்த பக்கம் ஒரு ஸ்பேனர் இருக்குன்னு நினைக்கிறேன்.',
            english: 'Steam from the radiator. There should be a wrench kit and coolant nearby.',
            duration: 4.4,
          },
        },
      ],
    },
    outro: {
      id: 'ch3_outro',
      theme: 'drive',
      shots: [
        {
          fromPos: [5, 2.4, 6],
          toPos: [1.5, 3.0, 9],
          fromTarget: [-1, 1.5, -2],
          toTarget: [0, 1.4, -10],
          fadeOut: true,
          line: {
            speakerId: 'murugesan',
            tamil: 'மேல செக்போஸ்ட்ல துரை ஆட்கள் நிக்கிறாங்க. வண்டி வேண்டாம், நடந்து போய் கேட்டு திற.',
            english: "Durai's men have sealed the checkpost. Leave the engine low and slip in on foot.",
            duration: 4.8,
          },
        },
      ],
    },
  },
  4: {
    intro: {
      id: 'ch4_intro',
      theme: 'chase',
      shots: [
        {
          fromPos: [10, 6.2, 12],
          toPos: [4, 4.2, 6],
          fromTarget: [0, 1.4, -12],
          toTarget: [0, 1.4, -14],
          fadeIn: true,
          line: {
            speakerId: 'durai',
            tamil: 'வெள்ளம் வடியுற வரைக்கும் ஒரு மருந்துப் பெட்டியும் மேல போகக்கூடாது!',
            english: 'Until the flood clears, not one crate of medicine goes up this hill!',
            duration: 4.4,
          },
        },
        {
          fromPos: [-4, 2.0, 10],
          toPos: [0.5, 1.8, 8.5],
          fromTarget: [0, 1.3, 0],
          toTarget: [0, 1.2, -14],
          line: {
            speakerId: 'vetri',
            tamil: 'யாரையும் அடிக்க வேண்டாம். டார்ச் ஒளியில மாட்டாம கல்லை வீசி திசை திருப்பிடலாம்.',
            english: 'No fights needed. Stay low behind crates and toss a stone to pull the torches away.',
            duration: 4.8,
          },
        },
      ],
    },
    outro: {
      id: 'ch4_outro',
      theme: 'chase',
      shots: [
        {
          fromPos: [-6, 3.0, -14],
          toPos: [-2, 2.5, -18],
          fromTarget: [0, 2.0, -22],
          toTarget: [0, 2.0, -28],
          fadeOut: true,
          line: {
            speakerId: 'selvi',
            tamil: 'கேட்டு திறந்துடுச்சு! ஏறுங்க வெற்றி, துரை பின்னாடியே வர்றான்!',
            english: "The gate is lifting! Climb in, Vetri—Durai's men heard the gears!",
            duration: 4.0,
          },
        },
      ],
    },
  },
  5: {
    intro: {
      id: 'ch5_intro',
      theme: 'chase',
      shots: [
        {
          fromPos: [8, 4.5, 12],
          toPos: [0, 3.4, 9],
          fromTarget: [0, 1.5, -16],
          toTarget: [0, 1.8, -28],
          fadeIn: true,
          line: {
            speakerId: 'durai',
            tamil: 'டேய் நிறுத்து! அந்த மருந்து வண்டி என் கையிலதான் கிடைக்கணும்!',
            english: "Hey, pull over! That medicine load isn't leaving my territory!",
            duration: 4.0,
          },
        },
        {
          fromPos: [-3.5, 2.2, 6],
          toPos: [-1, 2.2, 8],
          fromTarget: [0, 1.4, -5],
          toTarget: [0, 1.6, -15],
          line: {
            speakerId: 'selvi',
            tamil: 'மலையில பாறை உருளுது! கொண்டை ஊசி வளைவுல பார்த்து ஓட்டுங்க!',
            english: 'Boulders rolling down the cliff! Take the hairpin bends clean and stay ahead!',
            duration: 4.4,
          },
        },
      ],
    },
    outro: {
      id: 'ch5_outro',
      theme: 'emotion',
      shots: [
        {
          fromPos: [6, 3.8, 10],
          toPos: [2, 3.2, 4],
          fromTarget: [0, 1.5, -14],
          toTarget: [0, 1.2, -18],
          fadeOut: true,
          line: {
            speakerId: 'vetri',
            tamil: 'பாலத்துப் பலகை அடிச்சுக்கிட்டுப் போயிருக்கு. விடியறதுக்குள்ள மூணு விஞ்சையும் இணைக்கணும்.',
            english: "The river swept the bridge planks loose. We align all three winches before dawn.",
            duration: 4.6,
          },
        },
      ],
    },
  },
  6: {
    intro: {
      id: 'ch6_intro',
      theme: 'emotion',
      shots: [
        {
          fromPos: [12, 6.0, 12],
          toPos: [5, 3.2, 6],
          fromTarget: [0, 1.5, -8],
          toTarget: [0, 1.8, -16],
          fadeIn: true,
          line: {
            speakerId: 'narrator',
            tamil: 'மலைக்கு அந்தப் பக்கம் முதல் சூரியக் கதிர். கிராமத்து விளக்குகள் தூரத்துல மின்னுது.',
            english: 'First light brushes the eastern ridge. Village lanterns blink across the river.',
            duration: 4.6,
          },
        },
        {
          fromPos: [-5, 2.5, 5],
          toPos: [-1.5, 2.2, 3],
          fromTarget: [0, 1.2, -8],
          toTarget: [0, 1.6, -18],
          line: {
            speakerId: 'selvi',
            tamil: 'மூணு இரும்பு விஞ்சு இருக்கு. ஒன்னு ஒன்னா திருப்புங்க, கடைசியில வண்டியை கடத்தலாம்!',
            english: 'Three iron winches along the span. Crank each one in place before the light breaks!',
            duration: 4.6,
          },
        },
      ],
    },
    outro: {
      id: 'ch6_outro',
      theme: 'ending',
      shots: [
        {
          fromPos: [-8, 3.2, -12],
          toPos: [0, 5.2, -26],
          fromTarget: [0, 1.5, -34],
          toTarget: [0, 2.2, -48],
          fadeOut: true,
          line: {
            speakerId: 'vetri',
            tamil: 'விடிஞ்சிடுச்சு செவிலியரே... மருந்து சேர்ந்துடுச்சு. இப்போ கயல் கிட்ட போகலாம்.',
            english: "Dawn is here, Nurse... the medicine made it. Now I can go home to Kayal.",
            duration: 5.0,
          },
        },
      ],
    },
  },
};

export const DIALOGUES: Record<string, DialogueScene> = {
  selvi_depot: {
    id: 'selvi_depot',
    lines: [
      {
        speakerId: 'selvi',
        tamil: 'அந்த மூணு மருந்துப் பெட்டியும் மழைல நனையாம பின்னாடி ஏத்துங்க.',
        english: 'Stack those three medicine crates under the tarp before the rain gets heavier.',
      },
    ],
  },
  murugesan_stall: {
    id: 'murugesan_stall',
    lines: [
      {
        speakerId: 'murugesan',
        tamil: 'டீயும் கொடுத்துட்டு கொஞ்சம் கஞ்சியும் வெச்சிருக்கேன் வெற்றி. வழி முழுக்க பாத்துப் போங்க. ஒரு வழிப்பயணி ஊர் போக காத்துக்கிட்டு இருக்காரு.',
        english: 'I kept hot tea and food ready. A stranded villager down the bench needs a spare blanket too—what do you want to do?',
      },
    ],
    choices: [
      {
        id: 'share_warmth',
        tamil: 'நம்ம எக்ஸ்ட்ரா தார்ப்பாயும் டீயும் கொடுங்க அண்ணா. பணம் வேண்டாம்.',
        english: 'Give him our spare tarp and tea. Refuse payment.',
        trustDelta: 22,
        timeDelta: -10,
        reply: {
          speakerId: 'murugesan',
          tamil: 'நீ நல்ல மனசுக்காரன் வெற்றி. மலை மேல இருக்கிற குறுக்குப்பாதை சாவியை எடுத்துக்கோ.',
          english: 'Good heart, Vetri. Here—take the shortcut wrench and my blessing up the ridge.',
        },
      },
      {
        id: 'hurry_kind',
        tamil: 'நேரம் இல்லை அண்ணா, ஆனா இந்த காசை வெச்சு அவருக்கு சாப்பாடு கொடுங்க.',
        english: "We can't stop long, but leave coins for his meal.",
        trustDelta: 12,
        reply: {
          speakerId: 'murugesan',
          tamil: 'போதும்ப்பா, மனுசனுக்கு மனுசன் உதவுறதுதான் பெரிய விஷயம்.',
          english: 'That is enough, son. People helping people is what keeps this road alive.',
        },
      },
      {
        id: 'push_through',
        tamil: 'என்னால நிக்க முடியாது அண்ணா, மருந்துக்கு நேரம் ஆகுது.',
        english: "I can't spare a minute—we only care about the medicine.",
        trustDelta: -12,
        timeDelta: 15,
        reply: {
          speakerId: 'murugesan',
          tamil: 'சரிப்பா, உன் கடமைய பாரு. ஆனா வேகம் மட்டும் மனசுக்கு நிம்மதி தராது.',
          english: 'Fair enough—do your duty. Just remember speed alone never buys peace.',
        },
      },
    ],
  },
  selvi_stall: {
    id: 'selvi_stall',
    lines: [
      {
        speakerId: 'selvi',
        tamil: 'வெற்றி, காலையில கயல் பள்ளி விழா பத்தி கவலையா? நாங்க உங்கள நம்பித்தான் வர்றோம்.',
        english: "Worried about missing Kayal's morning function? Should I tell you the truth about why I stayed on this run?",
      },
    ],
    choices: [
      {
        id: 'open_up',
        tamil: 'என் பொண்ணு என்கிட்ட கோவிச்சிக்க மாட்டா. அவளுக்கு நான் பண்ணுறது புரியும்.',
        english: "Tell Selvi the truth: I owe Kayal a better father.",
        trustDelta: 18,
        reply: {
          speakerId: 'selvi',
          tamil: 'நீங்க மனுசங்கள காப்பாத்தப் போறீங்கன்னு தெரிஞ்சா அவ உங்கள நினைச்சுப் பெருமைப்படுவா.',
          english: 'When she learns you saved sixty families tonight, she will be proud of her Appa.',
        },
      },
      {
        id: 'stay_silent',
        tamil: 'அதைப் பத்தி இப்போ பேச வேண்டாம் செவிலியரே. வண்டிய சரி பண்ணலாம்.',
        english: "Keep quiet: let's just fix the lorry and drive.",
        trustDelta: 0,
        reply: {
          speakerId: 'selvi',
          tamil: 'சரி... ஆனா மனசுல இருக்கறதை சுமந்துகிட்டே வண்டி ஓட்டாதீங்க.',
          english: "Alright... just don't carry that weight silently all the way up the mountain.",
        },
      },
    ],
  },
};

export const ENDINGS: Record<
  EndingId,
  {
    title: string;
    tamilTitle: string;
    subtitle: string;
    bodyEn: string;
    bodyTa: string;
    accent: string;
  }
> = {
  dawn_hero: {
    title: 'Vidiyal — The Golden Dawn',
    tamilTitle: 'விடியல் — பொன் காலை',
    subtitle: 'Medicine Saved · Hearts Won · In Time for Kayal',
    bodyEn:
      'Before the valley bells rang seven, the fever crates were stacked inside the hill clinic. Murugesan sent word by bus, and by nine o’clock Vetri stood in the back row with grease on his collar—right as Kayal finished her song and smiled straight at him.',
    bodyTa:
      'ஏழு மணிக்கு முன்பே மருந்து மருத்துவமனைக்கு சேர்ந்துவிட்டது. ஒன்பது மணிக்கு பள்ளி விழாவின் கடைசி வரிசையில் வெற்றி நின்று கொண்டிருந்தான்—கயல் பாட்டை முடித்து அவனைப் பார்த்து சிரித்தாள்.',
    accent: '#fbbf24',
  },
  bittersweet_delivery: {
    title: 'First Light Over the River',
    tamilTitle: 'ஆற்றங்கரை முதல் ஒளி',
    subtitle: 'Village Saved · Promise Kept Late',
    bodyEn:
      'The lorry rolled across the repaired planks just as orange light cracked the fog. Every family received the medicine. Vetri missed the opening song, yet arrived at the school gate holding the blue ribbon and Kayal’s worn cassette—she ran straight into his arms.',
    bodyTa:
      'ஆரஞ்சு வெயில் பனியைப் பிளக்கும் போது வண்டி கிராமத்தை அடைந்தது. முதல் பாட்டைத் தவறவிட்டாலும், நீல ரிப்பனோடு பள்ளி வாசலில் நின்ற அப்பாவை கயல் ஓடி வந்து அணைத்துக் கொண்டாள்.',
    accent: '#38bdf8',
  },
  bitter_promise: {
    title: 'A Quiet Return',
    tamilTitle: 'அமைதியான மீள் பயணம்',
    subtitle: 'Medicine Delivered · A Heavy Lesson',
    bodyEn:
      'The medicine reached the hill clinic intact despite the storm, though the hard night left scars on trust and time. Vetri washed the mud from his windshield, rewound Kayal’s tape, and drove back down the quiet ghat—determined never to be late again.',
    bodyTa:
      'மழை, இடி, மோதல்களைத் தாண்டி மருந்து சேர்ந்துவிட்டது. ஆனால் இந்த இரவு பல பாடங்களைக் கற்றுக் கொடுத்தது. கயலின் கேஸட்டை மீண்டும் சுற்றிப் போட்டுக்கொண்டு வெற்றி அமைதியாக வீடு திரும்பினான்.',
    accent: '#cbd5e1',
  },
};
