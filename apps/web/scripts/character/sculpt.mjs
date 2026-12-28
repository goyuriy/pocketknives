/**
 * The yard kid: the thrower everyone plays as. A T-shirt in the player's
 * colour, tracksuit bottoms with stripes, trainers, big hands and a big head —
 * proportions that read from across the circle, on the rig's own bones.
 *
 * Sculpted standing in the rig's T-pose: facing +z, left is +x, metres.
 */
import { block, cutBy, egg, limb, ring, without } from './sdf.mjs';

const mirror = ([x, y, z]) => [-x, y, z];
const both = (make) => [make('Left', (p) => p), make('Right', mirror)].flat();

/** Where the head is: bigger than life, its eyes at the camera's height. */
const HEAD = [0, 1.665, 0.005];
const SKULL = [0.122, 0.136, 0.128];

/** @returns {{ name: string, material: string, melt: number, cell: number, crease?: number, shapes: import('./sdf.mjs').Shape[] }[]} */
export const parts = (joint) => [
  {
    name: 'head',
    material: 'skin',
    melt: 0.03,
    cell: 0.0115,
    shapes: [
      egg('Head', HEAD, SKULL),
      // Jaw and cheeks: a face that is round, not a ball.
      egg('Head', [0, HEAD[1] - 0.06, HEAD[2] + 0.028], [0.094, 0.082, 0.09]),
      limb('Neck', [0, 1.44, -0.02], [0, 1.58, -0.008], 0.052, 0.05),
      ...both((side, at) => [egg('Head', at([0.124, HEAD[1] - 0.012, HEAD[2] - 0.004]), [0.02, 0.034, 0.026])]),
      egg('Head', [0, HEAD[1] - 0.02, HEAD[2] + 0.13], [0.018, 0.02, 0.022]),
    ],
  },
  {
    name: 'arms',
    material: 'skin',
    melt: 0.014,
    cell: 0.0062,
    crease: 0.012,
    shapes: both((side, at) => {
      const j = (name) => joint(`${side}${name}`);
      const finger = (name, thick) => [
        limb(`${side}Hand${name}1`, j(`Hand${name}1`), j(`Hand${name}2`), thick, thick * 0.96),
        limb(`${side}Hand${name}2`, j(`Hand${name}2`), j(`Hand${name}3`), thick * 0.96, thick * 0.92),
        limb(`${side}Hand${name}3`, j(`Hand${name}3`), j(`Hand${name}4`), thick * 0.92, thick * 0.85),
      ];
      const wrist = j('Hand');
      return [
        // From just inside the hem: from the eyes the sleeve is cut open, and an arm running on up would show through.
        limb(`${side}Arm`, at([0.325, 1.438, -0.05]), j('ForeArm'), 0.044, 0.04),
        limb(`${side}ForeArm`, j('ForeArm'), at([0.52, 1.436, -0.05]), 0.04, 0.044),
        limb(`${side}ForeArm`, at([0.52, 1.436, -0.05]), wrist, 0.044, 0.029, [1, 0.94, 1]),
        // The palm, flat, and the heel of the thumb.
        limb(`${side}Hand`, at([wrist[0] * (side === 'Left' ? 1 : -1) + 0.02, 1.436, -0.052]), at([0.785, 1.436, -0.056]), 0.031, 0.036, [1, 0.56, 1.12]),
        limb(`${side}HandThumb1`, j('HandThumb1'), j('HandThumb2'), 0.0155, 0.0135),
        limb(`${side}HandThumb2`, j('HandThumb2'), j('HandThumb3'), 0.0135, 0.0125),
        limb(`${side}HandThumb3`, j('HandThumb3'), j('HandThumb4'), 0.0125, 0.0105),
        ...finger('Index', 0.0108),
        ...finger('Middle', 0.0112),
        ...finger('Ring', 0.0106),
        ...finger('Pinky', 0.0096),
      ];
    }),
  },
  {
    name: 'shirt',
    material: 'shirt',
    melt: 0.05,
    cell: 0.0165,
    crease: 0.035,
    shapes: [
      limb('Spine2', [-0.075, 1.36, -0.012], [0.075, 1.36, -0.012], 0.112, 0.112, [1, 1, 0.92]),
      limb('Spine1', [-0.05, 1.23, 0.006], [0.05, 1.23, 0.006], 0.112, 0.112, [1, 1, 0.94]),
      limb('Spine', [-0.045, 1.1, 0.014], [0.045, 1.1, 0.014], 0.114, 0.114, [1, 1, 0.96]),
      // The hem hangs over the trousers.
      cutBy(limb('Hips', [-0.05, 0.99, 0.014], [0.05, 0.99, 0.014], 0.122, 0.122, [1, 1, 0.98]), [0, 0.955, 0], [0, -1, 0]),
      ...both((side, at) => [
        limb(`${side}Shoulder`, at([0.07, 1.435, -0.03]), at([0.15, 1.438, -0.045]), 0.066, 0.066),
        limb(`${side}Arm`, at([0.16, 1.438, -0.05]), at([0.3, 1.434, -0.05]), 0.064, 0.063),
      ]),
    ].map((shape) => shape),
    // Sleeves end square, as cloth does.
    trimTo: { x: 0.335 },
  },
  {
    name: 'collar',
    material: 'trim',
    melt: 0,
    cell: 0.007,
    shapes: [ring('Spine2', [0, 1.497, -0.02], [0, 1, 0.22], 0.0585, 0.0125)],
  },
  {
    name: 'trousers',
    material: 'trousers',
    melt: 0.03,
    cell: 0.0165,
    crease: 0.05,
    shapes: [
      limb('Hips', [-0.05, 0.99, 0.01], [0.05, 0.99, 0.01], 0.112, 0.112, [1, 0.95, 1]),
      ...both((side, at) => [
        limb(`${side}UpLeg`, at([0.088, 0.93, 0.004]), at([0.087, 0.53, 0.012]), 0.092, 0.069),
        limb(`${side}Leg`, at([0.086, 0.545, 0.006]), at([0.084, 0.16, -0.016]), 0.069, 0.057),
        // Gathered at the cuff.
        egg(`${side}Leg`, at([0.084, 0.135, -0.018]), [0.06, 0.032, 0.062]),
      ]),
    ],
  },
  {
    name: 'stripes',
    material: 'trim',
    melt: 0,
    cell: 0.0075,
    crease: 0.05,
    shapes: both((side, at) =>
      [-0.021, 0.021].flatMap((z) => [
        limb(`${side}UpLeg`, at([0.176, 0.9, z + 0.004]), at([0.151, 0.56, z + 0.01]), 0.0085, 0.0085, [0.8, 1, 1]),
        limb(`${side}Leg`, at([0.15, 0.54, z + 0.008]), at([0.14, 0.17, z - 0.016]), 0.0085, 0.0085, [0.8, 1, 1]),
      ]),
    ),
  },
  {
    name: 'shoes',
    material: 'shoe',
    melt: 0.03,
    cell: 0.012,
    crease: 0.02,
    shapes: both((side, at) => [
      limb(`${side}Foot`, at([0.083, 0.085, -0.035]), at([0.084, 0.062, 0.06]), 0.055, 0.05),
      cutBy(limb(`${side}ToeBase`, at([0.086, 0.048, 0.075]), at([0.088, 0.044, 0.135]), 0.05, 0.043, [1.05, 0.9, 1]), [0, 0.02, 0], [0, -1, 0]),
    ]),
  },
  {
    name: 'soles',
    material: 'trim',
    melt: 0.012,
    cell: 0.0105,
    crease: 0.02,
    shapes: both((side, at) => [
      block(`${side}Foot`, at([0.084, 0.016, 0.0]), [0.056, 0.0165, 0.09], 0.015),
      block(`${side}ToeBase`, at([0.087, 0.016, 0.105]), [0.053, 0.0165, 0.08], 0.015),
      egg(`${side}ToeBase`, at([0.088, 0.034, 0.158]), [0.042, 0.022, 0.026]),
    ]),
  },
  {
    name: 'eyes',
    material: 'ink',
    melt: 0,
    cell: 0.0042,
    shapes: both((side, at) => [egg('Head', at([0.047, HEAD[1] + 0.006, HEAD[2] + 0.119]), [0.0135, 0.0215, 0.009])]),
  },
  {
    name: 'glints',
    material: 'trim',
    melt: 0,
    cell: 0.0022,
    shapes: [0.052, -0.042].map((x) => egg('Head', [x, HEAD[1] + 0.014, HEAD[2] + 0.1275], [0.0042, 0.0055, 0.003])),
  },
  {
    name: 'mouth',
    material: 'ink',
    melt: 0.004,
    cell: 0.0033,
    shapes: [
      limb('Head', [-0.028, HEAD[1] - 0.064, HEAD[2] + 0.1165], [0, HEAD[1] - 0.071, HEAD[2] + 0.1205], 0.0042, 0.005),
      limb('Head', [0, HEAD[1] - 0.071, HEAD[2] + 0.1205], [0.032, HEAD[1] - 0.06, HEAD[2] + 0.115], 0.005, 0.0042),
    ],
  },
  {
    name: 'brows',
    material: 'hair',
    melt: 0.004,
    cell: 0.0045,
    shapes: both((side, at) => [limb('Head', at([0.028, HEAD[1] + 0.046, HEAD[2] + 0.121]), at([0.071, HEAD[1] + 0.049, HEAD[2] + 0.101]), 0.0075, 0.0055)]),
  },
  ...hairstyles(),
];

