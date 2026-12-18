/**
 * NOCTIS — Site Configuration
 * ---------------------------------------------------------------------------
 * All section heights, scroll chapter ranges, frame counts, frame paths,
 * dismantle callout coordinates, and lineup vehicle data live here for tuning.
 */

window.NOCTIS_CONFIG = {
  brand: 'NOCTIS',

  /* Responsive breakpoint for switching to -mobile WebP frame sets */
  mobileBreakpoint: 768,

  /* Global motion & performance parameters */
  motion: {
    scrollLerp: 0.15,
    cursorLerp: 0.18,
    maxDpr: 2,
    grainFps: 8,
    grainOpacity: 0.035,
    lineupHoverDebounceMs: 80,
    cursorClickFlashMs: 120,
    preloaderInitialBatch: 40
  },

  /* Pinned section vertical scroll heights (CSS vh units) */
  sections: {
    heroHeightVh: 600,
    statementHeightVh: 100,
    dismantleHeightVh: 350,
    lineupHeightVh: 100,
    reserveHeightVh: 100
  },

  /* Canvas image sequences */
  sequences: {
    hero: {
      frameCount: 570,
      desktopPath: 'assets/frames/hero/frame_',
      mobilePath: 'assets/frames/hero-mobile/frame_',
      extension: '.webp',
      padDigits: 4,
      autoplay: true,
      autoplayFps: 24,
      autoplayLoop: true,
      fadeOutStart: 0.95, // Last 5% of hero scroll fades canvas to solid --asphalt
      reducedMotionFrames: [0, 0.35, 0.65, 1] // 0%, 35%, 65%, 100%
    },
    dismantle: {
      frameCount: 97,
      desktopPath: 'assets/frames/dismantle/frame_',
      mobilePath: 'assets/frames/dismantle-mobile/frame_',
      extension: '.webp',
      padDigits: 4,
      reducedMotionFrames: [0, 1] // First and last frame
    }
  },

  /* Hero scroll chapters (progress ranges 0..1) and telemetry bounds */
  hero: {
    telemetry: {
      maxSpeedKmh: 118,
      maxDistanceKm: 4.2
    },
    chapters: [
      {
        id: 'chapter-1',
        hudIndex: '01/04',
        start: 0.0,
        end: 0.12,
        fadeInEnd: 0.02,
        fadeOutStart: 0.09
      },
      {
        id: 'chapter-2',
        hudIndex: '02/04',
        start: 0.22,
        end: 0.40,
        fadeInEnd: 0.26,
        fadeOutStart: 0.36
      },
      {
        id: 'chapter-3',
        hudIndex: '03/04',
        start: 0.50,
        end: 0.68,
        fadeInEnd: 0.54,
        fadeOutStart: 0.64
      },
      {
        id: 'chapter-4',
        hudIndex: '04/04',
        start: 0.80,
        end: 1.0,
        fadeInEnd: 0.84,
        fadeOutStart: 1.01 // Remains visible through end of section
      }
    ]
  },

  /* Section 3 — Dismantle callouts (percentage coordinates relative to canvas frame) */
  dismantle: {
    revealStart: 0.70,
    revealStep: 0.055,
    callouts: [
      {
        id: 'body',
        label: 'BODY',
        detail: 'Carbon composite monocoque',
        dotX: 54,
        dotY: 36,
        labelX: 60,
        labelY: 14,
        align: 'left'
      },
      {
        id: 'battery',
        label: 'BATTERY',
        detail: '110 kWh structural pack',
        dotX: 58,
        dotY: 66,
        labelX: 58,
        labelY: 84,
        align: 'left'
      },
      {
        id: 'drive',
        label: 'DRIVE',
        detail: 'Dual axial-flux motors, 680 kW',
        dotX: 39,
        dotY: 50,
        labelX: 14,
        labelY: 30,
        align: 'left'
      },
      {
        id: 'light',
        label: 'LIGHT',
        detail: 'Single-line LED signature',
        dotX: 23,
        dotY: 55,
        labelX: 10,
        labelY: 78,
        align: 'left'
      }
    ]
  },

  /* Section 4 — Lineup vehicles */
  lineup: [
    {
      id: 'gt-e',
      number: '01',
      name: 'GT-E',
      tagline: 'The grand tourer.',
      image: 'assets/cars/gt-e.webp',
      alt: 'NOCTIS GT-E matte graphite electric grand tourer coupe in studio side profile',
      specs: [
        { label: 'RANGE', value: '640 KM' },
        { label: '0–100 KM/H', value: '3.1 S' },
        { label: 'POWER', value: '680 KW' }
      ],
      swatches: [
        { name: 'Matte Graphite', hex: '#23262C' },
        { name: 'Obsidian Black', hex: '#0D0E12' },
        { name: 'Satin Bone', hex: '#EDEAE4' },
        { name: 'Midnight Blue', hex: '#142033' }
      ]
    },
    {
      id: 's',
      number: '02',
      name: 'S',
      tagline: 'Four doors, no compromise.',
      image: 'assets/cars/s.webp',
      alt: 'NOCTIS S satin bone white four-door electric sport sedan in studio side profile',
      specs: [
        { label: 'RANGE', value: '600 KM' },
        { label: '0–100 KM/H', value: '3.6 S' },
        { label: 'POWER', value: '520 KW' }
      ],
      swatches: [
        { name: 'Satin Bone', hex: '#EDEAE4' },
        { name: 'Matte Graphite', hex: '#23262C' },
        { name: 'Liquid Silver', hex: '#8F959E' },
        { name: 'Obsidian Black', hex: '#0D0E12' }
      ]
    },
    {
      id: 'x',
      number: '03',
      name: 'X',
      tagline: 'Higher, never heavier.',
      image: 'assets/cars/x.webp',
      alt: 'NOCTIS X midnight blue electric coupe SUV in studio side profile',
      specs: [
        { label: 'RANGE', value: '560 KM' },
        { label: '0–100 KM/H', value: '4.2 S' },
        { label: 'POWER', value: '480 KW' }
      ],
      swatches: [
        { name: 'Midnight Blue', hex: '#142033' },
        { name: 'Matte Graphite', hex: '#23262C' },
        { name: 'Satin Bone', hex: '#EDEAE4' },
        { name: 'Obsidian Black', hex: '#0D0E12' }
      ]
    },
    {
      id: 'r',
      number: '04',
      name: 'R',
      tagline: 'Built for the track.',
      image: 'assets/cars/r.webp',
      alt: 'NOCTIS R satin black two-seat electric track coupe with fixed rear wing in studio side profile',
      specs: [
        { label: 'RANGE', value: '420 KM' },
        { label: '0–100 KM/H', value: '2.4 S' },
        { label: 'POWER', value: '900 KW' }
      ],
      swatches: [
        { name: 'Satin Black', hex: '#101114' },
        { name: 'Taillight Red', hex: '#E1251B' },
        { name: 'Matte Graphite', hex: '#23262C' },
        { name: 'Liquid Silver', hex: '#8F959E' }
      ]
    },
    {
      id: 'one',
      number: '05',
      name: 'ONE',
      tagline: 'The future, early.',
      image: 'assets/cars/one.webp',
      alt: 'NOCTIS ONE liquid silver electric concept hypercar in studio side profile',
      specs: [
        { label: 'STATUS', value: 'CONCEPT' },
        { label: 'ARCHITECTURE', value: '900V' },
        { label: 'PRODUCTION', value: 'LIMITED' }
      ],
      swatches: [
        { name: 'Liquid Silver', hex: '#8F959E' },
        { name: 'Obsidian Black', hex: '#0D0E12' },
        { name: 'Satin Bone', hex: '#EDEAE4' },
        { name: 'Xenon Frost', hex: '#CFE3FF' }
      ]
    }
  ]
};
