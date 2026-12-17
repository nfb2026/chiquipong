import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

// Grounded Rockstar Table Tennis broadcast palette
const SPIN_COLORS = {
  topspin: 0xf0a500,   // warm amber-gold
  backspin: 0x60a5fa,  // crisp ice-blue
  left: 0x6ee7b7,      // restrained mint-teal
  right: 0xfcd34d,     // warm pale gold
  drop: 0xe2e8f0,      // clean silver-white
  focus: 0xe11d48,     // dramatic crimson
  sweet: 0xfff8dc,     // bright warm-white sweet-spot flash
  overload: 0xdc2626,  // sharp red overload
};

function makeCrispTexture(canvas, anisotropy = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  return tex;
}

// Iconic Table Tennis stroke library in player-local space:
//   [right (+), up (+ above floor), forward (+ toward table)]
// norm = forehand rubber normal (red face); for backhand strokes -norm faces the ball!
const READY_POSE = {
  pos: [0.18, 1.04, 0.42],
  norm: [0.20, -0.18, 0.96],
  handle: [-0.70, 0.44, 0.56],
  pole: [0.78, -0.68, -0.32],
  leftHand: [-0.30, 1.04, 0.32],
  twist: 0.0,
  lean: 0.18,
  crouch: 0.06,
};

const SERVE_READY_POSE = {
  pos: [0.42, 1.02, 0.24],
  norm: [-0.15, 0.45, 0.88],
  handle: [0.55, 0.15, 0.82],
  pole: [0.78, -0.62, -0.35],
  leftHand: [-0.08, 1.00, 0.44],
  twist: 0.38,
  lean: 0.20,
  crouch: 0.08,
};

const SERVE_TOSS_POSE = {
  pos: [0.48, 1.08, 0.16],
  norm: [-0.18, 0.38, 0.90],
  handle: [0.62, 0.18, 0.76],
  pole: [0.76, -0.65, -0.38],
  leftHand: [-0.06, 1.38, 0.46],
  twist: 0.48,
  lean: 0.16,
  crouch: 0.04,
};

const NET_STUN_POSE = {
  pos: [0.42, 0.96, 0.14],
  norm: [0.22, 0.62, 0.75],
  handle: [0.48, -0.25, 0.84],
  pole: [0.82, -0.56, -0.25],
  leftHand: [-0.52, 1.12, 0.14],
  twist: 0.16,
  lean: 0.04,
  crouch: 0.28,
  sideLean: 0.24,
  lungeX: 0.08,
  lungeZ: -0.14,
};

const CELEBRATE_POSE = {
  pos: [0.44, 1.48, 0.34],
  norm: [-0.25, 0.35, 0.90],
  handle: [0.28, 0.90, 0.32],
  pole: [0.85, -0.42, -0.10],
  leftHand: [-0.34, 1.66, 0.36],
  twist: -0.28,
  lean: -0.08,
  crouch: -0.06,
  sideLean: -0.12,
  lungeX: 0.0,
  lungeZ: 0.08,
};

const FRUSTRATED_POSE = {
  pos: [0.26, 0.66, 0.22],
  norm: [0.24, 0.36, 0.90],
  handle: [-0.16, -0.92, 0.36],
  pole: [0.68, -0.72, -0.20],
  leftHand: [-0.28, 0.72, 0.20],
  twist: 0.06,
  lean: 0.44,
  crouch: 0.18,
  sideLean: 0.08,
  lungeX: 0.0,
  lungeZ: -0.06,
};

