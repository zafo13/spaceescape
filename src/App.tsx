import React, { useEffect, useRef, useState } from 'react';
import { Heart, Star, Shield, Magnet, Trophy, Play, Volume2, VolumeX, Music } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Audio Manager ---
class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private isMuted: boolean = false;
  private isMusicMuted: boolean = false;
  private musicOsc: OscillatorNode | null = null;

  init(muted: boolean, musicMuted: boolean) {
    if (this.ctx) {
      this.setMute(muted);
      this.setMusicMute(musicMuted);
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.masterGain.connect(this.ctx.destination);
    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);

    this.setMute(muted);
    this.setMusicMute(musicMuted);
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMute(mute: boolean) {
    this.isMuted = mute;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 1, this.ctx!.currentTime, 0.1);
    }
  }

  setMusicMute(mute: boolean) {
    this.isMusicMuted = mute;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(mute ? 0 : 0.4, this.ctx.currentTime, 0.1);
      if (!mute && this.ctx.state === 'suspended') this.ctx.resume();
    }
  }

  playShoot() {
    // Shooting sound removed as per user request (too repetitive)
    return;
  }

  playExplosion(size: 'small' | 'large' = 'small') {
    if (!this.ctx || this.isMuted) return;
    const bufferSize = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(size === 'large' ? 400 : 1000, this.ctx.currentTime);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(size === 'large' ? 0.6 : 0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + (size === 'large' ? 0.5 : 0.2));
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain!);
    noise.start();
    noise.stop(this.ctx.currentTime + (size === 'large' ? 0.5 : 0.2));
  }

  playPowerUp() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [440, 554, 659, 880].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.1, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.05 + 0.1);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.1);
    });
  }

  playDamage() {
    if (!this.ctx || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(50, this.ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain!);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  playGameOver() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [392, 349, 311, 261].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.15);
      gain.gain.setValueAtTime(0.2, now + i * 0.15);
      gain.gain.linearRampToValueAtTime(0.01, now + i * 0.15 + 0.4);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + 0.4);
    });
  }

  startMusic() {
    if (!this.ctx || this.musicOsc) return;
    
    let step = 0;
    const playStep = () => {
      if (this.isMusicMuted || !this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      
      const now = this.ctx.currentTime;
      const beat = step % 16;
      
      // --- Kick Drum (Every 4 steps) ---
      if (beat % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(150, now);
        kick.frequency.exponentialRampToValueAtTime(0.01, now + 0.1);
        kickGain.gain.setValueAtTime(0.3, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        kick.connect(kickGain);
        kickGain.connect(this.musicGain!);
        kick.start(now);
        kick.stop(now + 0.1);
      }

      // --- Snare/Noise (Every 8 steps, offset) ---
      if (beat % 8 === 4) {
        const bufferSize = this.ctx.sampleRate * 0.1;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.1, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        noise.connect(noiseGain);
        noiseGain.connect(this.musicGain!);
        noise.start(now);
        noise.stop(now + 0.1);
      }

      // --- Arpeggio (Fun Arcade Melody) ---
      // C Major / A Minor vibe
      const scale = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25]; // C4 to C5
      const melody = [0, 2, 4, 7, 9, 7, 4, 2, 0, 4, 7, 11, 12, 7, 4, 0]; // Indices
      
      const arp = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arp.type = 'square'; // 8-bit feel
      
      const freq = scale[melody[beat] % scale.length];
      arp.frequency.setValueAtTime(freq, now);
      
      arpGain.gain.setValueAtTime(0.05, now);
      arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      
      arp.connect(arpGain);
      arpGain.connect(this.musicGain!);
      arp.start(now);
      arp.stop(now + 0.125);

      step++;
    };
    
    setInterval(playStep, 125); // 120 BPM, 16th notes
    this.musicOsc = {} as any;
  }
}

const audio = new AudioManager();

// --- Localization ---
type Language = 'tur' | 'eng';

const TRANSLATIONS = {
  tur: {
    title: 'UZAY KAÇIŞI',
    subtitle: 'Asteroidlerden kaç, yıldızları topla ve hayatta kal!',
    start: 'BAŞLA',
    market: 'MARKET',
    station: 'UZAY İSTASYONU',
    stationSubtitle: 'İkmal ve Geliştirme Merkezi',
    upgrades: 'Geliştirmeler',
    fleet: 'Gemi Filosu',
    hpUpgrade: 'Zırh Takviyesi (+1 Can)',
    hpUpgradeDesc: 'Geminize kalıcı bir can hücresi ekler.',
    owned: 'SAHİPSİN',
    buy: 'SATIN AL',
    select: 'SEÇ',
    selected: 'SEÇİLİ',
    restart: 'YENİDEN BAŞLAT',
    backToMission: 'GÖREVE DÖN',
    backToMenu: 'ANA MENÜ',
    gameOver: 'GÖREV BAŞARISIZ',
    signalLost: 'Sinyal Kesildi',
    score: 'SKOR',
    highScore: 'EN YÜKSEK SKOR',
    level: 'SEVİYE',
    shieldActive: 'KALKAN AKTİF',
    magnetActive: 'MIKNATIS AKTİF',
    collectStars: 'Puan Topla',
    heal: 'Can Tazele',
    getShield: 'Kalkan Al',
    getMagnet: 'Mıknatıs',
    floating: {
      bossIncoming: 'BOSS GELİYOR! ⚠️',
      bossDown: 'BOSS DOWN! 🏆',
      levelUp: 'SEVİYE',
      shield: '🛡️ KALKAN!',
      magnet: '🧲 MIKNATIS!',
      station: '🛰️ İSTASYON!'
    },
    fullscreen: 'Tam Ekran',
    fire: 'ATEŞ',
    hp: 'CAN',
    roundScore: 'BU TURDAKİ SKORUN',
    ships: {
      default: { name: 'Standart Gemi', desc: 'Güvenilir ve dengeli.' },
      wasp: { name: 'Sarı Arı', desc: 'Çok hızlı seri ateş eder.' },
      hornet: { name: 'Eşşek Arısı', desc: 'Mızrak şeklinde seri atış yapar.' },
      hydra: { name: 'Yeşil Hidra', desc: 'Üçlü saçılan atış yapar.' },
      trident: { name: 'Mavi Trident', desc: 'Üçlü düz atış yapar.' },
      titan: { name: 'Kızıl Titan', desc: 'Yüksek can ve ağır ateş.' }
    },
    patterns: {
      single: 'TEKLİ',
      rapid: 'SERİ',
      spread: 'SAÇILAN',
      triple: 'ÜÇLÜ',
      spear: 'MIZRAK'
    }
  },
  eng: {
    title: 'SPACE ESCAPE',
    subtitle: 'Dodge asteroids, collect stars and survive!',
    start: 'START',
    market: 'MARKET',
    station: 'SPACE STATION',
    stationSubtitle: 'Supply and Development Center',
    upgrades: 'Upgrades',
    fleet: 'Ship Fleet',
    hpUpgrade: 'Armor Reinforcement (+1 HP)',
    hpUpgradeDesc: 'Adds a permanent health cell to your ship.',
    owned: 'OWNED',
    buy: 'BUY',
    select: 'SELECT',
    selected: 'SELECTED',
    restart: 'RESTART',
    backToMission: 'BACK TO MISSION',
    backToMenu: 'MAIN MENU',
    gameOver: 'MISSION FAILED',
    signalLost: 'Signal Lost',
    score: 'SCORE',
    highScore: 'HIGH SCORE',
    level: 'LEVEL',
    shieldActive: 'SHIELD ACTIVE',
    magnetActive: 'MAGNET ACTIVE',
    collectStars: 'Collect Stars',
    heal: 'Heal Up',
    getShield: 'Get Shield',
    getMagnet: 'Magnet',
    floating: {
      bossIncoming: 'BOSS INCOMING! ⚠️',
      bossDown: 'BOSS DOWN! 🏆',
      levelUp: 'LEVEL',
      shield: '🛡️ SHIELD!',
      magnet: '🧲 MAGNET!',
      station: '🛰️ STATION!'
    },
    fullscreen: 'Fullscreen',
    fire: 'FIRE',
    hp: 'HP',
    roundScore: 'YOUR SCORE THIS ROUND',
    ships: {
      default: { name: 'Standard Ship', desc: 'Reliable and balanced.' },
      wasp: { name: 'Yellow Wasp', desc: 'Fires very fast rapid shots.' },
      hornet: { name: 'Hornet', desc: 'Fires rapid spear shots.' },
      hydra: { name: 'Green Hydra', desc: 'Fires triple spread shots.' },
      trident: { name: 'Blue Trident', desc: 'Fires triple straight shots.' },
      titan: { name: 'Red Titan', desc: 'High health and heavy fire.' }
    },
    patterns: {
      single: 'SINGLE',
      rapid: 'RAPID',
      spread: 'SPREAD',
      triple: 'TRIPLE',
      spear: 'SPEAR'
    }
  }
};

// --- Types ---
interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  trail: { x: number; y: number }[];
  engineFlicker: number;
  magnetActive: boolean;
  canShoot: boolean;
  lastShot: number;
  shootRate: number;
  firePattern: 'single' | 'spread' | 'rapid' | 'triple' | 'spear';
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  isEnemy: boolean;
}

interface Ufo {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  lastShot: number;
  shootRate: number;
  type: 'scout' | 'fighter' | 'boss' | 'kamikaze';
  maxHp?: number;
  color?: string;
  lastPlayerCrash?: number;
}

interface Ship {
  id: string;
  name: string;
  description: string;
  price: number;
  hp: number;
  color: string;
  shootRate: number; // ms
  firePattern: 'single' | 'spread' | 'rapid' | 'triple' | 'spear';
  shape: 'classic' | 'wasp' | 'hornet' | 'hydra' | 'trident' | 'titan';
  special?: string;
}