/** The hair under a hat, or most of a haircut: a shell over the skull, cut away from the face. */
const hairCap = (thick, brow = 0.052) =>
  without(
    cutBy(egg('Head', [0, HEAD[1] + 0.012, HEAD[2] - 0.008], SKULL.map((r) => r + thick)), [0, HEAD[1] - 0.055, -0.03], [0, -1, 0.35]),
    block('Head', [0, HEAD[1] + brow - 0.15, HEAD[2] + 0.13], [0.112, 0.15, 0.11], 0.05),
  );

/** One of these is shown for each seat at the table — see `looks.ts`. */
const hairstyles = () => [
  { name: 'look-cap-hair', material: 'hair', melt: 0.01, cell: 0.012, shapes: [hairCap(0.01, 0.03)] },
  {
    // A baseball cap, worn forwards.
    name: 'look-cap-hat',
    material: 'cap',
    melt: 0.012,
    cell: 0.011,
    shapes: [
      cutBy(egg('Head', [0, HEAD[1] + 0.03, HEAD[2] - 0.004], [0.142, 0.138, 0.146]), [0, HEAD[1] + 0.052, 0], [0, -1, 0.06]),
      cutBy(cutBy(egg('Head', [0, HEAD[1] + 0.048, HEAD[2] + 0.13], [0.105, 0.034, 0.108]), [0, HEAD[1] + 0.052, HEAD[2] + 0.12], [0, -1, -0.16]), [0, HEAD[1] + 0.072, HEAD[2] + 0.12], [0, 1, 0.16]),
      egg('Head', [0, HEAD[1] + 0.168, HEAD[2] - 0.004], [0.014, 0.01, 0.014]),
    ],
  },
  {
    // A mop: locks tumbling every way.
    name: 'look-mop-hair',
    material: 'hair',
    melt: 0.02,
    cell: 0.0115,
    shapes: [
      hairCap(0.02, 0.06),
      ...[[-0.08, 0.1, 0.075], [-0.03, 0.115, 0.1], [0.03, 0.118, 0.098], [0.08, 0.098, 0.07], [0.11, 0.08, 0], [-0.11, 0.08, 0], [0, 0.155, 0], [0.06, 0.14, -0.05], [-0.06, 0.14, -0.05], [0, 0.1, -0.11], [0.08, 0.04, -0.09], [-0.08, 0.04, -0.09]].map(
        ([x, y, z]) => egg('Head', [x, HEAD[1] + y, HEAD[2] + z], [0.046, 0.036, 0.046]),
      ),
    ],
  },
  {
    // A fringe and a ponytail.
    name: 'look-tail-hair',
    material: 'hair',
    melt: 0.016,
    cell: 0.0115,
    shapes: [
      hairCap(0.016, 0.066),
      limb('Head', [-0.09, HEAD[1] + 0.07, HEAD[2] + 0.083], [0.05, HEAD[1] + 0.1, HEAD[2] + 0.103], 0.02, 0.028),
      egg('Head', [0, HEAD[1] + 0.075, HEAD[2] - 0.155], [0.036, 0.036, 0.036]),
      limb('Head', [0, HEAD[1] + 0.07, HEAD[2] - 0.175], [0, HEAD[1] - 0.06, HEAD[2] - 0.225], 0.044, 0.04),
      limb('Neck', [0, HEAD[1] - 0.06, HEAD[2] - 0.225], [0, HEAD[1] - 0.16, HEAD[2] - 0.205], 0.04, 0.012),
    ],
  },
  { name: 'look-tail-band', material: 'cap', melt: 0, cell: 0.009, shapes: [egg('Head', [0, HEAD[1] + 0.076, HEAD[2] - 0.165], [0.042, 0.042, 0.016])] },
  { name: 'look-beanie-hair', material: 'hair', melt: 0.01, cell: 0.012, shapes: [hairCap(0.011, 0.03)] },
  {
    // A knitted hat with a turn-up and a bobble.
    name: 'look-beanie-hat',
    material: 'cap',
    melt: 0.008,
    cell: 0.0115,
    shapes: [
      cutBy(egg('Head', [0, HEAD[1] + 0.036, HEAD[2] - 0.006], [0.142, 0.15, 0.146]), [0, HEAD[1] + 0.05, 0], [0, -1, 0.12]),
      cutBy(cutBy(egg('Head', [0, HEAD[1] + 0.03, HEAD[2] - 0.006], [0.157, 0.16, 0.161]), [0, HEAD[1] + 0.042, 0], [0, -1, 0.12]), [0, HEAD[1] + 0.088, 0], [0, 1, -0.12]),
    ],
  },
  { name: 'look-beanie-bobble', material: 'trim', melt: 0, cell: 0.0095, shapes: [egg('Head', [0, HEAD[1] + 0.2, HEAD[2] - 0.012], [0.036, 0.034, 0.036])] },
];