const STROKE_LIBRARY = {
  // 1. Forehand Drive / Topspin (deep athletic coil -> explosive brush -> dramatic high salute!)
  fh_drive: {
    prep: {
      pos: [0.58, 0.76, 0.04],
      norm: [-0.22, -0.32, 0.92],
      handle: [0.72, -0.22, 0.66],
      pole: [0.62, -0.78, -0.52],
      leftHand: [-0.06, 1.10, 0.52],
      twist: 0.78,
      lean: 0.32,
      crouch: 0.22,
      sideLean: -0.14,
      lungeX: 0.10,
      lungeZ: -0.08,
    },
    hit: {
      pos: [0.24, 1.08, 0.54],
      norm: [-0.14, -0.44, 0.89],
      handle: [-0.45, 0.38, 0.81],
      pole: [0.76, -0.64, -0.14],
      leftHand: [-0.42, 0.98, 0.14],
      twist: -0.28,
      lean: 0.26,
      crouch: 0.08,
      sideLean: 0.08,
      lungeX: -0.04,
      lungeZ: 0.12,
    },
    follow: {
      pos: [-0.26, 1.54, 0.38],
      norm: [-0.62, -0.48, 0.62],
      handle: [-0.78, 0.62, 0.12],
      pole: [0.46, -0.76, 0.42],
      leftHand: [-0.48, 0.90, 0.02],
      twist: -0.68,
      lean: 0.12,
      crouch: 0.0,
      sideLean: 0.16,
      lungeX: -0.10,
      lungeZ: 0.14,
    },
  },

  // 2. Backhand Drive / Topspin (deep tucked coil -> explosive snap outward-up!)
  bh_drive: {
    prep: {
      pos: [-0.24, 0.84, 0.26],
      norm: [0.30, 0.42, -0.86],
      handle: [-0.88, 0.18, 0.44],
      pole: [0.50, -0.72, 0.48],
      leftHand: [-0.42, 1.00, 0.14],
      twist: -0.48,
      lean: 0.34,
      crouch: 0.20,
      sideLean: 0.14,
      lungeX: -0.08,
      lungeZ: -0.06,
    },
    hit: {
      pos: [0.02, 1.12, 0.56],
      norm: [0.14, 0.44, -0.89],
      handle: [-0.76, 0.44, 0.48],
      pole: [0.66, -0.64, 0.35],
      leftHand: [-0.44, 1.04, 0.08],
      twist: 0.26,
      lean: 0.22,
      crouch: 0.06,
      sideLean: -0.06,
      lungeX: 0.04,
      lungeZ: 0.12,
    },
    follow: {
      pos: [0.46, 1.44, 0.52],
      norm: [-0.34, 0.38, -0.86],
      handle: [-0.34, 0.78, 0.52],
      pole: [0.78, -0.58, 0.06],
      leftHand: [-0.40, 0.98, 0.16],
      twist: 0.56,
      lean: 0.10,
      crouch: 0.0,
      sideLean: -0.16,
      lungeX: 0.10,
      lungeZ: 0.14,
    },
  },

  // 3. Forehand Chop / Push (high wind-up -> deep low samurai slice!)
  fh_chop: {
    prep: {
      pos: [0.54, 1.36, 0.20],
      norm: [-0.18, 0.66, 0.73],
      handle: [0.66, 0.38, 0.65],
      pole: [0.84, -0.50, -0.24],
      leftHand: [-0.14, 1.12, 0.44],
      twist: 0.54,
      lean: 0.22,
      crouch: 0.10,
      sideLean: -0.10,
      lungeX: 0.08,
      lungeZ: -0.06,
    },
    hit: {
      pos: [0.18, 1.00, 0.54],
      norm: [0.05, 0.74, 0.67],
      handle: [-0.45, 0.22, 0.86],
      pole: [0.75, -0.65, -0.15],
      leftHand: [-0.38, 1.00, 0.22],
      twist: -0.12,
      lean: 0.34,
      crouch: 0.18,
      sideLean: 0.04,
      lungeX: -0.02,
      lungeZ: 0.10,
    },
    follow: {
      pos: [-0.16, 0.74, 0.58],
      norm: [0.22, 0.84, 0.50],
      handle: [-0.70, -0.26, 0.66],
      pole: [0.62, -0.78, 0.18],
      leftHand: [-0.44, 0.96, 0.12],
      twist: -0.38,
      lean: 0.42,
      crouch: 0.26,
      sideLean: 0.12,
      lungeX: -0.08,
      lungeZ: 0.14,
    },
  },

  // 4. Backhand Chop / Push (high-to-low deep slice with open backhand face)
  bh_chop: {
    prep: {
      pos: [-0.26, 1.30, 0.28],
      norm: [0.26, -0.66, -0.70],
      handle: [-0.88, 0.24, 0.41],
      pole: [0.52, -0.70, 0.48],
      leftHand: [-0.42, 1.08, 0.16],
      twist: -0.38,
      lean: 0.24,
      crouch: 0.10,
      sideLean: 0.10,
      lungeX: -0.06,
      lungeZ: -0.05,
    },
    hit: {
      pos: [0.02, 1.00, 0.56],
      norm: [0.10, -0.74, -0.66],
      handle: [-0.80, 0.12, 0.58],
      pole: [0.65, -0.65, 0.35],
      leftHand: [-0.42, 1.00, 0.14],
      twist: 0.16,
      lean: 0.34,
      crouch: 0.18,
      sideLean: -0.04,
      lungeX: 0.02,
      lungeZ: 0.10,
    },
    follow: {
      pos: [0.34, 0.76, 0.60],
      norm: [-0.14, -0.84, -0.52],
      handle: [-0.62, -0.28, 0.73],
      pole: [0.76, -0.64, 0.18],
      leftHand: [-0.38, 0.96, 0.18],
      twist: 0.36,
      lean: 0.40,
      crouch: 0.26,
      sideLean: -0.12,
      lungeX: 0.08,
      lungeZ: 0.14,
    },
  },

  // 5. Forehand Smash / Remate (huge overhead wind-up -> violent diagonal whip!)
  fh_smash: {
    prep: {
      pos: [0.64, 1.60, -0.04],
      norm: [-0.28, -0.18, 0.94],
      handle: [0.54, 0.74, 0.40],
      pole: [0.88, -0.26, -0.44],
      leftHand: [-0.02, 1.32, 0.54],
      twist: 0.96,
      lean: 0.12,
      crouch: 0.22,
      sideLean: -0.22,
      lungeX: 0.14,
      lungeZ: -0.12,
    },
    hit: {
      pos: [0.22, 1.24, 0.58],
      norm: [-0.10, -0.38, 0.92],
      handle: [-0.35, 0.48, 0.80],
      pole: [0.80, -0.55, -0.10],
      leftHand: [-0.48, 0.96, 0.04],
      twist: -0.36,
      lean: 0.34,
      crouch: 0.04,
      sideLean: 0.12,
      lungeX: -0.06,
      lungeZ: 0.18,
    },
    follow: {
      pos: [-0.36, 0.78, 0.38],
      norm: [-0.72, -0.54, 0.44],
      handle: [-0.84, -0.32, 0.44],
      pole: [0.40, -0.86, 0.34],
      leftHand: [-0.52, 0.88, -0.06],
      twist: -0.88,
      lean: 0.42,
      crouch: 0.18,
      sideLean: 0.24,
      lungeX: -0.14,
      lungeZ: 0.20,
    },
  },

  // 6. Backhand Smash / Flick-Punch (deep coiled tuck -> explosive full-arm cross-whip!)
  bh_smash: {
    prep: {
      pos: [-0.34, 1.18, 0.16],
      norm: [0.42, 0.24, -0.87],
      handle: [-0.88, 0.34, 0.33],
      pole: [0.46, -0.64, 0.60],
      leftHand: [-0.44, 1.06, 0.08],
      twist: -0.68,
      lean: 0.30,
      crouch: 0.22,
      sideLean: 0.20,
      lungeX: -0.12,
      lungeZ: -0.10,
    },
    hit: {
      pos: [0.06, 1.22, 0.62],
      norm: [0.10, 0.34, -0.93],
      handle: [-0.70, 0.48, 0.52],
      pole: [0.70, -0.55, 0.30],
      leftHand: [-0.48, 1.02, 0.02],
      twist: 0.38,
      lean: 0.26,
      crouch: 0.04,
      sideLean: -0.10,
      lungeX: 0.06,
      lungeZ: 0.16,
    },
    follow: {
      pos: [0.58, 1.08, 0.42],
      norm: [-0.44, 0.26, -0.86],
      handle: [-0.14, 0.72, 0.68],
      pole: [0.84, -0.52, -0.02],
      leftHand: [-0.42, 0.96, 0.14],
      twist: 0.78,
      lean: 0.22,
      crouch: 0.10,
      sideLean: -0.24,
      lungeX: 0.14,
      lungeZ: 0.18,
    },
  },

  // 7. Forehand Block (compact steady wall close to table)
  fh_block: {
    prep: {
      pos: [0.24, 1.04, 0.38],
      norm: [0.12, -0.28, 0.95],
      handle: [-0.62, 0.42, 0.66],
      pole: [0.75, -0.70, -0.22],
      leftHand: [-0.24, 1.04, 0.34],
      twist: 0.14,
      lean: 0.22,
      crouch: 0.08,
    },
    hit: {
      pos: [0.20, 1.08, 0.54],
      norm: [0.06, -0.32, 0.94],
      handle: [-0.58, 0.44, 0.68],
      pole: [0.75, -0.68, -0.15],
      leftHand: [-0.28, 1.04, 0.30],
      twist: -0.06,
      lean: 0.24,
      crouch: 0.08,
    },
    follow: {
      pos: [0.12, 1.14, 0.52],
      norm: [0.04, -0.34, 0.94],
      handle: [-0.65, 0.48, 0.58],
      pole: [0.72, -0.70, -0.12],
      leftHand: [-0.28, 1.04, 0.30],
      twist: -0.10,
      lean: 0.22,
      crouch: 0.06,
    },
  },

  // 8. Backhand Block (compact steady backhand wall in front of torso)
  bh_block: {
    prep: {
      pos: [-0.08, 1.04, 0.38],
      norm: [0.14, 0.28, -0.95],
      handle: [-0.84, 0.30, 0.45],
      pole: [0.58, -0.70, 0.40],
      leftHand: [-0.32, 1.04, 0.26],
      twist: -0.12,
      lean: 0.22,
      crouch: 0.08,
    },
    hit: {
      pos: [-0.02, 1.08, 0.54],
      norm: [0.08, 0.32, -0.94],
      handle: [-0.80, 0.36, 0.48],
      pole: [0.62, -0.68, 0.35],
      leftHand: [-0.34, 1.04, 0.24],
      twist: 0.06,
      lean: 0.24,
      crouch: 0.08,
    },
    follow: {
      pos: [0.08, 1.12, 0.52],
      norm: [0.02, 0.32, -0.94],
      handle: [-0.74, 0.42, 0.52],
      pole: [0.68, -0.68, 0.25],
      leftHand: [-0.32, 1.04, 0.26],
      twist: 0.12,
      lean: 0.20,
      crouch: 0.06,
    },
  },

  // 9. Serve (Pendulum / Forehand Serve after left-hand ball toss)
  serve: {
    prep: {
      pos: [0.48, 1.08, 0.16],
      norm: [-0.18, 0.38, 0.90],
      handle: [0.62, 0.18, 0.76],
      pole: [0.76, -0.65, -0.38],
      leftHand: [-0.08, 1.32, 0.44],
      twist: 0.48,
      lean: 0.20,
      crouch: 0.08,
    },
    hit: {
      pos: [0.16, 1.04, 0.52],
      norm: [-0.06, 0.24, 0.97],
      handle: [-0.52, 0.26, 0.81],
      pole: [0.74, -0.66, -0.15],
      leftHand: [-0.30, 1.10, 0.28],
      twist: -0.14,
      lean: 0.24,
      crouch: 0.08,
    },
    follow: {
      pos: [-0.14, 1.24, 0.46],
      norm: [-0.45, 0.12, 0.88],
      handle: [-0.78, 0.45, 0.42],
      pole: [0.52, -0.74, 0.28],
      leftHand: [-0.34, 1.04, 0.22],
      twist: -0.34,
      lean: 0.18,
      crouch: 0.05,
    },
  },

  // 10. Forehand Sidespin Left (hook wrap right-to-left around the ball)
  fh_side_l: {
    prep: {
      pos: [0.54, 1.00, 0.20],
      norm: [-0.45, -0.10, 0.88],
      handle: [0.40, 0.65, 0.64],
      pole: [0.80, -0.58, -0.30],
      leftHand: [-0.16, 1.08, 0.42],
      twist: 0.56,
      lean: 0.22,
      crouch: 0.10,
    },
    hit: {
      pos: [0.14, 1.08, 0.56],
      norm: [-0.52, -0.15, 0.84],
      handle: [-0.25, 0.85, 0.46],
      pole: [0.72, -0.65, -0.10],
      leftHand: [-0.38, 1.02, 0.20],
      twist: -0.24,
      lean: 0.22,
      crouch: 0.06,
    },
    follow: {
      pos: [-0.28, 1.18, 0.44],
      norm: [-0.78, -0.12, 0.61],
      handle: [-0.62, 0.72, 0.30],
      pole: [0.45, -0.78, 0.38],
      leftHand: [-0.42, 0.96, 0.14],
      twist: -0.54,
      lean: 0.18,
      crouch: 0.05,
    },
  },

  // 11. Backhand Sidespin Left (inside-out lateral whip)
  bh_side_l: {
    prep: {
      pos: [-0.22, 1.02, 0.28],
      norm: [0.55, 0.14, -0.82],
      handle: [-0.72, 0.58, 0.38],
      pole: [0.52, -0.70, 0.48],
      leftHand: [-0.38, 1.02, 0.18],
      twist: -0.36,
      lean: 0.24,
      crouch: 0.10,
    },
    hit: {
      pos: [0.06, 1.10, 0.58],
      norm: [0.42, 0.16, -0.89],
      handle: [-0.60, 0.70, 0.38],
      pole: [0.65, -0.65, 0.32],
      leftHand: [-0.38, 1.02, 0.16],
      twist: 0.18,
      lean: 0.20,
      crouch: 0.06,
    },
    follow: {
      pos: [0.42, 1.16, 0.48],
      norm: [-0.12, 0.15, -0.98],
      handle: [-0.20, 0.85, 0.48],
      pole: [0.80, -0.58, 0.05],
      leftHand: [-0.32, 1.00, 0.22],
      twist: 0.44,
      lean: 0.16,
      crouch: 0.05,
    },
  },

  // 12. Forehand Sidespin Right (reverse fade brush)
  fh_side_r: {
    prep: {
      pos: [0.32, 0.96, 0.26],
      norm: [0.35, 0.10, 0.93],
      handle: [-0.45, 0.72, 0.52],
      pole: [0.72, -0.68, -0.25],
      leftHand: [-0.22, 1.06, 0.38],
      twist: 0.36,
      lean: 0.24,
      crouch: 0.10,
    },
    hit: {
      pos: [0.28, 1.10, 0.56],
      norm: [0.48, 0.06, 0.87],
      handle: [0.22, 0.82, 0.52],
      pole: [0.78, -0.60, -0.15],
      leftHand: [-0.34, 1.02, 0.22],
      twist: -0.06,
      lean: 0.22,
      crouch: 0.06,
    },
    follow: {
      pos: [0.44, 1.24, 0.46],
      norm: [0.62, 0.08, 0.78],
      handle: [0.55, 0.72, 0.42],
      pole: [0.82, -0.55, -0.18],
      leftHand: [-0.36, 1.00, 0.20],
      twist: 0.16,
      lean: 0.16,
      crouch: 0.04,
    },
  },

  // 13. Backhand Sidespin Right (banana flick / side-hook)
  bh_side_r: {
    prep: {
      pos: [-0.24, 0.96, 0.34],
      norm: [-0.35, 0.24, -0.90],
      handle: [-0.82, 0.45, 0.35],
      pole: [0.55, -0.70, 0.46],
      leftHand: [-0.38, 1.04, 0.18],
      twist: -0.34,
      lean: 0.26,
      crouch: 0.12,
    },
    hit: {
      pos: [0.10, 1.12, 0.56],
      norm: [-0.46, 0.20, -0.86],
      handle: [-0.55, 0.75, 0.36],
      pole: [0.70, -0.62, 0.28],
      leftHand: [-0.38, 1.02, 0.16],
      twist: 0.22,
      lean: 0.20,
      crouch: 0.06,
    },
    follow: {
      pos: [0.40, 1.26, 0.44],
      norm: [-0.62, 0.15, -0.77],
      handle: [-0.22, 0.88, 0.42],
      pole: [0.80, -0.58, 0.08],
      leftHand: [-0.32, 1.00, 0.22],
      twist: 0.42,
      lean: 0.15,
      crouch: 0.04,
    },
  },

  // 14. Forehand Drop Shot / Dejada (delicate cushioned touch near net)
  fh_drop: {
    prep: {
      pos: [0.24, 1.06, 0.44],
      norm: [0.10, 0.68, 0.72],
      handle: [-0.55, 0.30, 0.78],
      pole: [0.74, -0.66, -0.15],
      leftHand: [-0.26, 1.06, 0.34],
      twist: 0.14,
      lean: 0.28,
      crouch: 0.12,
    },
    hit: {
      pos: [0.16, 0.98, 0.58],
      norm: [0.06, 0.78, 0.62],
      handle: [-0.64, 0.18, 0.74],
      pole: [0.70, -0.70, -0.05],
      leftHand: [-0.28, 1.04, 0.30],
      twist: -0.04,
      lean: 0.32,
      crouch: 0.14,
    },
    follow: {
      pos: [0.12, 0.96, 0.56],
      norm: [0.08, 0.80, 0.59],
      handle: [-0.66, 0.15, 0.73],
      pole: [0.68, -0.72, -0.05],
      leftHand: [-0.28, 1.04, 0.30],
      twist: -0.06,
      lean: 0.30,
      crouch: 0.12,
    },
  },

  // 15. Backhand Drop Shot / Dejada (soft open touch right over the table)
  bh_drop: {
    prep: {
      pos: [-0.10, 1.06, 0.44],
      norm: [0.12, -0.66, -0.74],
      handle: [-0.82, 0.22, 0.52],
      pole: [0.58, -0.70, 0.38],
      leftHand: [-0.34, 1.06, 0.24],
      twist: -0.12,
      lean: 0.28,
      crouch: 0.12,
    },
    hit: {
      pos: [0.00, 0.98, 0.58],
      norm: [0.06, -0.78, -0.62],
      handle: [-0.78, 0.12, 0.61],
      pole: [0.62, -0.68, 0.32],
      leftHand: [-0.34, 1.04, 0.24],
      twist: 0.04,
      lean: 0.32,
      crouch: 0.14,
    },
    follow: {
      pos: [0.04, 0.96, 0.56],
      norm: [0.02, -0.80, -0.60],
      handle: [-0.76, 0.10, 0.64],
      pole: [0.64, -0.68, 0.30],
      leftHand: [-0.34, 1.04, 0.24],
      twist: 0.06,
      lean: 0.30,
      crouch: 0.12,
    },
  },

  // 16. Forehand Lunge / Estirada (deep sideways reach)
  fh_lunge: {
    prep: {
      pos: [0.60, 0.88, 0.24],
      norm: [-0.10, 0.35, 0.93],
      handle: [0.72, 0.08, 0.69],
      pole: [0.82, -0.58, -0.25],
      leftHand: [-0.46, 1.08, 0.16],
      twist: 0.56,
      lean: 0.36,
      crouch: 0.30,
      sideLean: -0.32,
      lungeX: 0.16,
      lungeZ: 0.04,
    },
    hit: {
      pos: [0.64, 0.92, 0.54],
      norm: [-0.08, 0.42, 0.90],
      handle: [0.64, 0.16, 0.75],
      pole: [0.84, -0.54, -0.15],
      leftHand: [-0.56, 1.12, 0.02],
      twist: 0.22,
      lean: 0.42,
      crouch: 0.34,
      sideLean: -0.38,
      lungeX: 0.22,
      lungeZ: 0.14,
    },
    follow: {
      pos: [0.36, 1.16, 0.48],
      norm: [-0.30, 0.32, 0.89],
      handle: [-0.15, 0.50, 0.85],
      pole: [0.76, -0.62, -0.10],
      leftHand: [-0.50, 1.04, 0.10],
      twist: -0.18,
      lean: 0.32,
      crouch: 0.22,
      sideLean: -0.22,
      lungeX: 0.12,
      lungeZ: 0.10,
    },
  },

  // 17. Backhand Lunge / Estirada (reaching across to the left side)
  bh_lunge: {
    prep: {
      pos: [-0.42, 0.88, 0.30],
      norm: [0.24, -0.35, -0.90],
      handle: [-0.90, 0.10, 0.42],
      pole: [0.42, -0.74, 0.52],
      leftHand: [-0.52, 1.00, 0.04],
      twist: -0.58,
      lean: 0.36,
      crouch: 0.30,
      sideLean: 0.32,
      lungeX: -0.16,
      lungeZ: 0.04,
    },
    hit: {
      pos: [-0.38, 0.94, 0.58],
      norm: [0.16, -0.42, -0.89],
      handle: [-0.88, 0.18, 0.44],
      pole: [0.48, -0.70, 0.50],
      leftHand: [-0.56, 1.06, -0.02],
      twist: -0.30,
      lean: 0.42,
      crouch: 0.34,
      sideLean: 0.38,
      lungeX: -0.22,
      lungeZ: 0.14,
    },
    follow: {
      pos: [-0.02, 1.14, 0.54],
      norm: [-0.06, -0.35, -0.93],
      handle: [-0.72, 0.36, 0.58],
      pole: [0.64, -0.68, 0.32],
      leftHand: [-0.46, 1.02, 0.10],
      twist: 0.12,
      lean: 0.30,
      crouch: 0.22,
      sideLean: 0.20,
      lungeX: -0.10,
      lungeZ: 0.10,
    },
  },

  // 18. Forehand Defensive Lob / Globo (deep low crouch -> sky-high upward lift!)
  fh_lob: {
    prep: {
      pos: [0.54, 0.60, 0.12],
      norm: [-0.10, 0.66, 0.74],
      handle: [0.64, -0.42, 0.64],
      pole: [0.66, -0.74, -0.35],
      leftHand: [-0.16, 0.88, 0.40],
      twist: 0.62,
      lean: 0.42,
      crouch: 0.36,
      sideLean: -0.14,
      lungeX: 0.10,
      lungeZ: -0.08,
    },
    hit: {
      pos: [0.22, 1.06, 0.52],
      norm: [-0.08, 0.78, 0.62],
      handle: [-0.35, 0.44, 0.82],
      pole: [0.74, -0.66, -0.10],
      leftHand: [-0.42, 1.08, 0.16],
      twist: -0.16,
      lean: 0.18,
      crouch: 0.10,
      sideLean: 0.04,
      lungeX: -0.02,
      lungeZ: 0.10,
    },
    follow: {
      pos: [-0.14, 1.74, 0.34],
      norm: [-0.36, 0.62, 0.70],
      handle: [-0.42, 0.90, 0.14],
      pole: [0.52, -0.66, 0.48],
      leftHand: [-0.48, 0.90, 0.04],
      twist: -0.52,
      lean: -0.06,
      crouch: -0.06,
      sideLean: 0.14,
      lungeX: -0.08,
      lungeZ: 0.12,
    },
  },

  // 19. Backhand Defensive Lob / Globo (deep crouch -> sky-high backhand scoop)
  bh_lob: {
    prep: {
      pos: [-0.28, 0.62, 0.26],
      norm: [0.20, -0.62, -0.76],
      handle: [-0.86, -0.34, 0.38],
      pole: [0.50, -0.74, 0.46],
      leftHand: [-0.42, 0.88, 0.12],
      twist: -0.46,
      lean: 0.42,
      crouch: 0.36,
      sideLean: 0.14,
      lungeX: -0.08,
      lungeZ: -0.08,
    },
    hit: {
      pos: [0.02, 1.08, 0.52],
      norm: [0.10, -0.76, -0.64],
      handle: [-0.72, 0.42, 0.55],
      pole: [0.64, -0.66, 0.34],
      leftHand: [-0.44, 1.04, 0.08],
      twist: 0.18,
      lean: 0.16,
      crouch: 0.10,
      sideLean: -0.04,
      lungeX: 0.02,
      lungeZ: 0.10,
    },
    follow: {
      pos: [0.36, 1.72, 0.38],
      norm: [-0.22, -0.62, -0.75],
      handle: [-0.20, 0.94, 0.28],
      pole: [0.78, -0.52, 0.20],
      leftHand: [-0.40, 0.92, 0.12],
      twist: 0.48,
      lean: -0.06,
      crouch: -0.06,
      sideLean: -0.14,
      lungeX: 0.08,
      lungeZ: 0.12,
    },
  },

  // 20. Forehand Desperate Dig (recoiling hard under heavy smash!)
  fh_desperate: {
    prep: {
      pos: [0.52, 0.80, 0.10],
      norm: [-0.14, 0.48, 0.86],
      handle: [0.60, -0.14, 0.79],
      pole: [0.76, -0.64, -0.40],
      leftHand: [-0.44, 1.18, 0.14],
      twist: 0.52,
      lean: 0.02,
      crouch: 0.34,
      sideLean: -0.26,
      lungeX: 0.12,
      lungeZ: -0.14,
    },
    hit: {
      pos: [0.38, 0.94, 0.36],
      norm: [-0.06, 0.60, 0.80],
      handle: [0.22, 0.22, 0.95],
      pole: [0.80, -0.60, -0.25],
      leftHand: [-0.52, 1.24, 0.02],
      twist: 0.24,
      lean: -0.04,
      crouch: 0.38,
      sideLean: -0.32,
      lungeX: 0.16,
      lungeZ: -0.12,
    },
    follow: {
      pos: [0.22, 1.32, 0.22],
      norm: [-0.20, 0.52, 0.83],
      handle: [-0.24, 0.72, 0.65],
      pole: [0.72, -0.68, -0.20],
      leftHand: [-0.54, 1.26, -0.04],
      twist: 0.06,
      lean: -0.06,
      crouch: 0.30,
      sideLean: -0.24,
      lungeX: 0.10,
      lungeZ: -0.16,
    },
  },

  // 21. Backhand Desperate Dig (recoiling back under heavy smash!)
  bh_desperate: {
    prep: {
      pos: [-0.30, 0.82, 0.18],
      norm: [0.22, -0.48, -0.85],
      handle: [-0.86, 0.04, 0.50],
      pole: [0.48, -0.74, 0.48],
      leftHand: [-0.50, 1.18, 0.04],
      twist: -0.48,
      lean: 0.02,
      crouch: 0.34,
      sideLean: 0.26,
      lungeX: -0.12,
      lungeZ: -0.14,
    },
    hit: {
      pos: [-0.14, 0.96, 0.38],
      norm: [0.12, -0.60, -0.79],
      handle: [-0.80, 0.20, 0.56],
      pole: [0.56, -0.70, 0.42],
      leftHand: [-0.54, 1.24, -0.02],
      twist: -0.20,
      lean: -0.04,
      crouch: 0.38,
      sideLean: 0.32,
      lungeX: -0.16,
      lungeZ: -0.12,
    },
    follow: {
      pos: [0.18, 1.30, 0.28],
      norm: [-0.10, -0.52, -0.85],
      handle: [-0.52, 0.68, 0.52],
      pole: [0.68, -0.66, 0.25],
      leftHand: [-0.48, 1.22, 0.06],
      twist: 0.14,
      lean: -0.06,
      crouch: 0.30,
      sideLean: 0.22,
      lungeX: -0.08,
      lungeZ: -0.16,
    },
  },

  // 22. Forehand Edge Dive / Sprint Reach (dramatic full-body wide lunge!)
  fh_dive: {
    prep: {
      pos: [0.70, 0.76, 0.22],
      norm: [-0.12, 0.50, 0.86],
      handle: [0.82, -0.14, 0.56],
      pole: [0.88, -0.48, -0.20],
      leftHand: [-0.56, 1.18, -0.04],
      twist: 0.68,
      lean: 0.40,
      crouch: 0.38,
      sideLean: -0.46,
      lungeX: 0.26,
      lungeZ: 0.06,
    },
    hit: {
      pos: [0.76, 0.80, 0.52],
      norm: [-0.05, 0.60, 0.80],
      handle: [0.80, 0.02, 0.60],
      pole: [0.88, -0.46, -0.10],
      leftHand: [-0.62, 1.24, -0.10],
      twist: 0.42,
      lean: 0.46,
      crouch: 0.42,
      sideLean: -0.52,
      lungeX: 0.32,
      lungeZ: 0.18,
    },
    follow: {
      pos: [0.58, 1.04, 0.42],
      norm: [-0.22, 0.46, 0.86],
      handle: [0.46, 0.36, 0.81],
      pole: [0.82, -0.55, -0.15],
      leftHand: [-0.54, 1.14, 0.04],
      twist: 0.14,
      lean: 0.36,
      crouch: 0.32,
      sideLean: -0.36,
      lungeX: 0.20,
      lungeZ: 0.12,
    },
  },

  // 23. Backhand Edge Dive / Sprint Reach (dramatic wide backhand dive!)
  bh_dive: {
    prep: {
      pos: [-0.54, 0.76, 0.28],
      norm: [0.26, -0.48, -0.84],
      handle: [-0.92, -0.10, 0.38],
      pole: [0.36, -0.76, 0.54],
      leftHand: [-0.56, 1.12, -0.06],
      twist: -0.72,
      lean: 0.40,
      crouch: 0.38,
      sideLean: 0.46,
      lungeX: -0.26,
      lungeZ: 0.06,
    },
    hit: {
      pos: [-0.52, 0.82, 0.56],
      norm: [0.16, -0.60, -0.78],
      handle: [-0.90, 0.04, 0.43],
      pole: [0.40, -0.74, 0.52],
      leftHand: [-0.60, 1.18, -0.10],
      twist: -0.50,
      lean: 0.46,
      crouch: 0.42,
      sideLean: 0.52,
      lungeX: -0.32,
      lungeZ: 0.18,
    },
    follow: {
      pos: [-0.20, 1.06, 0.48],
      norm: [-0.06, -0.44, -0.90],
      handle: [-0.78, 0.28, 0.56],
      pole: [0.58, -0.68, 0.40],
      leftHand: [-0.50, 1.08, 0.06],
      twist: -0.12,
      lean: 0.34,
      crouch: 0.30,
      sideLean: 0.32,
      lungeX: -0.18,
      lungeZ: 0.12,
    },
  },

  // 24. Mishit / Overload Error (wild off-balance spin-out recoil!)
  mishit: {
    prep: {
      pos: [0.62, 1.46, -0.02],
      norm: [-0.34, -0.10, 0.94],
      handle: [0.62, 0.64, 0.46],
      pole: [0.88, -0.34, -0.42],
      leftHand: [-0.14, 1.30, 0.38],
      twist: 0.92,
      lean: 0.08,
      crouch: 0.22,
      sideLean: -0.26,
      lungeX: 0.12,
      lungeZ: -0.10,
    },
    hit: {
      pos: [0.18, 1.38, 0.48],
      norm: [-0.28, 0.46, 0.84],
      handle: [-0.22, 0.76, 0.61],
      pole: [0.76, -0.58, -0.15],
      leftHand: [-0.52, 1.24, 0.02],
      twist: -0.48,
      lean: -0.04,
      crouch: 0.04,
      sideLean: 0.26,
      lungeX: -0.08,
      lungeZ: -0.06,
    },
    follow: {
      pos: [-0.38, 1.10, 0.20],
      norm: [-0.78, 0.34, 0.52],
      handle: [-0.86, 0.24, 0.45],
      pole: [0.38, -0.82, 0.42],
      leftHand: [-0.54, 1.08, -0.06],
      twist: -0.86,
      lean: -0.06,
      crouch: 0.16,
      sideLean: 0.34,
      lungeX: -0.16,
      lungeZ: -0.14,
    },
  },
};