const SHIPS: Ship[] = [
  { id: 'default', name: 'Standart Gemi', description: 'Güvenilir ve dengeli.', price: 0, hp: 3, color: '#ddd', shootRate: 500, firePattern: 'single', shape: 'classic' },
  { id: 'wasp', name: 'Sarı Arı', description: 'Çok hızlı seri ateş eder.', price: 50, hp: 3, color: '#ff0', shootRate: 150, firePattern: 'rapid', shape: 'wasp' },
  { id: 'hornet', name: 'Eşşek Arısı', description: 'Mızrak şeklinde seri atış yapar.', price: 150, hp: 3, color: '#f80', shootRate: 150, firePattern: 'spear', shape: 'hornet' },
  { id: 'hydra', name: 'Yeşil Hidra', description: 'Üçlü saçılan atış yapar.', price: 100, hp: 4, color: '#4f4', shootRate: 600, firePattern: 'spread', shape: 'hydra' },
  { id: 'trident', name: 'Mavi Trident', description: 'Üçlü düz atış yapar.', price: 100, hp: 3, color: '#0af', shootRate: 400, firePattern: 'triple', shape: 'trident' },
  { id: 'titan', name: 'Kızıl Titan', description: 'Yüksek can ve ağır ateş.', price: 100, hp: 6, color: '#f44', shootRate: 700, firePattern: 'spread', shape: 'titan' },
];

const getScoreNeededForLevel = (lvl: number): number => {
  if (lvl <= 1) return 0;
  return 1000 * (lvl - 1) + 250 * lvl * (lvl - 1);
};

interface Asteroid {
  x: number;
  y: number;
  size: number;
  speed: number;
  rotation: number;
  rotSpeed: number;
  vertices: { angle: number; r: number }[];
  craters: { x: number; y: number; r: number }[];
  type: 'normal' | 'fast' | 'big' | 'golden';
  wobble: number;
  wobbleSpeed: number;
}

interface Collectible {
  x: number;
  y: number;
  size: number;
  speed: number;
  type: 'star' | 'health' | 'shield' | 'magnet' | 'station';
  glow: number;
  angle: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  color: string;
  size: number;
}

interface Explosion {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  vy: number;
  isLevelUp?: boolean;
}

const W = 360;
const H = 640;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameOver' | 'market'>('start');
  const [score, setScore] = useState(0);
  const [stars, setStars] = useState(() => Number(localStorage.getItem('uzayKacisStars')) || 0);
  const [hp, setHp] = useState(3);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem('uzayKacisHS')) || 0);
  const [level, setLevel] = useState(1);
  const [shieldActive, setShieldActive] = useState(false);
  const [magnetActive, setMagnetActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // Persistent-ish state for the current run
  const [ownedShips, setOwnedShips] = useState<string[]>(['default']);
  const [lang, setLang] = useState<Language>('eng');
  const [currentShipId, setCurrentShipId] = useState('default');
  const [maxHpBonus, setMaxHpBonus] = useState(0);

  const currentShip = SHIPS.find(s => s.id === currentShipId) || SHIPS[0];
  const t = TRANSLATIONS[lang];

  // Game refs for mutable state to avoid re-renders during loop
  const gameRefs = useRef({
    player: { x: W / 2, y: H - 80, w: 40, h: 40, trail: [], engineFlicker: 0, magnetActive: false, canShoot: true, lastShot: 0, shootRate: 500, firePattern: 'single' } as Player,
    asteroids: [] as Asteroid[],
    bullets: [] as Bullet[],
    ufos: [] as Ufo[],
    collectibles: [] as Collectible[],
    particles: [] as Particle[],
    explosions: [] as Explosion[],
    floatingTexts: [] as FloatingText[],
    bgStars: [] as { x: number; y: number; speed: number; size: number; brightness: number }[],
    bgNebulae: [] as { x: number; y: number; size: number; color: string; speed: number }[],
    mouseX: W / 2,
    mouseY: H - 80,
    screenShake: 0,
    damageFlash: 0,
    combo: 0,
    comboTimer: 0,
    score: 0,
    stars: Number(localStorage.getItem('uzayKacisStars')) || 0,
    hp: 3,
    level: 1,
    shield: false,
    shieldTimer: 0,
    magnet: false,
    nextStationScore: 1000,
    lastUiUpdate: 0,
    bossActive: false,
    pendingBosses: 0,
    bossSpawnCooldown: undefined as number | undefined,
  });

  useEffect(() => {
    // Initialize background stars
    const stars = [];
    for (let i = 0; i < 80; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: 0.5 + Math.random() * 2,
        size: Math.random() * 2,
        brightness: Math.random(),
      });
    }
    gameRefs.current.bgStars = stars;
    gameRefs.current.bgNebulae = []; // No nebula
  }, []);

  const spawnAsteroid = () => {
    const refs = gameRefs.current;
    const difficulty = 1 + (refs.level - 1) * 0.25;
    const size = 20 + Math.random() * 35;
    const typeRand = Math.random();
    const type: 'normal' | 'fast' | 'big' | 'golden' = 
      typeRand < 0.12 ? 'fast' : 
      (typeRand < 0.22 ? 'big' : 
      (typeRand < 0.28 ? 'golden' : 'normal'));
    
    const a: Asteroid = {
      x: Math.random() * (W - 40) + 20,
      y: -size,
      size: type === 'big' ? size * 1.5 : size,
      speed: type === 'fast' 
        ? (3 + difficulty * 0.8) 
        : (type === 'golden' ? (2 + difficulty * 0.6) : (1.5 + difficulty * 0.5 + Math.random() * 1.5)),
      rotation: 0,
      rotSpeed: (Math.random() - 0.5) * 0.1,
      vertices: [],
      craters: [],
      type,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: (Math.random() - 0.5) * 0.03,
    };

    const points = 7 + Math.floor(Math.random() * 5);
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const r = a.size * (0.7 + Math.random() * 0.3);
      a.vertices.push({ angle, r });
    }

    const craterCount = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < craterCount; i++) {
      a.craters.push({
        x: (Math.random() - 0.5) * a.size * 0.8,
        y: (Math.random() - 0.5) * a.size * 0.8,
        r: 3 + Math.random() * (a.size * 0.2)
      });
    }
    refs.asteroids.push(a);
  };

  const spawnUfo = (isBoss = false) => {
    const refs = gameRefs.current;
    if (refs.bossActive && !isBoss) return; // Don't spawn small UFOs during boss

    const kamikazeChance = Math.min(0.15, 0.05 + refs.level * 0.01);
    const type: 'scout' | 'fighter' | 'boss' | 'kamikaze' = isBoss ? 'boss' : (Math.random() < kamikazeChance ? 'kamikaze' : (Math.random() < 0.3 ? 'fighter' : 'scout'));
    
    // Boss difficulty scales with level. First boss (level 3) is easier.
    const hp = isBoss ? 10 + refs.level * 7 : (type === 'kamikaze' ? 1 : (type === 'fighter' ? 3 : 1));
    const shootRate = isBoss ? Math.max(600, 1600 - refs.level * 120) : (type === 'fighter' ? 1500 : 2500);
    
    const bossColors = ['#f00', '#0f0', '#00f', '#ff0', '#f0f', '#0ff'];
    const bossColor = isBoss ? bossColors[(Math.floor(refs.level / 3) - 1) % bossColors.length] : undefined;

    const spawnX = Math.random() < 0.5 ? -40 : W + 40;
    const spawnY = isBoss ? 100 : 50 + Math.random() * 150;

    refs.ufos.push({
      x: spawnX,
      y: spawnY,
      vx: (spawnX < 0 ? 1 : -1) * (isBoss ? 1 : (type === 'kamikaze' ? 4 : 2 + Math.random() * 2)),
      vy: isBoss ? 0 : (Math.random() - 0.5) * 1,
      hp: hp,
      maxHp: hp,
      lastShot: Date.now(),
      shootRate: shootRate,
      type: type,
      color: bossColor,
    });
    
    if (isBoss) {
      refs.bossActive = true;
      addFloatingText(W / 2, H / 2, t.floating.bossIncoming, '#f00');
    }
  };

  const spawnCollectible = () => {
    const rand = Math.random();
    let type: 'star' | 'health' | 'shield' | 'magnet' | 'station' = 'star';
    if (rand < 0.08) type = 'health';
    else if (rand < 0.15) type = 'shield';
    else if (rand < 0.22) type = 'magnet';

    gameRefs.current.collectibles.push({
      x: Math.random() * (W - 40) + 20,
      y: -20,
      size: type === 'star' ? 14 : 16,
      speed: 1.5 + Math.random(),
      type,
      glow: 0,
      angle: 0,
    });
  };

  const spawnExplosion = (x: number, y: number, isGolden = false) => {
    const refs = gameRefs.current;
    refs.explosions.push({ x, y, radius: 5, maxRadius: isGolden ? 80 : 60, alpha: 1 });
    // Optimized particle count for performance
    const particleCount = isGolden ? 35 : 25; 
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = isGolden ? (3 + Math.random() * 8) : (3 + Math.random() * 6);
      const color = isGolden 
        ? `hsl(${Math.random() * 10 + 45}, 100%, ${65 + Math.random() * 35}%)` // Radiant Gold
        : `hsl(${Math.random() * 40 + 20}, 100%, ${60 + Math.random() * 40}%)`;
      refs.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: isGolden ? (0.01 + Math.random() * 0.015) : (0.015 + Math.random() * 0.02),
        color,
        size: isGolden ? 3 + Math.random() * 6 : 2 + Math.random() * 5,
      });
    }
  };

  const spawnParticles = (x: number, y: number, color: string, count: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      gameRefs.current.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * spread,
        vy: (Math.random() - 0.5) * spread,
        life: 1,
        decay: 0.02 + Math.random() * 0.03,
        color,
        size: 2 + Math.random() * 4,
      });
    }
  };

  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    const refs = gameRefs.current;
    // Cap floating texts to prevent performance issues
    if (refs.floatingTexts.length > 10) {
      refs.floatingTexts.shift();
    }
    refs.floatingTexts.push({ x, y, text, color, life: 1, vy: -2 });
  };

  const circleCollision = (x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) => {
    const dx = x1 - x2;
    const dy = y1 - y2;
    const rSum = r1 + r2;
    return (dx * dx + dy * dy) < (rSum * rSum);
  };

  const update = () => {
    const refs = gameRefs.current;
    if (gameState !== 'playing') return;

    // Player movement - Increased sensitivity for mobile
    refs.player.x += (refs.mouseX - refs.player.x) * 0.25;
    refs.player.y += (refs.mouseY - refs.player.y) * 0.25;
    refs.player.x = Math.max(20, Math.min(W - 20, refs.player.x));
    refs.player.y = Math.max(20, Math.min(H - 20, refs.player.y));

    // Shooting logic
    if (refs.player.canShoot) {
      const now = Date.now();
      if (now - refs.player.lastShot > refs.player.shootRate) {
        // Muzzle flash effect
        spawnParticles(refs.player.x, refs.player.y - 22, '#0ff', 4, 3);
        audio.playShoot();
        
        if (refs.player.firePattern === 'single') {
          refs.bullets.push({ x: refs.player.x, y: refs.player.y - 20, vx: 0, vy: -10, isEnemy: false });
        } else if (refs.player.firePattern === 'rapid') {
          refs.bullets.push({ x: refs.player.x, y: refs.player.y - 20, vx: 0, vy: -12, isEnemy: false });
        } else if (refs.player.firePattern === 'spread') {
          refs.bullets.push({ x: refs.player.x, y: refs.player.y - 20, vx: -2, vy: -9, isEnemy: false });
          refs.bullets.push({ x: refs.player.x, y: refs.player.y - 20, vx: 0, vy: -10, isEnemy: false });
          refs.bullets.push({ x: refs.player.x, y: refs.player.y - 20, vx: 2, vy: -9, isEnemy: false });
        } else if (refs.player.firePattern === 'spear') {
          for (let j = -1; j <= 1; j++) {
            refs.bullets.push({ x: refs.player.x, y: refs.player.y - 20, vx: j * 1.5, vy: -12, isEnemy: false });
          }
        } else if (refs.player.firePattern === 'triple') {
          refs.bullets.push({ x: refs.player.x - 10, y: refs.player.y - 20, vx: 0, vy: -10, isEnemy: false });
          refs.bullets.push({ x: refs.player.x, y: refs.player.y - 25, vx: 0, vy: -10, isEnemy: false });
          refs.bullets.push({ x: refs.player.x + 10, y: refs.player.y - 20, vx: 0, vy: -10, isEnemy: false });
        }
        refs.player.lastShot = now;
      }
    }

    // Bullets
    for (let i = refs.bullets.length - 1; i >= 0; i--) {
      const b = refs.bullets[i];
      b.x += b.vx;
      b.y += b.vy;
      
      if (!b.isEnemy) {
        // Collision with asteroids
        for (let j = refs.asteroids.length - 1; j >= 0; j--) {
          const a = refs.asteroids[j];
          if (circleCollision(b.x, b.y, 5, a.x, a.y, a.size * 0.8)) {
            const isGold = a.type === 'golden';
            spawnExplosion(a.x, a.y, isGold);
            audio.playExplosion('small');
            
            if (isGold) {
              // Shower of 5 to 8 shiny golden stars!
              const starCount = 5 + Math.floor(Math.random() * 4);
              for (let s = 0; s < starCount; s++) {
                refs.collectibles.push({
                  x: a.x + (Math.random() - 0.5) * 30,
                  y: a.y + (Math.random() - 0.5) * 30,
                  size: 15,
                  speed: 1.5 + Math.random() * 1.5,
                  type: 'star',
                  glow: 1,
                  angle: Math.random() * Math.PI * 2,
                });
              }
              refs.score += 200;
              addFloatingText(a.x, a.y, lang === 'tur' ? '+200 Altın! ⭐' : '+200 Golden! ⭐', '#ffd700');
            } else {
              refs.score += 20;
              addFloatingText(a.x, a.y, '+20 🎯', '#f44');
            }
            
            refs.asteroids.splice(j, 1);
            refs.bullets.splice(i, 1);
            break;
          }
        }
        if (!refs.bullets[i]) continue;

        // Collision with UFOs
        for (let j = refs.ufos.length - 1; j >= 0; j--) {
          const u = refs.ufos[j];
          if (circleCollision(b.x, b.y, 5, u.x, u.y, 20)) {
            u.hp--;
            refs.bullets.splice(i, 1);
          if (u.hp <= 0) {
            spawnExplosion(u.x, u.y);
            audio.playExplosion(u.type === 'boss' ? 'large' : 'small');
            if (u.type === 'boss') {
              refs.bossActive = false;
              refs.score += 1000;
              addFloatingText(u.x, u.y, `+1000 ${t.floating.bossDown}`, '#ff0');
              // Drop multiple items
              for(let k=0; k<3; k++) setTimeout(spawnCollectible, k*300);
            } else {
              refs.score += 150;
              addFloatingText(u.x, u.y, '+150 🛸', '#f0f');
            }
            refs.ufos.splice(j, 1);
          }
            break;
          }
        }
      } else {
        // Enemy bullet collision with player
        if (circleCollision(b.x, b.y, 5, refs.player.x, refs.player.y, 15)) {
          if (refs.shield) {
            refs.bullets.splice(i, 1);
            audio.playExplosion('small');
          } else {
            refs.hp = Math.max(0, refs.hp - 1);
            audio.playDamage();
            if (navigator.vibrate) navigator.vibrate(50);
            refs.screenShake = 15;
            refs.damageFlash = 10;
            refs.bullets.splice(i, 1);
            if (refs.hp <= 0) {
              setGameState('gameOver');
              audio.playGameOver();
            }
          }
        }
      }

      if (b.y < -50 || b.y > H + 50 || b.x < -50 || b.x > W + 50) refs.bullets.splice(i, 1);
    }

    // Spawn pending bosses if no boss is active with a 5-second graceful cooldown
    if (refs.pendingBosses > 0 && !refs.bossActive) {
      if (refs.bossSpawnCooldown === undefined) {
        refs.bossSpawnCooldown = 300; // ~5 seconds at 60 FPS
      }
      refs.bossSpawnCooldown--;
      if (refs.bossSpawnCooldown <= 0) {
        refs.pendingBosses--;
        refs.bossSpawnCooldown = undefined;
        spawnUfo(true);
      }
    } else {
      refs.bossSpawnCooldown = undefined;
    }

    // UFOs
    for (let i = refs.ufos.length - 1; i >= 0; i--) {
      const u = refs.ufos[i];
      
      if (u.type === 'kamikaze') {
        const dx = refs.player.x - u.x;
        const dy = refs.player.y - u.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const speed = 4;
        u.vx = (dx / dist) * speed;
        u.vy = (dy / dist) * speed;
      }

      u.x += u.vx;
      u.y += u.vy;
      
      if (u.x < -60 || u.x > W + 60) {
        refs.ufos.splice(i, 1);
        continue;
      }

      // UFO Shooting
      const now = Date.now();
      if (now - u.lastShot > u.shootRate && u.type !== 'kamikaze') {
        if (u.type === 'boss') {
          // Boss shoots multiple bullets
          for (let j = -1; j <= 1; j++) {
            const angle = Math.atan2(refs.player.y - u.y, refs.player.x - u.x) + j * 0.3;
            refs.bullets.push({
              x: u.x,
              y: u.y,
              vx: Math.cos(angle) * 4,
              vy: Math.sin(angle) * 4,
              isEnemy: true,
            });
          }
        } else {
          const dx = refs.player.x - u.x;
          const dy = refs.player.y - u.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          refs.bullets.push({
            x: u.x,
            y: u.y,
            vx: (dx / dist) * 4,
            vy: (dy / dist) * 4,
            isEnemy: true,
          });
        }
        u.lastShot = now;
      }

      // Boss movement logic (stay on screen)
      if (u.type === 'boss') {
        if (u.x < 100) u.vx = Math.abs(u.vx);
        if (u.x > W - 100) u.vx = -Math.abs(u.vx);
      }

      // Collision with player
      const collisionRadius = u.type === 'boss' ? 100 : 20;
      if (circleCollision(u.x, u.y, collisionRadius, refs.player.x, refs.player.y, 15)) {
        const now = Date.now();
        if (u.type === 'boss') {
          // Prevent multiple collisions on consecutive frames
          if (u.lastPlayerCrash && now - u.lastPlayerCrash < 1000) {
            // Do nothing, skip within the immunity window
          } else {
            u.lastPlayerCrash = now;
            
            if (refs.shield) {
              spawnExplosion(refs.player.x, refs.player.y);
              audio.playExplosion('small');
              // Shield absorbs the impact but loses 2 seconds (120 frames at 60 FPS) of duration
              refs.shieldTimer = Math.max(0, refs.shieldTimer - 120);
              if (refs.shieldTimer <= 0) {
                refs.shield = false;
              }
              
              // Do heavy damage to the boss instead of insta-kill
              u.hp -= 5;
              addFloatingText(u.x, u.y, lang === 'tur' ? 'BOSS CANI -5! 🛡️' : 'BOSS HP -5! 🛡️', '#ffd700');
            } else {
              // Unshielded player takes serious damage from hitting a giant boss
              refs.hp = Math.max(0, refs.hp - 2);
              audio.playDamage();
              if (navigator.vibrate) navigator.vibrate(50);
              refs.screenShake = 30;
              refs.damageFlash = 10;
              spawnExplosion(refs.player.x, refs.player.y);
              
              // Deal recoil damage to the boss too
              u.hp -= 2;
              addFloatingText(u.x, u.y, lang === 'tur' ? 'BOSS CANI -2! 💥' : 'BOSS HP -2! 💥', '#ff5555');
              
              if (refs.hp <= 0) {
                setGameState('gameOver');
                audio.playGameOver();
              }
            }

            // If Boss's HP drops to or below 0, destroy it
            if (u.hp <= 0) {
              spawnExplosion(u.x, u.y);
              audio.playExplosion('large');
              refs.bossActive = false;
              refs.score += 1000;
              addFloatingText(u.x, u.y, `+1000 ${t.floating.bossDown}`, '#ff0');
              // Drop multiple items
              for (let k = 0; k < 3; k++) setTimeout(spawnCollectible, k * 300);
              refs.ufos.splice(i, 1);
            }
          }
        } else {
          // Standard UFO collision logic (scouts, fighters, kamikazes)
          if (refs.shield) {
            spawnExplosion(u.x, u.y);
            audio.playExplosion('small');
            refs.ufos.splice(i, 1);
          } else {
            if (u.type === 'kamikaze') {
              refs.hp = Math.max(0, refs.hp - 2);
              spawnExplosion(u.x, u.y);
              refs.ufos.splice(i, 1);
            } else {
              refs.hp = Math.max(0, refs.hp - 1);
            }
            
            audio.playDamage();
            if (navigator.vibrate) navigator.vibrate(50);
            refs.screenShake = 20;
            refs.damageFlash = 10;
            spawnExplosion(u.x, u.y);
            refs.ufos.splice(i, 1);
            if (refs.hp <= 0) {
              setGameState('gameOver');
              audio.playGameOver();
            }
          }
        }
      }
    }

    // Level Up effect
    let newLevel = refs.level;
    let bossesToQueue = 0;
    while (refs.score >= getScoreNeededForLevel(newLevel + 1)) {
      newLevel++;
      if (newLevel % 3 === 0) {
        bossesToQueue++;
      }
    }

    if (newLevel > refs.level) {
      refs.level = newLevel;
      // UI update will happen in the throttled block
      addFloatingText(W / 2, H / 2, `${t.floating.levelUp} ${newLevel}! 🚀`, '#fff');
      gameRefs.current.floatingTexts[gameRefs.current.floatingTexts.length - 1].isLevelUp = true;
      refs.screenShake = 30; // Strong shake for level up
      // Bigger explosion for level up
      for(let i=0; i<3; i++) {
        spawnParticles(W / 2 + (Math.random()-0.5)*100, H / 2 + (Math.random()-0.5)*100, '#fff', 20, 15);
      }

      // Queue the pending bosses
      if (bossesToQueue > 0) {
        refs.pendingBosses = (refs.pendingBosses || 0) + bossesToQueue;
      }
    }

    // Throttled UI Updates (Every ~100ms) to prevent stuttering
    const now = Date.now();
    if (now - refs.lastUiUpdate > 100) {
      setScore(refs.score);
      setStars(refs.stars);
      setHp(refs.hp);
      setLevel(refs.level);
      refs.lastUiUpdate = now;
    }

    // Combo
    if (refs.comboTimer > 0) {
      refs.comboTimer--;
      if (refs.comboTimer <= 0) refs.combo = 0;
    }

    // Shield
    if (refs.shield) {
      refs.shieldTimer--;
      if (refs.shieldTimer <= 0) {
        refs.shield = false;
        setShieldActive(false);
      }
    }

    // Background stars
    refs.bgStars.forEach(s => {
      s.y += s.speed;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    });

    // Asteroids
    for (let i = refs.asteroids.length - 1; i >= 0; i--) {
      const a = refs.asteroids[i];
      a.y += a.speed;
      a.x += Math.sin(a.wobble) * 0.5;
      a.wobble += a.wobbleSpeed;
      a.rotation += a.rotSpeed;

      if (circleCollision(refs.player.x, refs.player.y, 15, a.x, a.y, a.size * 0.7)) {
        const isGold = a.type === 'golden';
        if (refs.shield) {
          spawnExplosion(a.x, a.y, isGold);
          audio.playExplosion('small');
          if (isGold) {
            const starCount = 3 + Math.floor(Math.random() * 3);
            for (let s = 0; s < starCount; s++) {
              refs.collectibles.push({
                x: a.x + (Math.random() - 0.5) * 20,
                y: a.y + (Math.random() - 0.5) * 20,
                size: 15,
                speed: 1.5 + Math.random() * 1.5,
                type: 'star',
                glow: 1,
                angle: Math.random() * Math.PI * 2,
              });
            }
            refs.score += 150;
            addFloatingText(a.x, a.y, lang === 'tur' ? '+150 Altın! ⭐' : '+150 Golden! ⭐', '#ffd700');
          } else {
            refs.score += 50;
            addFloatingText(a.x, a.y, '+50 💥', '#0ff');
          }
          refs.asteroids.splice(i, 1);
        } else {
          refs.hp = Math.max(0, refs.hp - 1);
          audio.playDamage();
          if (navigator.vibrate) navigator.vibrate(50); // Haptic feedback
          refs.screenShake = 15; // Trigger shake
          refs.damageFlash = 10;
          refs.magnet = false; // Magnet breaks on crash
          setMagnetActive(false);
          spawnExplosion(a.x, a.y, isGold);
          
          if (isGold) {
            // Drop a couple since it shattered
            const starCount = 2;
            for (let s = 0; s < starCount; s++) {
              refs.collectibles.push({
                x: a.x + (Math.random() - 0.5) * 20,
                y: a.y + (Math.random() - 0.5) * 20,
                size: 15,
                speed: 1.5 + Math.random() * 1.5,
                type: 'star',
                glow: 1,
                angle: Math.random() * Math.PI * 2,
              });
            }
          }
          
          refs.asteroids.splice(i, 1);
          refs.combo = 0;
          if (refs.hp <= 0) {
            setGameState('gameOver');
            audio.playGameOver();
            if (refs.score > highScore) {
              setHighScore(refs.score);
              localStorage.setItem('uzayKacisHS', refs.score.toString());
            }
          }
        }
        continue;
      }

      if (a.y > H + a.size) refs.asteroids.splice(i, 1);
    }

    // Collectibles
    for (let i = refs.collectibles.length - 1; i >= 0; i--) {
      const c = refs.collectibles[i];
      
      // Magnet effect: Pull stars if magnet is active
      if (refs.magnet && c.type === 'star') {
        const dx = refs.player.x - c.x;
        const dy = refs.player.y - c.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const magnetRange = currentShip.special === 'wide-magnet' ? 450 : 300;
        if (dist < magnetRange) {
          c.x += (dx / dist) * 8;
          c.y += (dy / dist) * 8;
        }
      }

      c.y += c.speed;

      if (circleCollision(refs.player.x, refs.player.y, 20, c.x, c.y, c.size)) {
        audio.playPowerUp();
        if (c.type === 'star') {
          refs.combo++;
          refs.comboTimer = 120;
          const pts = 10 * refs.combo;
          refs.score += pts;
          refs.stars += 1; // Each star collectible gives 1 star currency
          addFloatingText(c.x, c.y, `+${pts} 🎯 +1 ⭐`, '#ff0');
          spawnParticles(c.x, c.y, '#ff0', 8, 4);
        } else if (c.type === 'health') {
          refs.hp = Math.min(refs.hp + 1, 10); // Cap at 10
          refs.magnet = false; // Magnet breaks on other item
          setMagnetActive(false);
          addFloatingText(c.x, c.y, '+1 ❤️', '#0f0');
          spawnParticles(c.x, c.y, '#0f0', 10, 5);
        } else if (c.type === 'shield') {
          refs.shield = true;
          refs.shieldTimer = 480;
          setShieldActive(true);
          refs.magnet = false; // Magnet breaks on other item
          setMagnetActive(false);
          addFloatingText(c.x, c.y, t.floating.shield, '#0af');
          spawnParticles(c.x, c.y, '#0af', 12, 6);
        } else if (c.type === 'magnet') {
          refs.magnet = true;
          setMagnetActive(true);
          addFloatingText(c.x, c.y, t.floating.magnet, '#f0f');
          spawnParticles(c.x, c.y, '#f0f', 12, 6);
        } else if (c.type === 'station') {
          setGameState('market');
          addFloatingText(c.x, c.y, t.floating.station, '#0af');
        }
        refs.collectibles.splice(i, 1);
        continue;
      }

      if (c.y > H + 20) refs.collectibles.splice(i, 1);
    }

    // Particles
    for (let i = refs.particles.length - 1; i >= 0; i--) {
      const p = refs.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      p.vx *= 0.98;
      p.vy *= 0.98;
      if (p.life <= 0) refs.particles.splice(i, 1);
    }

    // Explosions
    for (let i = refs.explosions.length - 1; i >= 0; i--) {
      const e = refs.explosions[i];
      e.radius += 3;
      e.alpha -= 0.04;
      if (e.alpha <= 0) refs.explosions.splice(i, 1);
    }

    // Floating texts
    if (refs.floatingTexts.length > 8) {
      refs.floatingTexts.splice(0, refs.floatingTexts.length - 8);
    }
    for (let i = refs.floatingTexts.length - 1; i >= 0; i--) {
      const ft = refs.floatingTexts[i];
      ft.y += ft.vy;
      ft.life -= 0.02;
      if (ft.life <= 0) refs.floatingTexts.splice(i, 1);
    }

    // Particles cap
    if (refs.particles.length > 100) {
      refs.particles.splice(0, refs.particles.length - 100);
    }

    // Screen shake decay
    if (refs.screenShake > 0) refs.screenShake *= 0.9;

    // Damage flash decay
    if (refs.damageFlash > 0) refs.damageFlash--;

    // Engine particles
    if (Math.random() < 0.4) {
      refs.particles.push({
        x: refs.player.x + (Math.random() - 0.5) * 10,
        y: refs.player.y + 15,
        vx: (Math.random() - 0.5) * 1,
        vy: 2 + Math.random() * 2,
        life: 0.6,
        decay: 0.04,
        color: currentShip.color,
        size: 2 + Math.random() * 2
      });
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const refs = gameRefs.current;
    ctx.clearRect(0, 0, W, H);

    // Damage Flash
    if (refs.damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 0, 0, ${refs.damageFlash * 0.04})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    if (refs.screenShake > 1) {
      ctx.translate(
        (Math.random() - 0.5) * refs.screenShake,
        (Math.random() - 0.5) * refs.screenShake
      );
    }

    // Background
    ctx.fillStyle = '#050515';
    ctx.fillRect(0, 0, W, H);

    // Background stars
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    refs.bgStars.forEach(s => {
      ctx.fillRect(s.x, s.y, s.size, s.size + s.speed); // Streak effect
    });

    // Explosions
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    refs.explosions.forEach(e => {
      // Optimized Explosion: Simple circles with alpha
      ctx.fillStyle = `rgba(255, 255, 255, ${e.alpha * 0.8})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 150, 0, ${e.alpha * 0.4})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Collectibles
    refs.collectibles.forEach(c => {
      ctx.save();
      ctx.translate(c.x, c.y);
      c.angle += 0.05;
      c.glow += 0.08;

      if (c.type === 'star') {
        // Star Glow (Optimized: Simple circle)
        ctx.fillStyle = 'rgba(255, 255, 0, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff0';
        drawStar(ctx, 0, 0, 5, c.size, c.size * 0.5, c.angle);
        ctx.fill();
        
        // Sparkle
        if (Math.random() < 0.1) {
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (c.type === 'health') {
        // Health Glow (Optimized)
        ctx.fillStyle = 'rgba(0, 255, 0, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `${c.size * 2}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💚', 0, 0);
        // Pulsing ring
        ctx.strokeStyle = '#0f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, c.size + Math.sin(Date.now() * 0.01) * 5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (c.type === 'shield') {
        // Shield Glow (Optimized)
        ctx.fillStyle = 'rgba(0, 170, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `${c.size * 2}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛡️', 0, 0);
        // Hexagon-ish ring
        ctx.strokeStyle = '#0af';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + Date.now() * 0.002;
          const x = Math.cos(ang) * (c.size + 5);
          const y = Math.sin(ang) * (c.size + 5);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      } else if (c.type === 'magnet') {
        // Magnet Glow (Optimized)
        ctx.fillStyle = 'rgba(255, 0, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `${c.size * 2}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧲', 0, 0);
      } else if (c.type === 'station') {
        // High-tech portal effect
        const time = Date.now() * 0.005;
        
        // Portal Glow (Optimized)
        ctx.fillStyle = 'rgba(0, 170, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 40, 0, Math.PI * 2);
        ctx.fill();
        
        // Outer rings
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = `rgba(0, 170, 255, ${0.8 - i * 0.2})`;
          ctx.lineWidth = 4 - i;
          ctx.beginPath();
          const r = c.size + Math.sin(time + i) * 5 + i * 10;
          ctx.arc(0, 0, r, time * (i % 2 ? 1 : -1), time * (i % 2 ? 1 : -1) + Math.PI * 1.5);
          ctx.stroke();
        }
        
        ctx.font = `${c.size}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛰️', 0, 0);
      }
      ctx.restore();
    });

    // Asteroids
    refs.asteroids.forEach(a => {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rotation);
      
      const baseColor = a.type === 'fast' ? '#d55' : (a.type === 'big' ? '#998' : (a.type === 'golden' ? '#ffb900' : '#887'));
      const strokeColor = a.type === 'fast' ? '#faa' : (a.type === 'golden' ? '#fff078' : '#bbb');
      
      if (a.type === 'fast') {
        // Fast Asteroid Glow
        const fastGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, a.size * 1.5);
        fastGrad.addColorStop(0, 'rgba(255, 100, 100, 0.3)');
        fastGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = fastGrad;
        ctx.beginPath();
        ctx.arc(0, 0, a.size * 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.type === 'golden') {
        // Golden Asteroid Glow
        const goldGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, a.size * 1.8);
        goldGrad.addColorStop(0, 'rgba(255, 185, 0, 0.4)');
        goldGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.arc(0, 0, a.size * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main shape (Optimized: Solid color with stroke instead of gradient)
      ctx.fillStyle = baseColor;
      
      ctx.beginPath();
      a.vertices.forEach((v, i) => {
        const x = Math.cos(v.angle) * v.r;
        const y = Math.sin(v.angle) * v.r;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();

      // Add subtle outer glow with layered strokes
      ctx.strokeStyle = a.type === 'fast' 
        ? 'rgba(255, 100, 100, 0.2)' 
        : (a.type === 'golden' ? 'rgba(255, 185, 0, 0.3)' : 'rgba(255, 255, 255, 0.1)');
      ctx.lineWidth = 4;
      ctx.stroke();

      // Main stroke for better visibility
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Craters
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      a.craters.forEach(c => {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.r, c.r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Crater highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(c.x + 1, c.y + 1, c.r, c.r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      ctx.restore();
    });

    // Partiküller
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    refs.particles.forEach(p => {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      // Optimized: Use small rects for particles instead of arcs
      ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
    });
    ctx.restore();
    ctx.globalAlpha = 1;

    // Bullets
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    refs.bullets.forEach(b => {
      const color = b.isEnemy ? '#f0f' : '#0ff';
      
      if (b.isEnemy) {
        // Enemy plasma bolts - Improved with glow
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
        // White core
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Player "Comet" style bullets
        const length = 30;
        const headSize = 5;
        
        // Tail gradient
        const grad = ctx.createLinearGradient(b.x, b.y, b.x - b.vx * 3, b.y - b.vy * 3);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');
        
        ctx.strokeStyle = grad;
        ctx.lineWidth = headSize;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 3, b.y - b.vy * 3);
        ctx.stroke();
        
        // Inner white core (shorter than tail)
        const coreGrad = ctx.createLinearGradient(b.x, b.y, b.x - b.vx * 1.5, b.y - b.vy * 1.5);
        coreGrad.addColorStop(0, '#fff');
        coreGrad.addColorStop(1, 'transparent');
        
        ctx.strokeStyle = coreGrad;
        ctx.lineWidth = headSize * 0.4;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 1.5, b.y - b.vy * 1.5);
        ctx.stroke();
        
        // Bright head
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, headSize * 0.6, 0, Math.PI * 2);
        ctx.fill();
        
        // Subtle glow around head
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, headSize * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      }
    });
    ctx.restore();

    // UFOs
    refs.ufos.forEach(u => {
      ctx.save();
      ctx.translate(u.x, u.y);
      const color = u.color || (u.type === 'boss' ? '#f00' : (u.type === 'kamikaze' ? '#ff4500' : (u.type === 'fighter' ? '#f0f' : '#0ff')));
      
      // Radiant Aura (Optimized)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraColor = u.color ? `${u.color}26` : (u.type === 'boss' ? 'rgba(255,0,0,0.15)' : (u.type === 'kamikaze' ? 'rgba(255,69,0,0.15)' : (u.type === 'fighter' ? 'rgba(255,0,255,0.15)' : 'rgba(0,255,255,0.15)')));
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.arc(0, 0, 55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      
      if (u.type === 'boss') {
        // Boss: Massive Mothership
        const scale = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 40 * scale, 15 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Glowing parts
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + Date.now() * 0.002;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 30 * scale, Math.sin(ang) * 10 * scale, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        
        // Boss Health Bar
        if (u.maxHp) {
          const barW = 100;
          const barH = 6;
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(-barW / 2, -50, barW, barH);
          ctx.fillStyle = '#f00';
          ctx.fillRect(-barW / 2, -50, barW * (u.hp / u.maxHp), barH);
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1;
          ctx.strokeRect(-barW / 2, -50, barW, barH);
        }
      } else if (u.type === 'kamikaze') {
        // Kamikaze: Diamond/Spike Shape
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        
        // Glowing Core
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.type === 'fighter') {
        // Fighter: Aggressive "X" or "V" shape
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(20, 15);
        ctx.lineTo(8, 10);
        ctx.lineTo(0, 20);
        ctx.lineTo(-8, 10);
        ctx.lineTo(-20, 15);
        ctx.closePath();
        ctx.fill();
        
        // Glowing core
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Engine glow
        const flicker = Math.sin(Date.now() * 0.05) * 5;
        const engGrad = ctx.createRadialGradient(0, 15, 0, 0, 15, 10 + flicker);
        engGrad.addColorStop(0, 'rgba(255, 0, 255, 0.8)');
        engGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = engGrad;
        ctx.beginPath();
        ctx.arc(0, 15, 10 + flicker, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Scout: Sleek disc with rotating lights
        ctx.beginPath();
        ctx.ellipse(0, 0, 25, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Rotating lights
        const time = Date.now() * 0.005;
        for (let i = 0; i < 6; i++) {
          const angle = time + (i / 6) * Math.PI * 2;
          const lx = Math.cos(angle) * 20;
          const ly = Math.sin(angle) * 4;
          const size = 2 + Math.sin(angle) * 1;
          if (ly > 0) { // Only draw lights on the front half
            ctx.fillStyle = `hsl(${(time * 100 + i * 60) % 360}, 100%, 70%)`;
            ctx.beginPath();
            ctx.arc(lx, ly, size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      
      // UFO Cockpit
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(0, -4, 7, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    });

    // Player
    const p = refs.player;
    ctx.save();
    p.trail.push({ x: p.x, y: p.y + 15 });
    if (p.trail.length > 15) p.trail.shift();
    p.trail.forEach((t, i) => {
      const alpha = (i / p.trail.length) * 0.5;
      ctx.fillStyle = currentShip.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
      ctx.beginPath();
      ctx.arc(t.x, t.y, 2 + i * 0.6, 0, Math.PI * 2);
      ctx.fill();
    });

    if (refs.shield) {
      const time = Date.now() * 0.01;
      ctx.strokeStyle = `rgba(0, 200, 255, ${0.5 + Math.sin(time) * 0.2})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
      ctx.stroke();
      
      // Rotating shield rings
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const rot = time * (i === 0 ? 0.5 : (i === 1 ? -0.3 : 0.8));
        ctx.arc(p.x, p.y, 34 + i * 2, rot, rot + Math.PI * 0.5);
        ctx.stroke();
      }

      ctx.fillStyle = `rgba(0, 200, 255, 0.15)`;
      ctx.fill();
    }

    if (refs.magnet) {
      ctx.strokeStyle = `rgba(255, 0, 255, ${0.3 + Math.sin(Date.now() * 0.01) * 0.2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const magnetRange = currentShip.special === 'wide-magnet' ? 45 : 35;
      ctx.arc(p.x, p.y, magnetRange, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Engine Sparkles
    if (Math.random() < 0.5) {
      refs.particles.push({
        x: p.x + (Math.random() - 0.5) * 12,
        y: p.y + 22,
        vx: (Math.random() - 0.5) * 3,
        vy: 3 + Math.random() * 4,
        life: 1,
        decay: 0.04,
        color: '#0cf',
        size: 3 + Math.random() * 4,
      });
    }

    ctx.translate(p.x, p.y);
    p.engineFlicker += 0.4;
    const flameLen = 15 + Math.sin(p.engineFlicker) * 7;
    
    // Radiant Engine Glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flicker = Math.sin(Date.now() * 0.05) * 6;
    const engGrad = ctx.createRadialGradient(0, 15, 0, 0, 15, 18 + flicker);
    engGrad.addColorStop(0, 'rgba(0, 220, 255, 0.9)');
    engGrad.addColorStop(0.6, 'rgba(0, 120, 255, 0.4)');
    engGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = engGrad;
    ctx.beginPath();
    ctx.arc(0, 15, 18 + flicker, 0, Math.PI * 2);
    ctx.fill();
    
    // Engine Core
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 15, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const gradient = ctx.createLinearGradient(0, 15, 0, 15 + flameLen);
    gradient.addColorStop(0, '#0af');
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-8, 15); ctx.lineTo(8, 15); ctx.lineTo(0, 15 + flameLen);
    ctx.fill();

    ctx.fillStyle = currentShip.color;
    
    ctx.beginPath();
    if (currentShip.shape === 'classic') {
      ctx.moveTo(0, -20); ctx.lineTo(-15, 15); ctx.lineTo(0, 10); ctx.lineTo(15, 15);
    } else if (currentShip.shape === 'wasp') {
      // Sleek, narrow, with side wings
      ctx.moveTo(0, -22); ctx.lineTo(-5, -5); ctx.lineTo(-18, 12); ctx.lineTo(-5, 8); ctx.lineTo(0, 18); ctx.lineTo(5, 8); ctx.lineTo(18, 12); ctx.lineTo(5, -5);
    } else if (currentShip.shape === 'hornet') {
      // More aggressive wasp shape
      ctx.moveTo(0, -25); 
      ctx.lineTo(-7, -8); ctx.lineTo(-22, 10); ctx.lineTo(-8, 12); 
      ctx.lineTo(0, 22); 
      ctx.lineTo(8, 12); ctx.lineTo(22, 10); ctx.lineTo(7, -8);
    } else if (currentShip.shape === 'hydra') {
      // Three-pronged front
      ctx.moveTo(0, -25); ctx.lineTo(-8, -10); ctx.lineTo(-15, -20); ctx.lineTo(-12, 5); ctx.lineTo(-20, 15); ctx.lineTo(0, 8); ctx.lineTo(20, 15); ctx.lineTo(12, 5); ctx.lineTo(15, -20); ctx.lineTo(8, -10);
    } else if (currentShip.shape === 'trident') {
      // Forked shape
      ctx.moveTo(-10, -20); ctx.lineTo(-5, -10); ctx.lineTo(0, -25); ctx.lineTo(5, -10); ctx.lineTo(10, -20); ctx.lineTo(15, 15); ctx.lineTo(0, 5); ctx.lineTo(-15, 15);
    } else if (currentShip.shape === 'titan') {
      // Bulky, tank-like
      ctx.moveTo(-10, -20); ctx.lineTo(10, -20); ctx.lineTo(22, 0); ctx.lineTo(18, 20); ctx.lineTo(-18, 20); ctx.lineTo(-22, 0);
    }
    ctx.closePath();
    ctx.fill();
    
    // Transparent Cockpit
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, currentShip.shape === 'classic' ? 0 : -5, 8, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cockpit shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(-3, currentShip.shape === 'classic' ? -3 : -8, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.restore();

    // Floating texts
    ctx.textAlign = 'center';
    refs.floatingTexts.forEach(ft => {
      ctx.globalAlpha = ft.life;
      ctx.fillStyle = ft.color;
      if (ft.isLevelUp) {
        ctx.font = '900 40px sans-serif';
      } else {
        ctx.font = 'bold 16px sans-serif';
      }
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Combo
    if (refs.combo > 1) {
      ctx.fillStyle = `rgba(255,255,0,${0.5 + Math.sin(Date.now() * 0.01) * 0.3})`;
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🔥 x${refs.combo} COMBO!`, W / 2, 100);
    }

    // Blinking Boss Warning
    if (refs.bossSpawnCooldown !== undefined && refs.bossSpawnCooldown > 0) {
      const secondsLeft = Math.ceil(refs.bossSpawnCooldown / 60);
      const isBlinks = Math.floor(Date.now() / 250) % 2 === 0;
      if (isBlinks) {
        ctx.fillStyle = '#ff3333';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lang === 'tur' ? `YENİ BOSS YAKLAŞIYOR... ${secondsLeft}s ⚠️` : `NEXT BOSS APPROACHING... ${secondsLeft}s ⚠️`, W / 2, 70);
      }
    }

    ctx.restore();
  };

  const drawStar = (ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number, rot: number) => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI / spikes) + rot;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    // Music should play ONLY when actively playing AND user has not muted it.
    const shouldPlay = (gameState === 'playing') && !isMusicMuted;
    
    if (shouldPlay) {
      audio.init(isMuted, isMusicMuted);
      audio.startMusic();
      audio.setMusicMute(false);
    } else {
      audio.setMusicMute(true);
    }
  }, [gameState, isMusicMuted, isMuted]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let asteroidInterval: NodeJS.Timeout;
    let collectibleInterval: NodeJS.Timeout;
    let ufoInterval: NodeJS.Timeout;

    const loop = () => {
      update();
      draw(ctx);
      animationFrameId = requestAnimationFrame(loop);
    };

    asteroidInterval = setInterval(() => {
      const refs = gameRefs.current;
      let count = 1 + Math.floor(refs.level / 3);
      
      // Reduce asteroids significantly during boss fights
      if (refs.bossActive) {
        count = Math.floor(refs.level / 6); 
      }

      for (let i = 0; i < count; i++) {
        setTimeout(spawnAsteroid, i * 200);
      }
    }, Math.max(500, 1500 - gameRefs.current.level * 60));

    collectibleInterval = setInterval(spawnCollectible, 1500);
    ufoInterval = setInterval(() => {
      if (Math.random() < 0.4 + level * 0.1) spawnUfo();
    }, 3000);

    loop();

    return () => {
      cancelAnimationFrame(animationFrameId);
      clearInterval(asteroidInterval);
      clearInterval(collectibleInterval);
      clearInterval(ufoInterval);
    };
  }, [gameState]);

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    // Prevent scrolling on touch
    if (e.cancelable) e.preventDefault();
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    let x, y;
    if ('touches' in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }
    
    // Map coordinates if canvas is scaled
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    
    gameRefs.current.mouseX = x * scaleX;
    gameRefs.current.mouseY = y * scaleY;
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const startGame = () => {
    audio.init(isMuted, isMusicMuted);
    audio.startMusic();
    const refs = gameRefs.current;
    refs.score = 0;
    refs.level = 1;
    refs.asteroids = [];
    refs.bullets = [];
    refs.ufos = [];
    refs.bossActive = false;
    refs.pendingBosses = 0;
    refs.bossSpawnCooldown = undefined;
    refs.collectibles = [];
    refs.particles = [];
    refs.explosions = [];
    refs.floatingTexts = [];
    refs.shield = false;
    refs.magnet = false;
    refs.player.canShoot = true;
    refs.player.shootRate = SHIPS[0].shootRate;
    refs.player.firePattern = SHIPS[0].firePattern;
    refs.player.lastShot = 0;
    refs.nextStationScore = 1000;
    refs.lastUiUpdate = 0;
    
    setScore(0);
    setHp(SHIPS[0].hp);
    refs.hp = SHIPS[0].hp;
    setLevel(1);
    setShieldActive(false);
    setMagnetActive(false);
    setOwnedShips(['default']);
    setCurrentShipId('default');
    setMaxHpBonus(0);
    setGameState('playing');
  };

  const buyShip = (ship: Ship) => {
    const refs = gameRefs.current;
    if (refs.stars >= ship.price && !ownedShips.includes(ship.id)) {
      audio.playPowerUp();
      refs.stars -= ship.price;
      setStars(refs.stars);
      localStorage.setItem('uzayKacisStars', refs.stars.toString());
      const newOwned = [...ownedShips, ship.id];
      setOwnedShips(newOwned);
    }
  };

  const buyHpUpgrade = () => {
    const refs = gameRefs.current;
    const price = 50;
    if (refs.stars >= price) {
      audio.playPowerUp();
      refs.stars -= price;
      setStars(refs.stars);
      localStorage.setItem('uzayKacisStars', refs.stars.toString());
      const newBonus = maxHpBonus + 1;
      setMaxHpBonus(newBonus);
      refs.hp += 1; // Immediate effect
      setHp(refs.hp);
    }
  };

  const selectShip = (id: string) => {
    if (ownedShips.includes(id)) {
      setCurrentShipId(id);
      const ship = SHIPS.find(s => s.id === id);
      if (ship) {
        const refs = gameRefs.current;
        refs.player.shootRate = ship.shootRate;
        refs.player.firePattern = ship.firePattern;
        // Adjust HP to new ship's base + current bonus
        // If switching to a ship with more base HP, we heal the difference
        const oldShip = SHIPS.find(s => s.id === currentShipId) || SHIPS[0];
        const hpDiff = ship.hp - oldShip.hp;
        if (hpDiff > 0) {
          refs.hp += hpDiff;
          setHp(refs.hp);
        }
      }
    }
  };

  const exitToMainMenu = () => {
    const refs = gameRefs.current;
    
    // Save current stats
    localStorage.setItem('uzayKacisStars', refs.stars.toString());
    setStars(refs.stars);
    
    if (refs.score > highScore) {
      setHighScore(refs.score);
      localStorage.setItem('uzayKacisHS', refs.score.toString());
    }

    // Reset game state to start a clean new run
    refs.score = 0;
    refs.level = 1;
    refs.asteroids = [];
    refs.bullets = [];
    refs.ufos = [];
    refs.bossActive = false;
    refs.pendingBosses = 0;
    refs.bossSpawnCooldown = undefined;
    refs.collectibles = [];
    refs.particles = [];
    refs.explosions = [];
    refs.floatingTexts = [];
    refs.shield = false;
    refs.magnet = false;
    refs.player.canShoot = true;
    refs.player.shootRate = SHIPS[0].shootRate;
    refs.player.firePattern = SHIPS[0].firePattern;
    refs.player.lastShot = 0;
    refs.nextStationScore = 1000;
    refs.lastUiUpdate = 0;

    setScore(0);
    setHp(SHIPS[0].hp);
    refs.hp = SHIPS[0].hp;
    setLevel(1);
    setShieldActive(false);
    setMagnetActive(false);
    setOwnedShips(['default']);
    setCurrentShipId('default');
    setMaxHpBonus(0);
    
    setGameState('start');
  };

  return (
    <div className="relative w-full h-[100dvh] flex flex-col items-center justify-center bg-[#050515] font-sans select-none overflow-hidden safe-top safe-bottom">
      {/* Game Container (Source of Truth for all visuals) */}
      <div className="relative w-full max-w-[min(100vw,calc(100vh*9/16))] h-full flex items-center justify-center bg-black overflow-hidden touch-none">
        <div className="relative w-full aspect-[9/16] max-h-full shadow-2xl shadow-blue-900/40 bg-[#0a0a2e] overflow-hidden [container-type:size]">
          
          {/* Background Stars Decoration (Contained) */}
          <div className="absolute inset-0 pointer-events-none">
            {[...Array(30)].map((_, i) => (
              <div
                key={i}
                className="star-bg"
                style={{
                  width: (Math.random() * 0.4 + 0.2) + 'cqw',
                  height: (Math.random() * 0.4 + 0.2) + 'cqw',
                  left: Math.random() * 100 + '%',
                  top: Math.random() * 100 + '%',
                  animationDelay: Math.random() * 2 + 's',
                }}
              />
            ))}
          </div>

          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onMouseMove={handleMouseMove}
            onTouchMove={handleMouseMove}
            onTouchStart={handleMouseMove}
            className="w-full h-full object-contain cursor-none"
            style={{ touchAction: 'none' }}
          />

          {/* Game HUD (Now inside the aspect-ratio box with cqw scaling) */}
          {gameState === 'playing' && (
            <div className="absolute top-0 left-0 w-full flex justify-between px-[4cqw] py-[4cqw] z-20 pointer-events-none">
              <div className="flex flex-col gap-[2cqw]">
                <div className="flex items-center gap-[2cqw] bg-black/40 backdrop-blur-md px-[3cqw] py-[1.5cqw] rounded-full border border-white/10">
                  <Heart className="w-[5cqw] h-[5cqw] text-red-500 fill-red-500" />
                  <span className="font-bold text-[4cqw]">{hp}</span>
                </div>
                
                {/* STATION/MARKET (PAUSE) BUTTON */}
                <div className="pointer-events-auto flex flex-col gap-[1.5cqw]">
                  <button 
                    onClick={() => {
                      const refs = gameRefs.current;
                      setScore(refs.score);
                      setStars(refs.stars);
                      setHp(refs.hp);
                      setLevel(refs.level);
                      setGameState('market');
                    }}
                    className="flex items-center gap-[1.5cqw] bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.3)] px-[3.5cqw] py-[1.5cqw] rounded-full font-bold text-[3cqw] transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <span>🛰️</span>
                    <span>{t.market} ||</span>
                  </button>

                  <button 
                    onClick={exitToMainMenu}
                    className="flex items-center gap-[1.5cqw] bg-red-950/85 hover:bg-red-900/90 border border-red-500/40 text-red-300 shadow-[0_0_10px_rgba(239,68,68,0.25)] px-[3.5cqw] py-[1.5cqw] rounded-full font-bold text-[3cqw] transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <span>🏠</span>
                    <span>{t.backToMenu}</span>
                  </button>
                </div>

                {shieldActive && (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-[2cqw] bg-blue-500/40 backdrop-blur-md px-[3cqw] py-[1.5cqw] rounded-full border border-blue-400/30"
                  >
                    <Shield className="w-[4cqw] h-[4cqw] text-blue-300" />
                    <span className="text-[2.5cqw] font-bold">{t.shieldActive}</span>
                  </motion.div>
                )}
                {magnetActive && (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-[2cqw] bg-purple-500/40 backdrop-blur-md px-[3cqw] py-[1.5cqw] rounded-full border border-purple-400/30"
                  >
                    <Magnet className="w-[4cqw] h-[4cqw] text-purple-300" />
                    <span className="text-[2.5cqw] font-bold">{t.magnetActive}</span>
                  </motion.div>
                )}
              </div>

              <div className="flex flex-col items-end gap-[2cqw]">
                <div className="flex gap-[2cqw] pointer-events-auto">
                  <button 
                    onClick={() => {
                      const next = !isMuted;
                      audio.init(isMuted, isMusicMuted);
                      setIsMuted(next);
                      audio.setMute(next);
                    }}
                    className="p-[2cqw] bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white hover:bg-white/20 transition-all"
                  >
                    {isMuted ? <VolumeX className="w-[4cqw] h-[4cqw]" /> : <Volume2 className="w-[4cqw] h-[4cqw]" />}
                  </button>
                  <button 
                    onClick={() => {
                      const next = !isMusicMuted;
                      audio.init(isMuted, isMusicMuted);
                      setIsMusicMuted(next);
                      audio.setMusicMute(next);
                    }}
                    className="p-[2cqw] bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white hover:bg-white/20 transition-all"
                  >
                    <Music className={`w-[4cqw] h-[4cqw] ${isMusicMuted ? 'opacity-30' : 'opacity-100'}`} />
                  </button>
                </div>
                <div className="flex items-center gap-[2cqw] bg-black/40 backdrop-blur-md px-[4cqw] py-[1.5cqw] rounded-full border border-white/10">
                  <Trophy className="w-[5cqw] h-[5cqw] text-blue-400" />
                  <span className="font-bold text-[4.5cqw] tabular-nums">{score}</span>
                </div>
                <div className="flex items-center gap-[2cqw] bg-black/40 backdrop-blur-md px-[4cqw] py-[1.5cqw] rounded-full border border-white/10">
                  <Star className="w-[5cqw] h-[5cqw] text-yellow-500 fill-yellow-500" />
                  <span className="font-bold text-[4.5cqw] tabular-nums">{stars}</span>
                </div>
                <div className="text-[2.5cqw] font-bold text-white/50 bg-black/20 px-[2cqw] py-[1cqw] rounded">
                  {t.level} {level}
                </div>
              </div>
            </div>
          )}

        {/* Start Screen */}
        <AnimatePresence>
          {gameState === 'start' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm z-30 p-[6cqw] text-center"
            >
              <motion.h1 
                initial={{ y: -50 }}
                animate={{ y: 0 }}
                className="text-[12cqw] font-black mb-[2cqw] tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-blue-400"
              >
                {t.title}
              </motion.h1>
              <p className="text-blue-200/60 mb-[8cqw] max-w-[60cqw] text-[3cqw]">{t.subtitle}</p>
              
              <div className="grid grid-cols-2 gap-[4cqw] mb-[12cqw] text-[3cqw] text-left">
                <div className="flex items-center gap-[2cqw]"><Star className="w-[4cqw] h-[4cqw] text-yellow-400" /> {t.collectStars}</div>
                <div className="flex items-center gap-[2cqw]"><Heart className="w-[4cqw] h-[4cqw] text-red-400" /> {t.heal}</div>
                <div className="flex items-center gap-[2cqw]"><Shield className="w-[4cqw] h-[4cqw] text-blue-400" /> {t.getShield}</div>
                <div className="flex items-center gap-[2cqw]"><Magnet className="w-[4cqw] h-[4cqw] text-purple-400" /> {t.getMagnet}</div>
              </div>

              <div className="flex flex-col gap-[4cqw]">
                <button
                  onClick={startGame}
                  className="group relative flex items-center justify-center gap-[3cqw] bg-blue-600 hover:bg-blue-500 text-white px-[10cqw] py-[4cqw] rounded-full font-bold text-[4.5cqw] transition-all hover:scale-105 active:scale-95 shadow-lg shadow-blue-600/40"
                >
                  <Play className="w-[6cqw] h-[6cqw] fill-current" />
                  {t.start}
                </button>
                <div className="flex gap-[2cqw]">
                  <button
                    onClick={() => setGameState('market')}
                    className="flex-1 flex items-center justify-center gap-[2cqw] bg-white/10 hover:bg-white/20 text-white px-[6cqw] py-[3cqw] rounded-full font-bold transition-all text-[3cqw]"
                  >
                    🛰️ {t.market}
                  </button>
                  <button
                    onClick={() => setLang(lang === 'tur' ? 'eng' : 'tur')}
                    className="flex items-center justify-center bg-white/10 hover:bg-white/20 text-white px-[4cqw] py-[3cqw] rounded-full font-bold transition-all text-[2.5cqw] min-w-[12cqw]"
                  >
                    {lang === 'tur' ? 'ENG' : 'TUR'}
                  </button>
                  <button
                    onClick={toggleFullscreen}
                    className="flex items-center justify-center bg-white/10 hover:bg-white/20 text-white px-[4cqw] py-[3cqw] rounded-full font-bold transition-all"
                    title={t.fullscreen}
                  >
                    {isFullscreen ? '↙️' : '↗️'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Market Screen */}
        <AnimatePresence>
          {gameState === 'market' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="absolute inset-0 flex flex-col bg-black/95 backdrop-blur-xl z-40 p-[5cqw] overflow-y-auto border-[1cqw] border-blue-500/30 m-[3cqw] rounded-[6cqw]"
            >
              <div className="flex justify-between items-center mb-[6cqw]">
                <div className="flex flex-col">
                  <h2 className="text-[6cqw] font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">{t.station}</h2>
                  <p className="text-[2cqw] text-blue-300/50 uppercase tracking-[0.2em]">{t.stationSubtitle}</p>
                </div>
                <div className="flex items-center gap-[2cqw]">
                  <div className="flex items-center gap-[2cqw] bg-yellow-500/20 px-[4cqw] py-[2cqw] rounded-full border border-yellow-500/30">
                    <Star className="w-[5cqw] h-[5cqw] text-yellow-500 fill-yellow-500" />
                    <span className="font-bold text-yellow-500 text-[4cqw]">{stars}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-[4cqw] mb-[8cqw]">
                <h3 className="text-[2.5cqw] font-bold text-white/40 uppercase tracking-widest flex items-center gap-[2cqw]">
                  <div className="w-[1cqw] h-[1cqw] bg-blue-400 rounded-full" /> {t.upgrades}
                </h3>
                <div className="bg-white/5 p-[4cqw] rounded-2xl border border-white/10 flex justify-between items-center hover:bg-white/10 transition-colors">
                  <div>
                    <div className="font-bold text-[4cqw]">{t.hpUpgrade}</div>
                    <div className="text-[2.5cqw] text-white/50">{t.hpUpgradeDesc}</div>
                  </div>
                  <button 
                    onClick={buyHpUpgrade}
                    disabled={stars < 50}
                    className="bg-green-600 hover:bg-green-500 disabled:bg-white/10 disabled:text-white/20 px-[4cqw] py-[2cqw] rounded-xl font-bold transition-all shadow-lg shadow-green-600/20 text-[3.5cqw]"
                  >
                    50 ⭐
                  </button>
                </div>
              </div>

              <div className="space-y-[4cqw]">
                <h3 className="text-[2.5cqw] font-bold text-white/40 uppercase tracking-widest flex items-center gap-[2cqw]">
                  <div className="w-[1cqw] h-[1cqw] bg-purple-400 rounded-full" /> {t.fleet}
                </h3>
                <div className="grid grid-cols-1 gap-[4cqw]">
                  {SHIPS.map(ship => (
                    <div 
                      key={ship.id}
                      className={`p-[4cqw] rounded-2xl border transition-all duration-300 ${
                        currentShipId === ship.id 
                          ? 'bg-blue-600/20 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.2)]' 
                          : 'bg-white/5 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-[2cqw]">
                        <div>
                          <div className="font-bold text-[4cqw] flex items-center gap-[2cqw]">
                            {(t.ships as any)[ship.id]?.name || ship.name}
                            {ownedShips.includes(ship.id) && <span className="text-[2cqw] bg-green-500/20 text-green-400 px-[2cqw] py-[0.5cqw] rounded-full border border-green-500/30">{t.owned}</span>}
                          </div>
                          <div className="text-[2.5cqw] text-white/60 mb-[2cqw]">{(t.ships as any)[ship.id]?.desc || ship.description}</div>
                          <div className="flex gap-[2cqw]">
                            <span className="text-[2cqw] bg-white/10 px-[2cqw] py-[1cqw] rounded uppercase">{(t.patterns as any)[ship.firePattern]} {t.fire}</span>
                            <span className="text-[2cqw] bg-white/10 px-[2cqw] py-[1cqw] rounded uppercase">{ship.hp} {t.hp}</span>
                          </div>
                        </div>
                        <div className="w-[12cqw] h-[12cqw] flex items-center justify-center" style={{ color: ship.color }}>
                           <Play className="w-[10cqw] h-[10cqw] rotate-[-90deg] fill-current drop-shadow-[0_0_8px_currentColor]" />
                        </div>
                      </div>
                      
                      <div className="flex gap-[2cqw] mt-[4cqw]">
                        {!ownedShips.includes(ship.id) ? (
                          <button 
                            onClick={() => buyShip(ship)}
                            disabled={stars < ship.price}
                            className="flex-1 bg-yellow-600 hover:bg-yellow-500 disabled:bg-white/10 disabled:text-white/20 py-[2cqw] rounded-xl font-bold transition-all text-[3.5cqw]"
                          >
                            {ship.price} ⭐ {t.buy}
                          </button>
                        ) : (
                          <button 
                            onClick={() => selectShip(ship.id)}
                            disabled={currentShipId === ship.id}
                            className={`flex-1 py-[2cqw] rounded-xl font-bold transition-all text-[3.5cqw] ${
                              currentShipId === ship.id 
                                ? 'bg-blue-600 text-white cursor-default' 
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {currentShipId === ship.id ? t.selected : t.select}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-[3cqw] mt-[8cqw] w-full pb-[10cqw]">
                <button 
                  onClick={() => {
                    if (hp <= 0) {
                      startGame();
                    } else {
                      setGameState('playing');
                    }
                  }}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-[4cqw] rounded-2xl font-bold text-[4cqw] hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-blue-600/30 cursor-pointer"
                >
                  {hp <= 0 ? t.restart : t.backToMission}
                </button>

                <button 
                  onClick={exitToMainMenu}
                  className="w-full bg-white/10 hover:bg-white/20 border border-white/20 text-white py-[4cqw] rounded-2xl font-bold text-[4cqw] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-[2cqw] cursor-pointer"
                >
                  🏠 {t.backToMenu}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Game Over Screen */}
        <AnimatePresence>
          {gameState === 'gameOver' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-red-950/90 backdrop-blur-md z-30 p-[6cqw] text-center"
            >
              <div className="w-[20cqw] h-[20cqw] bg-red-600 rounded-full flex items-center justify-center mb-[6cqw] shadow-[0_0_8cqw_rgba(220,38,38,0.5)]">
                <Play className="w-[10cqw] h-[10cqw] rotate-90 fill-white" />
              </div>
              <h2 className="text-[10cqw] font-black mb-[2cqw] text-white">{t.gameOver}</h2>
              <p className="text-red-200/60 mb-[8cqw] uppercase tracking-[0.3em] text-[2.5cqw]">{t.signalLost}</p>
              
              <div className="bg-black/40 p-[6cqw] rounded-[4cqw] border border-white/10 mb-[8cqw] w-full max-w-[60cqw]">
                <div className="text-[3cqw] text-white/40 mb-[1cqw]">{t.roundScore}</div>
                <div className="text-[8cqw] font-black text-yellow-400 mb-[4cqw]">{score}</div>
                <div className="h-px bg-white/10 mb-[4cqw]" />
                <div className="flex justify-between text-[3cqw] text-white/40 mb-[1cqw]">
                  <span>{t.highScore}</span>
                </div>
                <div className="flex justify-between font-bold text-[4cqw]">
                  <span className="text-white">{highScore}</span>
                </div>
              </div>

              <div className="flex flex-col gap-[3cqw] w-full max-w-[60cqw]">
                <button
                  onClick={startGame}
                  className="bg-white text-black py-[4cqw] rounded-full font-bold text-[4.5cqw] transition-all hover:scale-105 active:scale-95 shadow-xl"
                >
                  {t.restart}
                </button>
                <button
                  onClick={() => setGameState('market')}
                  className="bg-blue-600/40 text-white py-[3cqw] rounded-full font-bold transition-all hover:bg-blue-600/60 text-[4cqw]"
                >
                  🛰️ {t.station}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  </div>
);
}