function lerpArr3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function lerpPose(a, b, t) {
  const s = THREE.MathUtils.clamp(t, 0, 1);
  const aSide = a.sideLean || 0;
  const bSide = b.sideLean || 0;
  const aLX = a.lungeX || 0;
  const bLX = b.lungeX || 0;
  const aLZ = a.lungeZ || 0;
  const bLZ = b.lungeZ || 0;
  return {
    pos: lerpArr3(a.pos, b.pos, s),
    norm: lerpArr3(a.norm, b.norm, s),
    handle: lerpArr3(a.handle, b.handle, s),
    pole: lerpArr3(a.pole, b.pole, s),
    leftHand: lerpArr3(a.leftHand, b.leftHand, s),
    twist: a.twist + (b.twist - a.twist) * s,
    lean: a.lean + (b.lean - a.lean) * s,
    crouch: a.crouch + (b.crouch - a.crouch) * s,
    sideLean: aSide + (bSide - aSide) * s,
    lungeX: aLX + (bLX - aLX) * s,
    lungeZ: aLZ + (bLZ - aLZ) * s,
  };
}

function makeBasisQuat(xAxis, yAxis, zAxis) {
  const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

export class Arena3D {
  constructor(mountEl, tableSpec) {
    this.mountEl = mountEl;
    this.table = tableSpec;
    this.showAimReticle = false;
    this.shakeAmount = 0;
    this.fovPunch = 0;
    this.bounceRingLife = 0;
    this.squashTimer = 0;
    this.menuOrbitAngle = 0.55;
    this.flashTimer = 0;
    this.animClock = 0;
    this.clock = new THREE.Clock();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090b10);
    this.scene.fog = new THREE.FogExp2(0x090b10, 0.042);

    this.baseFov = 46;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, 16 / 10, 0.05, 50);
    this.camera.position.set(0, 1.54, 3.05);
    this.camera.lookAt(0, 0.08, -0.35);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    mountEl.appendChild(this.renderer.domElement);

    this._setupLights();
    this._buildUndergroundArena();
    this._buildTable();
    this._buildScoreboard3D();
    this._buildDustMotes();

    // Load rigged Blender PS2 player models (.glb) driven by 100% procedural IK & physics!
    this.playerModels = [
      this._createGLTFPlayerSlot(0, '/models/player_p1.glb', 0xdc2626, 0x141414),
      this._createGLTFPlayerSlot(1, '/models/player_p2.glb', 0x141414, 0xdc2626),
    ];
    this.scene.add(this.playerModels[0].root);
    this.scene.add(this.playerModels[1].root);

    this._buildBallAndEffects();
    this._buildAimReticle();
    this._buildParticlePool();

    this.smoothBall = new THREE.Vector3(0, 0.25, 1.2);
    this.smoothAvatarPos = [
      new THREE.Vector3(0, this.table.floorY, 1.48),
      new THREE.Vector3(0, this.table.floorY, -1.48),
    ];
    this.smoothPadPos = [
      new THREE.Vector3(0.22, 0.24, 1.26),
      new THREE.Vector3(-0.22, 0.24, -1.26),
    ];
    this.stridePhase = [0, 0];
    this.trailHistory = [];
    this.lastScoreKey = '';

    this.resize();
  }

  _createChargeHalo() {
    const r = 0.082;
    return new THREE.Mesh(
      new THREE.RingGeometry(r + 0.006, r + 0.022, 32),
      new THREE.MeshBasicMaterial({
        color: SPIN_COLORS.topspin,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
  }

  _createGLTFPlayerSlot(slot, url, frontColor, backColor) {
    const root = new THREE.Group();
    root.position.set(0, this.table.floorY, slot === 0 ? 1.48 : -1.48);
    root.rotation.y = slot === 0 ? Math.PI : 0;

    const chargeHalo = this._createChargeHalo();

    const record = {
      root,
      bones: {},
      restRot: {},
      restPos: {},
      materials: [],
      paddleMaterials: [],
      currentOpacity: 1.0,
      armMeta: null,
      animPose: null,
      chargeHalo,
      lastHitSeq: 0,
      contactPos: new THREE.Vector3(),
      contactTimer: 0,
      justHit: false,
      bladeWorldPos: new THREE.Vector3(),
      bladeWorldNorm: new THREE.Vector3(0, 0, -1),
      bladeWorldSide: new THREE.Vector3(1, 0, 0),
      swingTrail: [],
      loaded: false,
    };

    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        const paddleNames = new Set(['PaddleBlade', 'PaddleHandle', 'PaddleRed', 'PaddleBlack']);
        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
              const mats = Array.isArray(obj.material)
                ? obj.material.map((m) => m.clone())
                : [obj.material.clone()];
              obj.material = Array.isArray(obj.material) ? mats : mats[0];
              const isPaddle = paddleNames.has(obj.name);
              for (const m of mats) {
                (isPaddle ? record.paddleMaterials : record.materials).push(m);
              }
            }
          }
          if (obj.name) {
            // Store under both sanitized GLTFLoader name ("HandR") and dotted Blender name ("Hand.R")
            record.bones[obj.name] = obj;
            record.restRot[obj.name] = obj.quaternion.clone();
            record.restPos[obj.name] = obj.position.clone();
            if (/[RL]$/.test(obj.name) && !obj.name.includes('.')) {
              const dotted = obj.name.slice(0, -1) + '.' + obj.name.slice(-1);
              if (!record.bones[dotted]) {
                record.bones[dotted] = obj;
                record.restRot[dotted] = obj.quaternion.clone();
                record.restPos[dotted] = obj.position.clone();
              }
            }
          }
        });
        root.add(model);
        root.updateMatrixWorld(true);

        // Measure exact bone lengths & shakehand paddle rest frame directly from the loaded GLB!
        const handR = record.bones['Hand.R'];
        const foreR = record.bones['Forearm.R'];
        const foreL = record.bones['Forearm.L'];
        const handL = record.bones['Hand.L'];
        const bladeObj = record.bones['PaddleBlade'];
        const handleObj = record.bones['PaddleHandle'];
        const redObj = record.bones['PaddleRed'];
        const blkObj = record.bones['PaddleBlack'];

        if (handR && foreR && bladeObj && handleObj && redObj && blkObj) {
          const handInv = handR.matrixWorld.clone().invert();
          const pBladeLocal = new THREE.Vector3();
          const pHandleLocal = new THREE.Vector3();
          const pRedLocal = new THREE.Vector3();
          const pBlkLocal = new THREE.Vector3();
          bladeObj.getWorldPosition(pBladeLocal).applyMatrix4(handInv);
          handleObj.getWorldPosition(pHandleLocal).applyMatrix4(handInv);
          redObj.getWorldPosition(pRedLocal).applyMatrix4(handInv);
          blkObj.getWorldPosition(pBlkLocal).applyMatrix4(handInv);

          const bladeNormalLocal = pRedLocal.clone().sub(pBlkLocal).normalize();
          const bladeHandleRaw = pBladeLocal.clone().sub(pHandleLocal).normalize();
          const bladeHandleLocal = bladeHandleRaw
            .clone()
            .addScaledVector(bladeNormalLocal, -bladeHandleRaw.dot(bladeNormalLocal))
            .normalize();
          const bladeSideLocal = new THREE.Vector3()
            .crossVectors(bladeHandleLocal, bladeNormalLocal)
            .normalize();

          const qBladeRestLocal = makeBasisQuat(bladeSideLocal, bladeHandleLocal, bladeNormalLocal);
          const qBladeRestLocalInv = qBladeRestLocal.clone().invert();

          // Mount charge halo directly onto the paddle blade inside Hand.R!
          chargeHalo.position.copy(pBladeLocal);
          chargeHalo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bladeNormalLocal);
          handR.add(chargeHalo);

          record.armMeta = {
            L1R: foreR.position.length(),
            L2R: handR.position.length(),
            L1L: foreL ? foreL.position.length() : 0.27,
            L2L: handL ? handL.position.length() : 0.25,
            pBladeLocal,
            qBladeRestLocalInv,
            upperRAxis: foreR.position.clone().normalize(),
            foreRAxis: handR.position.clone().normalize(),
            upperLAxis: foreL ? foreL.position.clone().normalize() : new THREE.Vector3(0, 0, -1),
            foreLAxis: handL ? handL.position.clone().normalize() : new THREE.Vector3(0, 0, -1),
          };
        }

        record.loaded = true;
      },
      undefined,
      (err) => console.error(`Error loading ${url}:`, err)
    );

    return record;
  }

  _setBoneEuler(rec, boneName, rx, ry, rz) {
    const bone = rec.bones[boneName];
    const rest = rec.restRot[boneName];
    if (!bone || !rest) return;
    const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
    bone.quaternion.copy(rest).multiply(delta);
  }

  _orientBoneTwistFree(bone, localAxis, worldStart, worldEnd, worldPoleHint) {
    // Aligns bone's exact child-direction axis (localAxis) from worldStart -> worldEnd
    // while keeping its bend plane locked to worldPoleHint (ZERO weird arm twisting!).
    const parentWorldQuat = new THREE.Quaternion();
    bone.parent.getWorldQuaternion(parentWorldQuat);
    const parentInv = parentWorldQuat.clone().invert();

    const dirL = worldEnd.clone().sub(worldStart).normalize().applyQuaternion(parentInv).normalize();
    const poleL = worldPoleHint.clone().applyQuaternion(parentInv);
    const bendL = poleL.addScaledVector(dirL, -poleL.dot(dirL));
    if (bendL.lengthSq() < 1e-6) {
      bendL.set(1, 0, 0).addScaledVector(dirL, -dirL.x);
    }
    bendL.normalize();
    const crossL = new THREE.Vector3().crossVectors(dirL, bendL).normalize();

    const restRef = Math.abs(localAxis.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const restBend = restRef.clone().addScaledVector(localAxis, -restRef.dot(localAxis)).normalize();
    const restCross = new THREE.Vector3().crossVectors(localAxis, restBend).normalize();

    const qTarget = makeBasisQuat(dirL, bendL, crossL);
    const qRest = makeBasisQuat(localAxis, restBend, restCross);
    bone.quaternion.copy(qTarget).multiply(qRest.invert());
  }

  _solveTwoBoneArmIK(upperBone, foreBone, upperAxis, foreAxis, L1, L2, targetWorld, poleWorld) {
    upperBone.parent.updateMatrixWorld(true);
    const S = new THREE.Vector3();
    upperBone.getWorldPosition(S);

    const toT = targetWorld.clone().sub(S);
    const rawDist = toT.length();
    const d = THREE.MathUtils.clamp(rawDist, 0.12, L1 + L2 - 0.008);
    const dir = rawDist > 1e-5 ? toT.divideScalar(rawDist) : new THREE.Vector3(0, -1, 0);
    const clampedT = S.clone().addScaledVector(dir, d);

    const perp = poleWorld.clone().addScaledVector(dir, -poleWorld.dot(dir));
    if (perp.lengthSq() < 1e-6) {
      perp.set(0, -1, 0).addScaledVector(dir, dir.y);
    }
    perp.normalize();

    const along = (L1 * L1 + d * d - L2 * L2) / (2 * d);
    const out = Math.sqrt(Math.max(0, L1 * L1 - along * along));
    const E = S.clone().addScaledVector(dir, along).addScaledVector(perp, out);

    this._orientBoneTwistFree(upperBone, upperAxis, S, E, perp);
    upperBone.updateMatrixWorld(true);
    this._orientBoneTwistFree(foreBone, foreAxis, E, clampedT, perp);
    foreBone.updateMatrixWorld(true);
    return { S, E, W: clampedT };
  }

  _evaluateStrokePose(rec, i, ps, ballPos, gameStatus, serverSlot) {
    const zSign = i === 0 ? 1 : -1;
    const stance = ps.stance === 'backhand' ? 'bh' : 'fh';

    // Determine active stroke key for charging or swinging
    let activeKey = ps.shotType || `${stance}_drive`;
    if (!(activeKey in STROKE_LIBRARY)) activeKey = `${stance}_drive`;

    // 0. Dramatic mood poses (net-cord stun, point celebration, frustration)
    if ((ps.swing || 0) <= 0.005) {
      if (ps.mood === 'net_stun') {
        const recoil = Math.sin(this.animClock * 18) * 0.025;
        const p = lerpPose(NET_STUN_POSE, NET_STUN_POSE, 0);
        p.pos[1] += recoil;
        return p;
      }
      if (ps.mood === 'celebrate' && (gameStatus === 'point_pause' || gameStatus === 'set_pause')) {
        const pump = Math.sin(this.animClock * 14) * 0.085;
        const hop = Math.abs(Math.sin(this.animClock * 7)) * 0.07;
        const p = lerpPose(CELEBRATE_POSE, CELEBRATE_POSE, 0);
        p.leftHand[1] += pump;
        p.pos[1] += pump * 0.6;
        p.crouch -= hop;
        p.twist += Math.sin(this.animClock * 7) * 0.12;
        return p;
      }
      if (ps.mood === 'frustrated' && (gameStatus === 'point_pause' || gameStatus === 'set_pause')) {
        const slump = Math.sin(this.animClock * 4.5) * 0.02;
        const p = lerpPose(FRUSTRATED_POSE, FRUSTRATED_POSE, 0);
        p.pos[1] += slump;
        p.sideLean += Math.sin(this.animClock * 6) * 0.05;
        return p;
      }
    }

    // 1. Active swing animation (progress u: 0 -> 1)
    if ((ps.swing || 0) > 0.005) {
      const stroke = STROKE_LIBRARY[activeKey];
      const u = THREE.MathUtils.clamp(1.0 - ps.swing, 0, 1);
      const isContactSwing = rec.contactTimer > 0;
      let pose;
      let contactLock = 0;

      if (isContactSwing) {
        // Contact-synchronized explosive whip:
        // u: 0.00 -> 0.16 snaps immediately onto exact 3D ball contact & brushes through
        // u: 0.16 -> 0.66 explodes violently into dramatic follow-through
        // u: 0.66 -> 1.00 springs back to athletic ready stance
        if (u < 0.16) {
          const k = 1 - Math.pow(1 - u / 0.16, 3);
          pose = lerpPose(stroke.prep, stroke.hit, 0.35 + k * 0.65);
          contactLock = 1.0;
        } else if (u < 0.66) {
          const t = (u - 0.16) / 0.50;
          const k = 1 - Math.pow(1 - t, 2.35);
          pose = lerpPose(stroke.hit, stroke.follow, k);
          contactLock = Math.max(0, 1 - t * 3.4);
        } else {
          const k = THREE.MathUtils.smoothstep((u - 0.66) / 0.34, 0, 1);
          pose = lerpPose(stroke.follow, READY_POSE, k);
        }
      } else {
        // Early / air swing before contact
        if (u < 0.28) {
          const k = 1 - Math.pow(1 - u / 0.28, 2.4);
          pose = lerpPose(stroke.prep, stroke.hit, k);
          contactLock = k * 0.65;
        } else if (u < 0.68) {
          const t = (u - 0.28) / 0.40;
          const k = 1 - Math.pow(1 - t, 2.2);
          pose = lerpPose(stroke.hit, stroke.follow, k);
          contactLock = (1 - t) * 0.45;
        } else {
          const k = THREE.MathUtils.smoothstep((u - 0.68) / 0.32, 0, 1);
          pose = lerpPose(stroke.follow, READY_POSE, k);
        }
      }

      // Lock paddle rubber face 1:1 onto the exact 3D ball contact point (X, Y, AND Z)!
      const targetPt = isContactSwing ? rec.contactPos : ballPos;
      if (contactLock > 0.01 && targetPt) {
        const rootPos = rec.root.position;
        const relR = (targetPt.x - rootPos.x) * zSign;
        const relU = targetPt.y - rootPos.y;
        const relF = (rootPos.z - targetPt.z) * zSign;

        // Offset paddle center behind the ball along hitting rubber normal so ball kisses the rubber flush!
        const hitFaceSign = activeKey.startsWith('bh_') ? -1 : 1;
        const nLen = Math.hypot(pose.norm[0], pose.norm[1], pose.norm[2]) || 1;
        const offset = this.table.ballRadius + 0.008;
        const fR = (pose.norm[0] / nLen) * hitFaceSign;
        const fU = (pose.norm[1] / nLen) * hitFaceSign;
        const fF = (pose.norm[2] / nLen) * hitFaceSign;

        const targetR = THREE.MathUtils.clamp(relR - fR * offset, -0.78, 0.92);
        const targetU = THREE.MathUtils.clamp(relU - fU * offset, 0.58, 1.74);
        const targetF = THREE.MathUtils.clamp(relF - fF * offset, 0.22, 0.78);

        pose.pos[0] = THREE.MathUtils.lerp(pose.pos[0], targetR, contactLock);
        pose.pos[1] = THREE.MathUtils.lerp(pose.pos[1], targetU, contactLock);
        pose.pos[2] = THREE.MathUtils.lerp(pose.pos[2], targetF, contactLock);

        // Dynamic full-body lunge toward wide or deep balls so 2-bone arm IK ALWAYS reaches the ball!
        if (targetR > 0.46) {
          const extraR = Math.min(0.32, (targetR - 0.46) * 0.78) * contactLock;
          pose.lungeX += extraR;
          pose.sideLean -= extraR * 1.1;
        } else if (targetR < -0.20) {
          const extraL = Math.min(0.32, (-0.20 - targetR) * 0.78) * contactLock;
          pose.lungeX -= extraL;
          pose.sideLean += extraL * 1.1;
        }
        if (targetF > 0.54) {
          const extraF = Math.min(0.24, (targetF - 0.54) * 0.82) * contactLock;
          pose.lungeZ += extraF;
          pose.lean += extraF * 0.5;
        }
      }
      return pose;
    }

    // 2. Serve preparation & left-hand ball toss
    if (serverSlot === i && (gameStatus === 'serving' || gameStatus === 'serve_toss')) {
      const base = gameStatus === 'serve_toss' ? SERVE_TOSS_POSE : SERVE_READY_POSE;
      const pose = lerpPose(base, base, 0);
      if (ballPos) {
        const relR = THREE.MathUtils.clamp((ballPos.x - ps.x) * zSign, -0.32, 0.16);
        const relU = THREE.MathUtils.clamp(ballPos.y - this.table.floorY - 0.04, 0.94, 1.48);
        pose.leftHand = [relR, relU, 0.44];
      }
      return pose;
    }

    // 3. Charging / Backswing (matches exact stroke about to be unleashed!)
    if (ps.cocking && (ps.cockAmount || 0) > 0.02) {
      const isSmash = ps.focusArmed || (ps.cockMode === 'topspin' && ps.cockAmount >= 0.72);
      const chargeKey = isSmash
        ? `${stance}_smash`
        : ps.cockMode === 'drop'
          ? `${stance}_drop`
          : ps.cockMode === 'left'
            ? `${stance}_side_l`
            : ps.cockMode === 'right'
              ? `${stance}_side_r`
              : ps.cockMode === 'backspin'
                ? `${stance}_chop`
                : `${stance}_drive`;
      const stroke = STROKE_LIBRARY[chargeKey] || STROKE_LIBRARY.fh_drive;
      const k = THREE.MathUtils.smoothstep(ps.cockAmount, 0, 1);
      const pose = lerpPose(READY_POSE, stroke.prep, k);
      // Dramatic high-tension jitter when in Rockstar red-zone overload!
      if ((ps.overload || 0) > 0.05) {
        const jit = Math.sin(this.animClock * 48) * 0.026 * ps.overload;
        pose.pos[0] += jit;
        pose.pos[1] += jit * 0.8;
      }
      return pose;
    }

    // 4. Athletic Ready Stance (alert tracking toward incoming ball)
    const pose = lerpPose(READY_POSE, READY_POSE, 0);
    const relPadR = THREE.MathUtils.clamp(((ps.padX ?? ps.x) - ps.x) * zSign, -0.42, 0.46);
    const relPadU = THREE.MathUtils.clamp((ps.padY ?? 0.26) - this.table.floorY, 0.88, 1.32);
    const breathe = Math.sin(this.animClock * 3.4 + i) * 0.018;
    pose.pos[0] = THREE.MathUtils.lerp(READY_POSE.pos[0], relPadR, 0.58);
    pose.pos[1] = THREE.MathUtils.lerp(READY_POSE.pos[1], relPadU, 0.48) + breathe;
    pose.leftHand[1] += breathe;
    // Slightly angle blade & torso toward forehand/backhand readiness as ball approaches
    if (stance === 'bh') {
      pose.norm = [0.16, 0.18, -0.96];
      pose.handle = [-0.82, 0.34, 0.46];
      pose.pole = [0.60, -0.70, 0.32];
      pose.twist = -0.18;
    } else {
      pose.twist = THREE.MathUtils.clamp(relPadR * 0.42, -0.18, 0.28);
    }
    return pose;
  }

  _solveProceduralRig(rec, i, ps, ballPos, dt, gameStatus = 'playing', serverSlot = -1) {
    if (!rec.loaded || !rec.armMeta) return;
    const zSign = i === 0 ? 1 : -1;
    const meta = rec.armMeta;

    // Track exact 3D ball contact events
    rec.justHit = false;
    if ((ps.hitSeq || 0) > rec.lastHitSeq) {
      rec.lastHitSeq = ps.hitSeq;
      rec.contactPos.set(ps.hitX ?? ballPos.x, ps.hitY ?? ballPos.y, ps.hitZ ?? ballPos.z);
      rec.contactTimer = 0.24;
      rec.justHit = true;
    } else if (rec.contactTimer > 0) {
      rec.contactTimer = Math.max(0, rec.contactTimer - dt);
    }

    // Evaluate target biomechanical stroke pose & ultra-snappy transitions on contact/swing!
    const targetPose = this._evaluateStrokePose(rec, i, ps, ballPos, gameStatus, serverSlot);
    if (!rec.animPose || rec.justHit) {
      rec.animPose = lerpPose(targetPose, targetPose, 0);
    } else {
      const rate = (ps.swing || 0) > 0.01 ? 62 : 28;
      const blend = 1 - Math.exp(-Math.max(dt, 0.004) * rate);
      rec.animPose = lerpPose(rec.animPose, targetPose, blend);
    }
    const pose = rec.animPose;

    // 1. Footwork, Pelvis Lunge & Dynamic Athletic Stance from velocity + stroke mechanics
    const speed = Math.hypot(ps.vx || 0, ps.vz || 0);
    if (speed > 0.12) {
      this.stridePhase[i] += Math.min(speed, 5.5) * dt * 7.0;
    }
    const stride = speed > 0.12 ? Math.sin(this.stridePhase[i]) * 0.46 : 0;
    const bounce =
      speed > 0.12
        ? Math.abs(Math.sin(this.stridePhase[i])) * 0.042
        : Math.sin(this.animClock * 3.4 + i) * 0.012;
    const crouch = pose.crouch;
    const lungeX = THREE.MathUtils.clamp(pose.lungeX || 0, -0.34, 0.34);
    const lungeZ = THREE.MathUtils.clamp(pose.lungeZ || 0, -0.20, 0.28);

    const pelvis = rec.bones['Pelvis'];
    if (pelvis && rec.restPos['Pelvis']) {
      pelvis.position.copy(rec.restPos['Pelvis']);
      // In Pelvis local frame (under Root rx=+90): -X = player right, +Y = forward, +Z = down
      pelvis.position.x -= lungeX;
      pelvis.position.y += lungeZ;
      pelvis.position.z += 0.04 + crouch * 0.28 - bounce;
    }

    const baseKnee = Math.max(0.12, 0.36 + crouch * 0.92);
    const weightShift = pose.twist * 0.32 + lungeX * 0.55;
    const stanceSpread = 0.07 + Math.abs(lungeX) * 0.72 + Math.max(0, crouch) * 0.24;

    this._setBoneEuler(rec, 'Thigh.L', -baseKnee * 0.74 + stride - weightShift, stanceSpread, 0);
    this._setBoneEuler(rec, 'Shin.L', baseKnee - stride * 0.48 + weightShift * 0.52, 0, 0);
    this._setBoneEuler(rec, 'Foot.L', -baseKnee * 0.26, 0, 0);

    this._setBoneEuler(rec, 'Thigh.R', -baseKnee * 0.74 - stride + weightShift, -stanceSpread, 0);
    this._setBoneEuler(rec, 'Shin.R', baseKnee + stride * 0.48 - weightShift * 0.52, 0, 0);
    this._setBoneEuler(rec, 'Foot.R', -baseKnee * 0.26, 0, 0);

    // 2. Dramatic Torso Coil / Uncoil (local Z = vertical twist, local X = forward lean, local Y = side tilt)
    // Note: in GLB local coords, negative Z twist rotates player's right shoulder backward (forehand coil)
    const localVx = (ps.vx || 0) * zSign;
    const twistZ = THREE.MathUtils.clamp(-pose.twist, -1.08, 1.08);
    const leanX = THREE.MathUtils.clamp(pose.lean, -0.14, 0.54);
    const sideLeanY = THREE.MathUtils.clamp(
      -localVx * 0.055 - pose.twist * 0.16 + (pose.sideLean || 0),
      -0.60,
      0.60
    );

    this._setBoneEuler(rec, 'Pelvis', 0.08 + leanX * 0.15, sideLeanY * 0.36, twistZ * 0.30);
    this._setBoneEuler(rec, 'Spine', leanX * 0.52, sideLeanY * 0.40, twistZ * 0.42);
    this._setBoneEuler(rec, 'Chest', leanX * 0.42, sideLeanY * 0.36, twistZ * 0.48);

    // 3. Head Tracking (eyes locked onto live 3D ball + expressive mood nods/shakes!)
    const toBallX = (ballPos.x - ps.x) * zSign;
    const toBallY = ballPos.y - 0.85;
    let headYawZ = THREE.MathUtils.clamp(-toBallX * 0.34 - twistZ * 0.82, -0.72, 0.72);
    let headPitchX = THREE.MathUtils.clamp(-0.16 - toBallY * 0.22, -0.44, 0.26);
    if (ps.mood === 'celebrate') {
      headPitchX = -0.34;
    } else if (ps.mood === 'frustrated') {
      headPitchX = 0.28;
      headYawZ = Math.sin(this.animClock * 9) * 0.24;
    } else if (ps.mood === 'net_stun') {
      headPitchX = -0.28;
    }
    this._setBoneEuler(rec, 'Head', headPitchX, 0, headYawZ);

    // Player-local -> World coordinate helpers
    const rootPos = rec.root.position;
    const wRight = new THREE.Vector3(zSign, 0, 0);
    const wUp = new THREE.Vector3(0, 1, 0);
    const wFwd = new THREE.Vector3(0, 0, -zSign);
    const toWorldPos = (arr) =>
      rootPos
        .clone()
        .addScaledVector(wRight, arr[0])
        .addScaledVector(wUp, arr[1])
        .addScaledVector(wFwd, arr[2]);
    const toWorldDir = (arr) =>
      new THREE.Vector3()
        .addScaledVector(wRight, arr[0])
        .addScaledVector(wUp, arr[1])
        .addScaledVector(wFwd, arr[2])
        .normalize();

    // 4. RIGHT PLAYING ARM: Exact Shakehand Paddle Orientation + Twist-Free 2-Bone IK!
    const upperR = rec.bones['UpperArm.R'];
    const foreR = rec.bones['Forearm.R'];
    const handR = rec.bones['Hand.R'];
    if (upperR && foreR && handR) {
      const bladePosW = toWorldPos(pose.pos);
      const bladeNormW = toWorldDir(pose.norm);
      const handleRawW = toWorldDir(pose.handle);
      const handleW = handleRawW
        .clone()
        .addScaledVector(bladeNormW, -handleRawW.dot(bladeNormW))
        .normalize();
      const sideW = new THREE.Vector3().crossVectors(handleW, bladeNormW).normalize();

      // Exact world quaternion of Hand.R so the mounted shakehand paddle aligns 1:1 with the stroke!
      const qTargetBladeW = makeBasisQuat(sideW, handleW, bladeNormW);
      const qHandWorld = qTargetBladeW.clone().multiply(meta.qBladeRestLocalInv);

      // Compute exact world wrist position from target blade center & hand orientation
      const wristTargetW = bladePosW
        .clone()
        .sub(meta.pBladeLocal.clone().applyQuaternion(qHandWorld));
      const poleRW = toWorldDir(pose.pole);

      this._solveTwoBoneArmIK(
        upperR,
        foreR,
        meta.upperRAxis,
        meta.foreRAxis,
        meta.L1R,
        meta.L2R,
        wristTargetW,
        poleRW
      );

      // Set Hand.R rotation relative to solved Forearm.R so shakehand grip & blade angle are exact!
      const foreWorldQ = new THREE.Quaternion();
      foreR.getWorldQuaternion(foreWorldQ);
      handR.quaternion.copy(foreWorldQ.invert().multiply(qHandWorld));

      // Record actual solved world blade position & orientation for swing swoosh & contact flash VFX!
      handR.updateMatrixWorld(true);
      rec.bladeWorldPos.copy(meta.pBladeLocal).applyMatrix4(handR.matrixWorld);
      rec.bladeWorldNorm.copy(bladeNormW);
      rec.bladeWorldSide.copy(sideW);
    }

    // 5. LEFT BALANCE / SERVE-TOSS ARM: Twist-Free 2-Bone IK!
    const upperL = rec.bones['UpperArm.L'];
    const foreL = rec.bones['Forearm.L'];
    if (upperL && foreL) {
      const leftTargetW = toWorldPos(pose.leftHand);
      const poleLW = toWorldDir([-0.75, -0.70, -0.25]);
      this._solveTwoBoneArmIK(
        upperL,
        foreL,
        meta.upperLAxis,
        meta.foreLAxis,
        meta.L1L,
        meta.L2L,
        leftTargetW,
        poleLW
      );
    }
  }

  _setupLights() {
    this.scene.add(new THREE.AmbientLight(0x94a3b8, 0.42));
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x161214, 0.68));

    this.mainSpot = new THREE.SpotLight(0xfff5e4, 44, 24, Math.PI / 2.75, 0.55, 1.15);
    this.mainSpot.position.set(0, 4.45, 0.0);
    this.mainSpot.castShadow = true;
    this.mainSpot.shadow.mapSize.width = 1024;
    this.mainSpot.shadow.mapSize.height = 1024;
    this.mainSpot.shadow.bias = -0.0006;
    this.scene.add(this.mainSpot);

    const warmRim = new THREE.DirectionalLight(0xffa45b, 1.1);
    warmRim.position.set(-5.2, 3.0, -1.8);
    this.scene.add(warmRim);

    const coldRim = new THREE.DirectionalLight(0x60a5fa, 0.95);
    coldRim.position.set(5.2, 3.1, 2.2);
    this.scene.add(coldRim);

    this.crowdFlash = new THREE.PointLight(0xffffff, 0, 16, 1.2);
    this.crowdFlash.position.set(3.4, 2.2, -3.8);
    this.scene.add(this.crowdFlash);
  }

  _buildUndergroundArena() {
    const floorY = this.table.floorY;

    // Crisp matte-satin tournament court floor (burgundy sport PVC / wood)
    const fCanvas = document.createElement('canvas');
    fCanvas.width = 512;
    fCanvas.height = 512;
    const fctx = fCanvas.getContext('2d');
    fctx.fillStyle = '#421e1c';
    fctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      fctx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,225,200,0.025)';
      fctx.fillRect(0, y, 512, 30);
      fctx.fillStyle = 'rgba(0,0,0,0.16)';
      fctx.fillRect(0, y + 30, 512, 2);
    }
    const floorTex = makeCrispTexture(fCanvas, this.maxAnisotropy);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(6, 8);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 28),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle tournament court boundary lines
    const courtLineMat = new THREE.MeshBasicMaterial({ color: 0xf1f0e8, transparent: true, opacity: 0.28 });
    const addFloorLine = (w, l, x, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), courtLineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, floorY + 0.002, z);
      this.scene.add(m);
    };
    addFloorLine(5.8, 0.04, 0, -4.3);
    addFloorLine(5.8, 0.04, 0, 4.3);
    addFloorLine(0.04, 8.6, -2.9, 0);
    addFloorLine(0.04, 8.6, 2.9, 0);

    // Clean pro tournament perimeter barriers
    const barCanvas = document.createElement('canvas');
    barCanvas.width = 512;
    barCanvas.height = 128;
    const bctx = barCanvas.getContext('2d');
    bctx.fillStyle = '#15171e';
    bctx.fillRect(0, 0, 512, 128);
    bctx.fillStyle = '#b91c1c';
    bctx.fillRect(0, 0, 512, 10);
    bctx.fillStyle = 'rgba(255,255,255,0.08)';
    bctx.fillRect(0, 118, 512, 10);
    bctx.fillStyle = '#d6d4cc';
    bctx.font = 'bold 28px Trebuchet MS, Arial, sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('CHIQUIPONG OPEN', 256, 68);
    const barTex = makeCrispTexture(barCanvas, this.maxAnisotropy);
    barTex.wrapS = THREE.RepeatWrapping;
    barTex.repeat.set(3, 1);

    const barMat = new THREE.MeshStandardMaterial({ map: barTex, roughness: 0.72, metalness: 0.1 });
    const barH = 0.72;
    const addBarrier = (len, x, z, rotY) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, barH, 0.08), barMat);
      m.position.set(x, floorY + barH / 2, z);
      m.rotation.y = rotY;
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    };
    addBarrier(7.6, 0, -4.8, 0);
    addBarrier(7.6, 0, 4.8, Math.PI);
    addBarrier(9.6, -3.8, 0, Math.PI / 2);
    addBarrier(9.6, 3.8, 0, -Math.PI / 2);

    // Tiered dark arena bleachers + subtle rim-lit crowd silhouettes
    const bleacherMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.88 });
    const crowdMat = new THREE.MeshStandardMaterial({ color: 0x252a36, roughness: 0.9 });
    const headGeo = new THREE.SphereGeometry(0.105, 8, 6);
    const bodyGeo = new THREE.BoxGeometry(0.32, 0.42, 0.2);
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const bx = side * (4.6 + tier * 0.85);
        const by = floorY + 0.35 + tier * 0.62;
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 10.2), bleacherMat);
        step.position.set(bx, by, 0);
        this.scene.add(step);

        for (let z = -4.2; z <= 4.2; z += 0.92) {
          if (Math.random() < 0.25) continue;
          const pz = z + (Math.random() - 0.5) * 0.22;
          const torso = new THREE.Mesh(bodyGeo, crowdMat);
          torso.position.set(bx - side * 0.06, by + 0.44, pz);
          this.scene.add(torso);
          const head = new THREE.Mesh(headGeo, crowdMat);
          head.position.set(bx - side * 0.06, by + 0.74, pz);
          this.scene.add(head);
        }
      }
    }

    // Overhead broadcast lamps + soft volumetric cones
    const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, metalness: 0.8, roughness: 0.3 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff7e2 });
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffeacc,
      transparent: true,
      opacity: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    for (const zOff of [-0.9, 0.9]) {
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.36, 0.24, 20, 1, true), fixtureMat);
      shade.position.set(0, 3.65, zOff);
      this.scene.add(shade);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), bulbMat);
      bulb.position.set(0, 3.55, zOff);
      this.scene.add(bulb);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.3, 24, 1, true), coneMat);
      cone.position.set(0, 1.45, zOff);
      this.scene.add(cone);
    }

    // Distant arena walls + subtle architectural light strips for venue depth
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x11141c, roughness: 0.92 });
    const farWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 10), wallMat);
    farWall.position.set(0, 3.2, -9.5);
    this.scene.add(farWall);

    const nearWall = farWall.clone();
    nearWall.rotation.y = Math.PI;
    nearWall.position.z = 9.5;
    this.scene.add(nearWall);

    const accentStripMat = new THREE.MeshBasicMaterial({ color: 0x3b4863, transparent: true, opacity: 0.45 });
    for (const zWall of [-9.42, 9.42]) {
      for (const xPos of [-5.2, 0, 5.2]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.055), accentStripMat);
        strip.position.set(xPos, 3.4, zWall);
        if (zWall > 0) strip.rotation.y = Math.PI;
        this.scene.add(strip);
      }
    }
  }

  _buildTable() {
    const group = new THREE.Group();
    const W = this.table.width;
    const L = this.table.length;
    const topThick = 0.044;

    // Crisp high-res ITTF tournament blue surface (mipmapped + anisotropic, zero line shimmer)
    const tCanvas = document.createElement('canvas');
    tCanvas.width = 512;
    tCanvas.height = 1024;
    const tctx = tCanvas.getContext('2d');
    tctx.fillStyle = '#0f3c5c';
    tctx.fillRect(0, 0, 512, 1024);

    // Subtle matte table micro-grain
    for (let i = 0; i < 600; i++) {
      tctx.fillStyle = 'rgba(255,255,255,0.018)';
      tctx.fillRect(16 + Math.random() * 480, 16 + Math.random() * 992, 3, 3);
    }

    // Crisp anti-aliased regulation white boundary & center lines
    tctx.fillStyle = '#f4f4ee';
    tctx.fillRect(0, 0, 512, 10);
    tctx.fillRect(0, 1014, 512, 10);
    tctx.fillRect(0, 0, 10, 1024);
    tctx.fillRect(502, 0, 10, 1024);
    tctx.fillRect(254, 0, 4, 1024);

    const tableTex = makeCrispTexture(tCanvas, this.maxAnisotropy);

    const sideMat = new THREE.MeshStandardMaterial({ color: 0x0b1622, roughness: 0.45, metalness: 0.4 });
    const topMat = new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.34, metalness: 0.06 });
    const topMesh = new THREE.Mesh(
      new THREE.BoxGeometry(W, topThick, L),
      [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
    );
    topMesh.position.y = -topThick / 2;
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    group.add(topMesh);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.04, 0.065, L - 0.04),
      new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0.65 })
    );
    apron.position.y = -topThick - 0.032;
    group.add(apron);

    const legH = Math.abs(this.table.floorY) - topThick;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.42, metalness: 0.72 });
    const legGeo = new THREE.BoxGeometry(0.06, legH, 0.06);
    for (const [lx, lz] of [
      [-W * 0.4, -L * 0.35],
      [W * 0.4, -L * 0.35],
      [-W * 0.4, L * 0.35],
      [W * 0.4, L * 0.35],
    ]) {
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(lx, -topThick - legH / 2, lz);
      leg.castShadow = true;
      group.add(leg);
    }

    // Fine realistic tournament net mesh
    const netCanvas = document.createElement('canvas');
    netCanvas.width = 64;
    netCanvas.height = 64;
    const nctx = netCanvas.getContext('2d');
    nctx.clearRect(0, 0, 64, 64);
    nctx.fillStyle = 'rgba(235, 238, 240, 0.48)';
    nctx.fillRect(0, 0, 64, 4);
    nctx.fillRect(0, 0, 4, 64);
    const netTex = makeCrispTexture(netCanvas, this.maxAnisotropy);
    netTex.wrapS = THREE.RepeatWrapping;
    netTex.wrapT = THREE.RepeatWrapping;
    netTex.repeat.set(52, 5);

    const netFullW = W + this.table.netOverhang * 2;
    const netH = this.table.netHeight;
    const netMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(netFullW, netH),
      new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide })
    );
    netMesh.position.set(0, netH / 2, 0);
    group.add(netMesh);

    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(netFullW, 0.016, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xf6f6f0, roughness: 0.4 })
    );
    tape.position.set(0, netH, 0);
    group.add(tape);

    const postGeo = new THREE.CylinderGeometry(0.013, 0.016, netH + 0.045, 16);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.85, roughness: 0.25 });
    for (const xSign of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set((xSign * netFullW) / 2, netH / 2 - 0.01, 0);
      group.add(post);
    }

    this.scene.add(group);
  }

  _buildScoreboard3D() {
    this.sbCanvas = document.createElement('canvas');
    this.sbCanvas.width = 640;
    this.sbCanvas.height = 192;
    this.sbCtx = this.sbCanvas.getContext('2d');
    this.sbTex = makeCrispTexture(this.sbCanvas, this.maxAnisotropy);

    const makeBoard = (zPos, rotY) => {
      const frame = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.86, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x14161d, metalness: 0.6, roughness: 0.35 })
      );
      frame.add(body);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.44, 0.72),
        new THREE.MeshBasicMaterial({ map: this.sbTex })
      );
      screen.position.z = 0.075;
      frame.add(screen);

      frame.position.set(0, 1.48, zPos);
      frame.rotation.y = rotY;
      this.scene.add(frame);
    };

    makeBoard(-4.72, 0);
    makeBoard(4.72, Math.PI);
    this._drawScoreboard3D(['P1', 'P2'], [0, 0], [0, 0], '');
  }

  _drawScoreboard3D(names, sets, scores, callout) {
    const key = `${names[0]}|${names[1]}|${sets[0]}-${sets[1]}|${scores[0]}-${scores[1]}|${callout}`;
    if (key === this.lastScoreKey) return;
    this.lastScoreKey = key;

    const ctx = this.sbCtx;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, 640, 192);

    ctx.strokeStyle = '#303646';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 632, 184);

    ctx.fillStyle = '#242936';
    ctx.fillRect(318, 16, 4, 160);

    ctx.fillStyle = '#eeece6';
    ctx.font = 'bold 24px Trebuchet MS, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText((names[0] || 'P1').toUpperCase().slice(0, 10), 24, 42);

    ctx.fillStyle = '#98968e';
    ctx.font = 'bold 20px Consolas, monospace';
    ctx.fillText(`SETS ${sets[0]}`, 24, 164);

    ctx.fillStyle = '#f0a500';
    ctx.font = 'bold 92px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(scores[0]).padStart(2, '0'), 296, 134);

    ctx.fillStyle = '#eeece6';
    ctx.font = 'bold 24px Trebuchet MS, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText((names[1] || 'P2').toUpperCase().slice(0, 10), 616, 42);

    ctx.fillStyle = '#98968e';
    ctx.font = 'bold 20px Consolas, monospace';
    ctx.fillText(`SETS ${sets[1]}`, 616, 164);

    ctx.fillStyle = '#e05a3a';
    ctx.font = 'bold 92px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(scores[1]).padStart(2, '0'), 344, 134);

    if (callout) {
      ctx.fillStyle = '#d9383a';
      ctx.fillRect(184, 148, 272, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(callout, 320, 171);
    }

    this.sbTex.needsUpdate = true;
  }

  _buildDustMotes() {
    const count = 80;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 4.4;
      positions[i * 3 + 1] = Math.random() * 3.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe8c2,
      size: 0.035,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  _buildBallAndEffects() {
    const ballCanvas = document.createElement('canvas');
    ballCanvas.width = 256;
    ballCanvas.height = 128;
    const bctx = ballCanvas.getContext('2d');
    bctx.fillStyle = '#fffdf7';
    bctx.fillRect(0, 0, 256, 128);
    bctx.fillStyle = 'rgba(185, 180, 168, 0.45)';
    bctx.fillRect(0, 62, 256, 3);
    bctx.fillStyle = '#c81e1e';
    bctx.beginPath();
    bctx.arc(128, 40, 12, 0, Math.PI * 2);
    bctx.fill();

    const ballTex = makeCrispTexture(ballCanvas, this.maxAnisotropy);
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(this.table.ballRadius, 22, 16),
      new THREE.MeshStandardMaterial({
        map: ballTex,
        roughness: 0.24,
        metalness: 0.02,
        emissive: 0x222018,
        emissiveIntensity: 0.35,
      })
    );
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballAura = new THREE.Mesh(
      new THREE.SphereGeometry(this.table.ballRadius * 1.38, 16, 12),
      new THREE.MeshBasicMaterial({
        color: SPIN_COLORS.topspin,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.ballAura);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(this.table.ballRadius * 1.3, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.56, depthWrite: false })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.0025;
    this.scene.add(this.ballShadow);

    this.bounceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.018, 0.042, 28),
      new THREE.MeshBasicMaterial({
        color: SPIN_COLORS.sweet,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.bounceRing.rotation.x = -Math.PI / 2;
    this.bounceRing.position.y = 0.003;
    this.scene.add(this.bounceRing);

    // 3D Paddle-Ball Contact Shockwave Ring + Impact Core Flash (oriented directly on rubber normal!)
    this.impactRingLife = 0;
    this.impactRingMaxScale = 2.6;
    this.impactRing = new THREE.Mesh(
      new THREE.RingGeometry(0.022, 0.044, 32),
      new THREE.MeshBasicMaterial({
        color: SPIN_COLORS.sweet,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.impactRing.visible = false;
    this.scene.add(this.impactRing);

    this.impactCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.036, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.impactCore.visible = false;
    this.scene.add(this.impactCore);

    // Dramatic Paddle Swing Swoosh Ribbons (one per player)
    this.swingRibbonMaxPts = 12;
    this.swingRibbons = [0, 1].map(() => {
      const vc = this.swingRibbonMaxPts * 2;
      const pos = new Float32Array(vc * 3);
      const col = new Float32Array(vc * 3);
      const idx = [];
      for (let i = 0; i < this.swingRibbonMaxPts - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setIndex(idx);
      g.setDrawRange(0, 0);
      const m = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });
    this._swingColor = new THREE.Color();

    // Continuous smooth tapered ribbon trail (replaces floating octahedron dots)
    this.trailMaxPoints = 18;
    const vertCount = this.trailMaxPoints * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = [];
    for (let i = 0; i < this.trailMaxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ribbonGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    ribbonGeo.setIndex(indices);
    ribbonGeo.setDrawRange(0, 0);

    const ribbonMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.trailRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.trailRibbon.frustumCulled = false;
    this.scene.add(this.trailRibbon);

    // Reusable scratch vectors for zero-GC ribbon updates
    this._ribbonDir = new THREE.Vector3();
    this._ribbonToCam = new THREE.Vector3();
    this._ribbonSide = new THREE.Vector3();
    this._ribbonColor = new THREE.Color();
  }

  _updateRibbonTrail(colorHex, isFocus) {
    const pts = this.trailHistory;
    const n = pts.length;
    const geo = this.trailRibbon.geometry;
    if (n < 2) {
      this.trailRibbon.visible = false;
      geo.setDrawRange(0, 0);
      return;
    }

    this.trailRibbon.visible = true;
    const posArr = geo.attributes.position.array;
    const colArr = geo.attributes.color.array;
    this._ribbonColor.setHex(colorHex);
    const baseHalfW = this.table.ballRadius * (isFocus ? 1.05 : 0.62);
    const intensity = isFocus ? 0.95 : 0.62;

    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      this._ribbonDir.subVectors(next, prev);
      if (this._ribbonDir.lengthSq() < 1e-8) {
        this._ribbonDir.set(0, 0, 1);
      } else {
        this._ribbonDir.normalize();
      }

      this._ribbonToCam.subVectors(this.camera.position, p).normalize();
      this._ribbonSide.crossVectors(this._ribbonDir, this._ribbonToCam);
      if (this._ribbonSide.lengthSq() < 1e-6) {
        this._ribbonSide.set(1, 0, 0);
      } else {
        this._ribbonSide.normalize();
      }

      const t = i / (n - 1);
      const w = baseHalfW * Math.pow(t, 1.35);
      const fade = Math.pow(t, 2.0) * intensity;

      const vi = i * 6;
      posArr[vi] = p.x - this._ribbonSide.x * w;
      posArr[vi + 1] = p.y - this._ribbonSide.y * w;
      posArr[vi + 2] = p.z - this._ribbonSide.z * w;
      posArr[vi + 3] = p.x + this._ribbonSide.x * w;
      posArr[vi + 4] = p.y + this._ribbonSide.y * w;
      posArr[vi + 5] = p.z + this._ribbonSide.z * w;

      const r = this._ribbonColor.r * fade;
      const g = this._ribbonColor.g * fade;
      const b = this._ribbonColor.b * fade;
      colArr[vi] = r;
      colArr[vi + 1] = g;
      colArr[vi + 2] = b;
      colArr[vi + 3] = r;
      colArr[vi + 4] = g;
      colArr[vi + 5] = b;
    }

    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.setDrawRange(0, (n - 1) * 6);
  }

  _buildAimReticle() {
    const group = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: SPIN_COLORS.topspin,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.056, 0.068, 32), ringMat);
    outer.rotation.x = -Math.PI / 2;
    group.add(outer);

    const innerMat = new THREE.MeshBasicMaterial({
      color: SPIN_COLORS.topspin,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.011, 16), innerMat);
    inner.rotation.x = -Math.PI / 2;
    group.add(inner);

    // Four clean broadcast crosshair ticks
    const tickGeo = new THREE.PlaneGeometry(0.008, 0.026);
    const tickCoords = [
      [0, -0.082, 0],
      [0, 0.082, 0],
      [-0.082, 0, Math.PI / 2],
      [0.082, 0, Math.PI / 2],
    ];
    for (const [tx, tz, rotZ] of tickCoords) {
      const tick = new THREE.Mesh(tickGeo, ringMat);
      tick.rotation.x = -Math.PI / 2;
      tick.rotation.z = rotZ;
      tick.position.set(tx, 0, tz);
      group.add(tick);
    }

    group.position.y = 0.004;
    group.visible = false;
    this.aimReticle = group;
    this.aimOuterMat = ringMat;
    this.aimInnerMat = innerMat;
    this.scene.add(group);
  }

  _buildParticlePool() {
    this.particles = [];
    const geo = new THREE.SphereGeometry(0.01, 6, 4);
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: SPIN_COLORS.sweet,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0 });
    }
  }

  spawnBurst(x, y, z, colorHex, count = 10, speed = 2.4) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      p.life = 1.0;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.opacity = 1;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.3 + Math.random() * 0.9;
      p.vx = Math.cos(theta) * speed * (0.4 + Math.random() * 0.8);
      p.vy = up * speed;
      p.vz = Math.sin(theta) * speed * (0.4 + Math.random() * 0.8);
      spawned++;
      if (spawned >= count) break;
    }
  }

  setLocalSlot(slot) {
    this.localSlot = slot;
    this.playerModels[0].root.visible = true;
    this.playerModels[1].root.visible = true;
  }

  toggleAimReticle() {
    this.showAimReticle = !this.showAimReticle;
    return this.showAimReticle;
  }

  getPlayerScreenPos(slot) {
    if (slot !== 0 && slot !== 1) return null;
    const p = this.smoothAvatarPos[slot];
    if (!p) return null;
    const zSign = slot === 0 ? 1 : -1;
    // Anchor slightly above and to the right of the player's shoulder (classic FIFA Trainer spot)
    const v = new THREE.Vector3(p.x + zSign * 0.34, this.table.floorY + 1.48, p.z);
    v.project(this.camera);
    if (v.z > 1) return null;
    const rect = this.mountEl.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  triggerBounceEffect(x, z, colorHex = SPIN_COLORS.sweet) {
    this.bounceRing.position.set(x, 0.003, z);
    this.bounceRing.material.color.setHex(colorHex);
    this.bounceRingLife = 1.0;
    this.squashTimer = 1.0;
    this.spawnBurst(x, 0.03, z, 0xfff5d6, 6, 1.6);
  }

  _updateSwingRibbon(slot, rec, colorHex, isPower) {
    const mesh = this.swingRibbons[slot];
    if (!mesh) return;
    const pts = rec.swingTrail;
    const n = pts.length;
    const geo = mesh.geometry;
    if (n < 2) {
      mesh.visible = false;
      geo.setDrawRange(0, 0);
      return;
    }

    mesh.visible = true;
    const posArr = geo.attributes.position.array;
    const colArr = geo.attributes.color.array;
    this._swingColor.setHex(colorHex);
    const baseHalfW = isPower ? 0.072 : 0.048;
    const intensity = isPower ? 0.85 : 0.50;

    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const t = i / (n - 1);
      const w = baseHalfW * Math.sin(t * Math.PI * 0.85 + 0.15);
      const fade = Math.pow(t, 1.6) * intensity;

      const vi = i * 6;
      posArr[vi] = p.pos.x - p.side.x * w;
      posArr[vi + 1] = p.pos.y - p.side.y * w;
      posArr[vi + 2] = p.pos.z - p.side.z * w;
      posArr[vi + 3] = p.pos.x + p.side.x * w;
      posArr[vi + 4] = p.pos.y + p.side.y * w;
      posArr[vi + 5] = p.pos.z + p.side.z * w;

      const r = this._swingColor.r * fade;
      const g = this._swingColor.g * fade;
      const b = this._swingColor.b * fade;
      colArr[vi] = r;
      colArr[vi + 1] = g;
      colArr[vi + 2] = b;
      colArr[vi + 3] = r;
      colArr[vi + 4] = g;
      colArr[vi + 5] = b;
    }

    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.setDrawRange(0, (n - 1) * 6);
  }

  _triggerImpactRing(pos, normal, colorHex, maxScale = 2.4) {
    if (!this.impactRing || !this.impactCore) return;
    const n = normal && normal.lengthSq() > 0.001 ? normal.clone().normalize() : new THREE.Vector3(0, 0, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);

    this.impactRing.position.copy(pos);
    this.impactRing.quaternion.copy(q);
    this.impactRing.material.color.setHex(colorHex);
    this.impactRing.scale.setScalar(0.8);
    this.impactRing.visible = true;

    this.impactCore.position.copy(pos);
    this.impactCore.quaternion.copy(q);
    this.impactCore.material.color.setHex(colorHex);
    this.impactCore.scale.setScalar(1.0);
    this.impactCore.visible = true;

    this.impactRingLife = 1.0;
    this.impactRingMaxScale = maxScale;
  }

  triggerPaddleHitEffect(x, y, z, colorHex = SPIN_COLORS.sweet) {
    this.squashTimer = 1.0;
    this.shakeAmount = Math.max(this.shakeAmount, 0.016);
    this.fovPunch = Math.max(this.fovPunch, 1.1);
    this.spawnBurst(x, y, z, colorHex, 9, 2.2);
  }

  triggerSmashEffect(x, y, z, isFocus) {
    this.shakeAmount = Math.max(this.shakeAmount, isFocus ? 0.11 : 0.062);
    this.fovPunch = isFocus ? 7.2 : 3.8;
    this.squashTimer = 1.0;
    this.spawnBurst(
      x,
      y,
      z,
      isFocus ? SPIN_COLORS.focus : SPIN_COLORS.topspin,
      isFocus ? 26 : 16,
      isFocus ? 4.4 : 3.2
    );
    if (isFocus) this.triggerCrowdFlash();
  }

  triggerCrowdFlash() {
    this.flashTimer = 1.0;
    this.crowdFlash.position.set(
      (Math.random() - 0.5) * 8,
      1.8 + Math.random() * 1.4,
      Math.random() < 0.5 ? -4.2 : 4.2
    );
  }

  resize() {
    const rect = this.mountEl.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || this.mountEl.clientWidth || window.innerWidth));
    const cssH = Math.max(1, Math.round(rect.height || this.mountEl.clientHeight || window.innerHeight));
    const aspect = cssW / cssH;

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(cssW, cssH, false);
  }

  _updateAmbientFX() {
    this.animClock += 0.016;
    if (this.dustPoints) this.dustPoints.rotation.y += 0.0006;

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - 0.09);
      this.crowdFlash.intensity = this.flashTimer * 45;
    } else {
      this.crowdFlash.intensity = 0;
    }

    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= 0.05;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 0.14;
      p.mesh.position.x += p.vx * 0.016;
      p.mesh.position.y += p.vy * 0.016;
      p.mesh.position.z += p.vz * 0.016;
      p.mesh.material.opacity = p.life;
      p.mesh.scale.setScalar(p.life);
    }
  }

  _setAvatarOpacity(rec, targetOpacity, dt) {
    if (!rec.loaded) return;
    const rate = 1 - Math.exp(-Math.max(dt, 0.004) * 14);
    const next = rec.currentOpacity + (targetOpacity - rec.currentOpacity) * rate;
    if (Math.abs(next - rec.currentOpacity) < 0.003 && Math.abs(targetOpacity - rec.currentOpacity) < 0.005) {
      return;
    }
    rec.currentOpacity = next;
    const isGhost = next < 0.985;
    for (const m of rec.materials) {
      if (m.transparent !== isGhost) {
        m.transparent = isGhost;
        m.depthWrite = !isGhost;
        m.needsUpdate = true;
      }
      m.opacity = next;
    }
    // Keep paddle slightly more solid so blade angle stays clearly readable while body fades
    const paddleOp = isGhost ? Math.max(0.72, next) : 1.0;
    const paddleGhost = paddleOp < 0.985;
    for (const m of rec.paddleMaterials) {
      if (m.transparent !== paddleGhost) {
        m.transparent = paddleGhost;
        m.depthWrite = !paddleGhost;
        m.needsUpdate = true;
      }
      m.opacity = paddleOp;
    }
  }

  renderMenuBackdrop() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this._updateAmbientFX();
    this.menuOrbitAngle += 0.0018;
    const r = 3.85;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    const camX = Math.sin(this.menuOrbitAngle) * r;
    const camY = 1.42 + Math.sin(this.menuOrbitAngle * 0.7) * 0.16;
    const camZ = Math.cos(this.menuOrbitAngle) * r;
    this.camera.position.set(camX, camY, camZ);

    // Shift look target slightly to camera-left so the table & players sit cleanly on the right of the menu
    const rightX = Math.cos(this.menuOrbitAngle);
    const rightZ = -Math.sin(this.menuOrbitAngle);
    const shiftLeft = -0.68;
    this.camera.lookAt(rightX * shiftLeft, 0.1, rightZ * shiftLeft);

    const menuDummy = [
      { x: -0.10, z: 1.56, vx: 0, vz: 0, padX: 0.05, padY: 0.28, padZ: 1.32, stance: 'forehand', swing: 0 },
      { x: 0.10, z: -1.56, vx: 0, vz: 0, padX: -0.05, padY: 0.28, padZ: -1.32, stance: 'forehand', swing: 0 },
    ];
    for (let i = 0; i < 2; i++) {
      const rec = this.playerModels[i];
      const ps = menuDummy[i];
      rec.root.visible = true;
      rec.root.position.set(ps.x, this.table.floorY, ps.z);
      rec.root.rotation.y = i === 0 ? Math.PI : 0;
      rec.chargeHalo.material.opacity = 0;
      this._setAvatarOpacity(rec, 1.0, dt);
      this._solveProceduralRig(rec, i, ps, new THREE.Vector3(0.24, 0.03, 0.38), dt, 'menu', -1);
    }

    this.ballMesh.position.set(0.24, this.table.ballRadius, 0.38);
    this.ballMesh.visible = true;
    this.ballMesh.scale.setScalar(1);
    this.ballAura.visible = false;
    this.ballShadow.visible = true;
    this.ballShadow.position.set(0.24, 0.0025, 0.38);
    if (this.aimReticle) this.aimReticle.visible = false;
    this.trailHistory.length = 0;
    this._updateRibbonTrail(SPIN_COLORS.topspin, false);
    for (let i = 0; i < 2; i++) {
      this.playerModels[i].swingTrail.length = 0;
      this._updateSwingRibbon(i, this.playerModels[i], SPIN_COLORS.sweet, false);
    }
    if (this.impactRing) this.impactRing.visible = false;
    if (this.impactCore) this.impactCore.visible = false;

    this.renderer.render(this.scene, this.camera);
  }

  render(state, localSlot) {
    if (!state) {
      this.renderMenuBackdrop();
      return;
    }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this._updateAmbientFX();

    this._drawScoreboard3D(state.names, state.sets, state.scores, state.callout);

    // Ball + squash & stretch + spin (snap directly to exact 3D contact point on hit frames!)
    const b = state.ball;
    let snappedHit = false;
    for (let i = 0; i < 2; i++) {
      const ps = state.players[i];
      const rec = this.playerModels[i];
      if ((ps.hitSeq || 0) > rec.lastHitSeq) {
        this.smoothBall.set(ps.hitX ?? b.x, ps.hitY ?? b.y, ps.hitZ ?? b.z);
        this.squashTimer = 1.0;
        snappedHit = true;
        break;
      }
    }
    if (!snappedHit) {
      this.smoothBall.lerp(new THREE.Vector3(b.x, b.y, b.z), 0.72);
    }
    this.ballMesh.position.copy(this.smoothBall);
    this.ballMesh.visible = state.status !== 'waiting';

    if (this.squashTimer > 0) {
      this.squashTimer = Math.max(0, this.squashTimer - 0.18);
      this.ballMesh.scale.set(
        1 + this.squashTimer * 0.42,
        1 - this.squashTimer * 0.36,
        1 + this.squashTimer * 0.42
      );
    } else if (state.status === 'playing') {
      const spd = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);
      const stretch = Math.min(0.32, spd * 0.032);
      this.ballMesh.scale.set(1 - stretch * 0.25, 1 - stretch * 0.25, 1 + stretch);
      this.ballMesh.rotation.x += (b.wx || 0) * 0.04 + (b.vz || 0) * 0.08;
      this.ballMesh.rotation.y += (b.wy || 0) * 0.05;
    } else {
      this.ballMesh.scale.setScalar(1);
    }

    const spinColor = b.isFocus
      ? SPIN_COLORS.focus
      : SPIN_COLORS[b.spinType] || SPIN_COLORS.topspin;

    this.ballAura.visible = this.ballMesh.visible && state.status === 'playing';
    if (this.ballAura.visible) {
      this.ballAura.position.copy(this.smoothBall);
      this.ballAura.material.color.setHex(spinColor);
      this.ballAura.material.opacity = b.isFocus ? 0.38 : 0.14;
      this.ballAura.scale.setScalar(b.isFocus ? 1.45 : 1.0);
    }

    const overTable =
      Math.abs(this.smoothBall.x) <= this.table.width / 2 + 0.06 &&
      Math.abs(this.smoothBall.z) <= this.table.length / 2 + 0.06 &&
      this.smoothBall.y >= 0;
    this.ballShadow.visible = this.ballMesh.visible && overTable;
    if (this.ballShadow.visible) {
      this.ballShadow.position.set(this.smoothBall.x, 0.0025, this.smoothBall.z);
      const s = Math.max(0.4, 1.2 - this.smoothBall.y * 0.72);
      this.ballShadow.scale.setScalar(s);
      this.ballShadow.material.opacity = Math.max(0.15, 0.56 - this.smoothBall.y * 0.34);
    }

    if (this.bounceRingLife > 0) {
      this.bounceRingLife = Math.max(0, this.bounceRingLife - 0.06);
      this.bounceRing.scale.setScalar(1 + (1 - this.bounceRingLife) * 2.5);
      this.bounceRing.material.opacity = this.bounceRingLife * 0.85;
    } else {
      this.bounceRing.material.opacity = 0;
    }

    if (this.impactRingLife > 0) {
      this.impactRingLife = Math.max(0, this.impactRingLife - 0.095);
      const ease = 1 - Math.pow(1 - (1 - this.impactRingLife), 2);
      this.impactRing.scale.setScalar(0.8 + ease * this.impactRingMaxScale);
      this.impactRing.material.opacity = this.impactRingLife * 0.92;
      this.impactCore.scale.setScalar(0.6 + this.impactRingLife * 0.9);
      this.impactCore.material.opacity = Math.pow(this.impactRingLife, 1.8) * 0.85;
      if (this.impactRingLife <= 0) {
        this.impactRing.visible = false;
        this.impactCore.visible = false;
      }
    }

    // Drive BOTH rigged characters via stroke-specific biomechanics + twist-free 2-bone IK
    for (let i = 0; i < 2; i++) {
      const ps = state.players[i];
      const rec = this.playerModels[i];
      const zSign = i === 0 ? 1 : -1;

      this.smoothAvatarPos[i].lerp(
        new THREE.Vector3(ps.x, this.table.floorY, ps.z + zSign * 0.18),
        0.45
      );
      rec.root.position.copy(this.smoothAvatarPos[i]);
      rec.root.rotation.y = i === 0 ? Math.PI : 0;

      // Dynamic ghosting on LOCAL player only when ball is incoming near their line of sight
      let targetOpacity = 1.0;
      if (i === localSlot && state.status === 'playing') {
        const ballHeadingToMe = localSlot === 0 ? (b.vz > 0.08 || b.z > -0.15) : (b.vz < -0.08 || b.z < 0.15);
        const nearLine = Math.abs(this.smoothBall.x - ps.x) < 0.78;
        if (ballHeadingToMe && nearLine) {
          targetOpacity = 0.36;
        } else if (ballHeadingToMe) {
          targetOpacity = 0.62;
        }
      }
      this._setAvatarOpacity(rec, targetOpacity, dt);

      this._solveProceduralRig(rec, i, ps, this.smoothBall, dt, state.status, state.serverSlot);

      // Trigger oriented 3D shockwave right on the rubber face the instant paddle touches ball!
      if (rec.justHit && rec.loaded) {
        const isPowerShot =
          b.isFocus || (ps.shotType && (ps.shotType.includes('smash') || ps.shotType.includes('dive')));
        const ringColor = b.isFocus
          ? SPIN_COLORS.focus
          : isPowerShot
            ? SPIN_COLORS.topspin
            : SPIN_COLORS.sweet;
        this._triggerImpactRing(rec.contactPos, rec.bladeWorldNorm, ringColor, isPowerShot ? 3.8 : 2.2);
      }

      // Update dramatic 3D paddle swing swoosh arc during active whip phase
      const swingU = (ps.swing || 0) > 0.005 ? 1.0 - ps.swing : 1.0;
      if (rec.loaded && (ps.swing || 0) > 0.08 && swingU < 0.68 && state.status === 'playing') {
        rec.swingTrail.push({
          pos: rec.bladeWorldPos.clone(),
          side: rec.bladeWorldSide.clone(),
        });
        if (rec.swingTrail.length > this.swingRibbonMaxPts) rec.swingTrail.shift();
      } else if (rec.swingTrail.length > 0) {
        rec.swingTrail.shift();
      }
      const isPowerTrail =
        b.isFocus || (ps.shotType && (ps.shotType.includes('smash') || ps.shotType.includes('dive')));
      const trailHex = b.isFocus
        ? SPIN_COLORS.focus
        : ps.shotType && ps.shotType.includes('chop')
          ? SPIN_COLORS.backspin
          : ps.shotType && ps.shotType.includes('side_l')
            ? SPIN_COLORS.left
            : ps.shotType && ps.shotType.includes('side_r')
              ? SPIN_COLORS.right
              : isPowerTrail
                ? SPIN_COLORS.topspin
                : SPIN_COLORS.sweet;
      this._updateSwingRibbon(i, rec, trailHex, isPowerTrail);

      // Diegetic 3D timing feedback on paddle (sweet-spot warm-white flash + red overload pulse)
      if (ps.cocking && ps.cockAmount > 0.05) {
        const isOver = (ps.overload || 0) > 0.05;
        const isSweet = !isOver && ps.cockAmount >= 0.72;
        const haloColor = isOver
          ? SPIN_COLORS.overload
          : isSweet
            ? SPIN_COLORS.sweet
            : ps.focusArmed
              ? SPIN_COLORS.focus
              : SPIN_COLORS[ps.cockMode] || SPIN_COLORS.topspin;
        const pulse = isOver ? 0.55 + Math.abs(Math.sin(this.animClock * 24)) * 0.45 : 1.0;
        rec.chargeHalo.material.color.setHex(haloColor);
        rec.chargeHalo.material.opacity = (isSweet ? 0.85 : 0.22 + ps.cockAmount * 0.5) * pulse;
        rec.chargeHalo.scale.setScalar(
          isSweet ? 1.18 : 0.9 + ps.cockAmount * 0.28 + (ps.overload || 0) * 0.2
        );
      } else if (ps.focusArmed) {
        rec.chargeHalo.material.color.setHex(SPIN_COLORS.focus);
        rec.chargeHalo.material.opacity = 0.5;
        rec.chargeHalo.scale.setScalar(1.06);
      } else {
        rec.chargeHalo.material.opacity = 0;
      }
    }

    // Clean broadcast aiming reticle on opponent's half of the table
    const myPs = localSlot === 0 || localSlot === 1 ? state.players[localSlot] : null;
    if (this.aimReticle) {
      const showAim =
        this.showAimReticle &&
        myPs &&
        (state.status === 'playing' || (state.status === 'serving' && state.serverSlot === localSlot));
      this.aimReticle.visible = Boolean(showAim);
      if (showAim) {
        const zDir = localSlot === 0 ? -1 : 1;
        const worldAimX = (localSlot === 0 ? myPs.aimX : -myPs.aimX) * (this.table.width * 0.485);
        const depthRatio =
          myPs.cockMode === 'drop'
            ? 0.09 + (typeof myPs.aimY === 'number' ? myPs.aimY : 0.55) * 0.09
            : 0.14 + (typeof myPs.aimY === 'number' ? myPs.aimY : 0.55) * 0.34;
        const worldAimZ = zDir * Math.min(this.table.length * 0.485, this.table.length * depthRatio);

        this.aimReticle.position.set(worldAimX, 0.004, worldAimZ);
        const isOver = (myPs.overload || 0) > 0.05;
        const isSweet = myPs.cocking && !isOver && (myPs.cockAmount || 0) >= 0.72;
        const reticleColor = isOver
          ? SPIN_COLORS.overload
          : isSweet
            ? SPIN_COLORS.sweet
            : myPs.focusArmed
              ? SPIN_COLORS.focus
              : SPIN_COLORS[myPs.cockMode] || SPIN_COLORS.topspin;

        this.aimOuterMat.color.setHex(reticleColor);
        this.aimInnerMat.color.setHex(reticleColor);
        this.aimOuterMat.opacity = isSweet ? 0.96 : myPs.cocking ? 0.85 : 0.55;
        this.aimInnerMat.opacity = isSweet ? 1.0 : myPs.cocking ? 0.9 : 0.55;
        const pulseScale = isOver ? 1.08 + Math.sin(this.animClock * 26) * 0.08 : 1.0;
        const baseScale = myPs.cocking ? 1.18 - (myPs.cockAmount || 0) * 0.36 : 0.95;
        this.aimReticle.scale.setScalar(baseScale * pulseScale);
      }
    }

    // Broadcast Spectator Camera (localSlot === -2) or Fixed Rockstar 3rd-Person Camera
    let targetCamX;
    let targetCamY;
    let targetCamZ;
    let lookX;
    let lookY;
    let lookZ;

    if (localSlot === -2) {
      // TV Broadcast sideline angle for tournament spectators
      const ballPullZ = state.status === 'playing' ? THREE.MathUtils.clamp(this.smoothBall.z * 0.25, -0.45, 0.45) : 0;
      targetCamX = 2.75;
      targetCamY = 1.72;
      targetCamZ = 0.72 + ballPullZ * 0.45;
      lookX = THREE.MathUtils.clamp(this.smoothBall.x * 0.25, -0.35, 0.35);
      lookY = 0.14;
      lookZ = ballPullZ * 0.65;
    } else {
      const camZSign = localSlot === 1 ? -1 : 1;
      const followX = myPs ? myPs.x : 0;
      const followZ = myPs ? myPs.z : camZSign * 1.52;
      const shoulderOffsetX = -camZSign * 0.14;
      const ballPullX = state.status === 'playing' ? THREE.MathUtils.clamp(this.smoothBall.x * 0.12, -0.18, 0.18) : 0;

      targetCamX = followX * 0.62 + shoulderOffsetX + ballPullX;
      targetCamY = 1.66;
      targetCamZ = followZ + camZSign * 1.66;
      lookX = followX * 0.30 + ballPullX * 0.5;
      lookY = 0.1;
      lookZ = -camZSign * 0.44;
    }

    this.camera.position.x += (targetCamX - this.camera.position.x) * 0.12;
    this.camera.position.y += (targetCamY - this.camera.position.y) * 0.12;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * 0.12;

    if (this.fovPunch > 0.05) {
      this.fovPunch *= 0.85;
      this.camera.fov = this.baseFov + this.fovPunch;
      this.camera.updateProjectionMatrix();
    } else if (Math.abs(this.camera.fov - this.baseFov) > 0.05) {
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.shakeAmount > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount *= 0.82;
    }

    this.camera.lookAt(lookX, lookY, lookZ);

    // Update camera-facing ribbon trail AFTER camera is positioned
    if (state.status === 'playing') {
      this.trailHistory.push(this.smoothBall.clone());
      if (this.trailHistory.length > this.trailMaxPoints) this.trailHistory.shift();
    } else {
      this.trailHistory.length = 0;
    }
    this._updateRibbonTrail(spinColor, Boolean(b.isFocus));

    this.renderer.render(this.scene, this.camera);
  }
}
