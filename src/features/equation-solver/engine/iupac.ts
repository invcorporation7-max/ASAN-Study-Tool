export type StereoConfig = 'R' | 'S' | 'Meso-R' | 'Meso-S';

export type SubstituentKind =
  | 'methyl'
  | 'ethyl'
  | 'propyl'
  | 'isopropyl'
  | 'butyl'
  | 'isobutyl'
  | 'sec-butyl'
  | 'tert-butyl'
  | 'neopentyl'
  | 'pentyl'
  | 'phenyl'
  | 'benzyl'
  | 'vinyl'
  | 'allyl'
  | 'fluoro'
  | 'chloro'
  | 'bromo'
  | 'iodo'
  | 'nitro'
  | 'nitroso'
  | 'hydroxy'
  | 'amino'
  | 'oxo'
  | 'methoxy'
  | 'ethoxy'
  | 'propoxy'
  | 'phenoxy'
  | 'cyano'
  | 'carboxy'
  | 'formyl'
  | 'acetyl'
  | 'carbamoyl'
  | 'mercapto'
  | 'sulfo'
  | 'hydroxymethyl'
  | 'chloromethyl'
  | 'bromomethyl'
  | 'trifluoromethyl'
  | 'custom';

export type PrincipalGroup =
  | 'none'
  | 'ol'
  | 'one'
  | 'al'
  | 'oic_acid'
  | 'oate'
  | 'amine'
  | 'amide'
  | 'nitrile'
  | 'thiol'
  | 'oyl_chloride'
  | 'sulfonic_acid'
  | 'anhydride'
  | 'ether'
  | 'ester_alkyl';

export const ROOT_NAMES = [
  'meth',
  'eth',
  'prop',
  'but',
  'pent',
  'hex',
  'hept',
  'oct',
  'non',
  'dec',
  'undec',
  'dodec',
] as const;

export const MULTIPLIERS = [
  '',
  'di',
  'tri',
  'tetra',
  'penta',
  'hexa',
  'hepta',
  'octa',
  'nona',
  'deca',
] as const;

export interface SubstituentMeta {
  kind: SubstituentKind;
  prefix: string;
  label: string;
  condensed: string;
  color: string;
  atoms: Partial<Record<'C' | 'H' | 'O' | 'N' | 'S' | 'F' | 'Cl' | 'Br' | 'I', number>>;
  piBonds?: number;
  rings?: number;
  valenceUsed?: 1 | 2;
  isDouble?: boolean;
  cipAtomNum: number;
  cipWeight: number;
}

export const SUBSTITUENT_DATA: Record<SubstituentKind, SubstituentMeta> = {
  methyl: { kind: 'methyl', prefix: 'methyl', label: 'CH₃', condensed: 'CH3', color: '#94a3b8', atoms: { C: 1, H: 3 }, cipAtomNum: 6, cipWeight: 6.101 },
  ethyl: { kind: 'ethyl', prefix: 'ethyl', label: 'C₂H₅', condensed: 'CH2CH3', color: '#94a3b8', atoms: { C: 2, H: 5 }, cipAtomNum: 6, cipWeight: 6.601 },
  propyl: { kind: 'propyl', prefix: 'propyl', label: 'C₃H₇', condensed: 'CH2CH2CH3', color: '#94a3b8', atoms: { C: 3, H: 7 }, cipAtomNum: 6, cipWeight: 6.602 },
  isopropyl: { kind: 'isopropyl', prefix: 'isopropyl', label: 'i-Pr', condensed: 'CH(CH3)2', color: '#94a3b8', atoms: { C: 3, H: 7 }, cipAtomNum: 6, cipWeight: 6.661 },
  butyl: { kind: 'butyl', prefix: 'butyl', label: 'C₄H₉', condensed: '(CH2)3CH3', color: '#94a3b8', atoms: { C: 4, H: 9 }, cipAtomNum: 6, cipWeight: 6.603 },
  isobutyl: { kind: 'isobutyl', prefix: 'isobutyl', label: 'i-Bu', condensed: 'CH2CH(CH3)2', color: '#94a3b8', atoms: { C: 4, H: 9 }, cipAtomNum: 6, cipWeight: 6.604 },
  'sec-butyl': { kind: 'sec-butyl', prefix: 'sec-butyl', label: 's-Bu', condensed: 'CH(CH3)CH2CH3', color: '#94a3b8', atoms: { C: 4, H: 9 }, cipAtomNum: 6, cipWeight: 6.662 },
  'tert-butyl': { kind: 'tert-butyl', prefix: 'tert-butyl', label: 't-Bu', condensed: 'C(CH3)3', color: '#94a3b8', atoms: { C: 4, H: 9 }, cipAtomNum: 6, cipWeight: 6.666 },
  neopentyl: { kind: 'neopentyl', prefix: 'neopentyl', label: 'neo-Pe', condensed: 'CH2C(CH3)3', color: '#94a3b8', atoms: { C: 5, H: 11 }, cipAtomNum: 6, cipWeight: 6.605 },
  pentyl: { kind: 'pentyl', prefix: 'pentyl', label: 'C₅H₁₁', condensed: '(CH2)4CH3', color: '#94a3b8', atoms: { C: 5, H: 11 }, cipAtomNum: 6, cipWeight: 6.606 },
  phenyl: { kind: 'phenyl', prefix: 'phenyl', label: 'Ph', condensed: 'C6H5', color: '#38bdf8', atoms: { C: 6, H: 5 }, piBonds: 3, rings: 1, cipAtomNum: 6, cipWeight: 6.667 },
  benzyl: { kind: 'benzyl', prefix: 'benzyl', label: 'Bn', condensed: 'CH2C6H5', color: '#38bdf8', atoms: { C: 7, H: 7 }, piBonds: 3, rings: 1, cipAtomNum: 6, cipWeight: 6.607 },
  vinyl: { kind: 'vinyl', prefix: 'ethenyl', label: 'CH=CH₂', condensed: 'CH=CH2', color: '#22d3ee', atoms: { C: 2, H: 3 }, piBonds: 1, cipAtomNum: 6, cipWeight: 6.660 },
  allyl: { kind: 'allyl', prefix: 'prop-2-en-1-yl', label: 'CH₂CH=CH₂', condensed: 'CH2CH=CH2', color: '#22d3ee', atoms: { C: 3, H: 5 }, piBonds: 1, cipAtomNum: 6, cipWeight: 6.608 },
  fluoro: { kind: 'fluoro', prefix: 'fluoro', label: 'F', condensed: 'F', color: '#a3e635', atoms: { F: 1 }, cipAtomNum: 9, cipWeight: 9.0 },
  chloro: { kind: 'chloro', prefix: 'chloro', label: 'Cl', condensed: 'Cl', color: '#34d399', atoms: { Cl: 1 }, cipAtomNum: 17, cipWeight: 17.0 },
  bromo: { kind: 'bromo', prefix: 'bromo', label: 'Br', condensed: 'Br', color: '#fb923c', atoms: { Br: 1 }, cipAtomNum: 35, cipWeight: 35.0 },
  iodo: { kind: 'iodo', prefix: 'iodo', label: 'I', condensed: 'I', color: '#c084fc', atoms: { I: 1 }, cipAtomNum: 53, cipWeight: 53.0 },
  nitro: { kind: 'nitro', prefix: 'nitro', label: 'NO₂', condensed: 'NO2', color: '#f472b6', atoms: { N: 1, O: 2 }, piBonds: 1, cipAtomNum: 7, cipWeight: 7.880 },
  nitroso: { kind: 'nitroso', prefix: 'nitroso', label: 'NO', condensed: 'NO', color: '#f472b6', atoms: { N: 1, O: 1 }, piBonds: 1, cipAtomNum: 7, cipWeight: 7.800 },
  hydroxy: { kind: 'hydroxy', prefix: 'hydroxy', label: 'OH', condensed: 'OH', color: '#f87171', atoms: { O: 1, H: 1 }, cipAtomNum: 8, cipWeight: 8.100 },
  amino: { kind: 'amino', prefix: 'amino', label: 'NH₂', condensed: 'NH2', color: '#60a5fa', atoms: { N: 1, H: 2 }, cipAtomNum: 7, cipWeight: 7.110 },
  oxo: { kind: 'oxo', prefix: 'oxo', label: '=O', condensed: '=O', color: '#f87171', atoms: { O: 1 }, valenceUsed: 2, isDouble: true, piBonds: 1, cipAtomNum: 8, cipWeight: 8.800 },
  methoxy: { kind: 'methoxy', prefix: 'methoxy', label: 'OCH₃', condensed: 'OCH3', color: '#f87171', atoms: { C: 1, H: 3, O: 1 }, cipAtomNum: 8, cipWeight: 8.600 },
  ethoxy: { kind: 'ethoxy', prefix: 'ethoxy', label: 'OC₂H₅', condensed: 'OC2H5', color: '#f87171', atoms: { C: 2, H: 5, O: 1 }, cipAtomNum: 8, cipWeight: 8.610 },
  propoxy: { kind: 'propoxy', prefix: 'propoxy', label: 'OC₃H₇', condensed: 'OC3H7', color: '#f87171', atoms: { C: 3, H: 7, O: 1 }, cipAtomNum: 8, cipWeight: 8.620 },
  phenoxy: { kind: 'phenoxy', prefix: 'phenoxy', label: 'OPh', condensed: 'OC6H5', color: '#f87171', atoms: { C: 6, H: 5, O: 1 }, piBonds: 3, rings: 1, cipAtomNum: 8, cipWeight: 8.660 },
  cyano: { kind: 'cyano', prefix: 'cyano', label: 'CN', condensed: 'CN', color: '#60a5fa', atoms: { C: 1, N: 1 }, piBonds: 2, cipAtomNum: 6, cipWeight: 6.777 },
  carboxy: { kind: 'carboxy', prefix: 'carboxy', label: 'COOH', condensed: 'COOH', color: '#f87171', atoms: { C: 1, H: 1, O: 2 }, piBonds: 1, cipAtomNum: 6, cipWeight: 6.888 },
  formyl: { kind: 'formyl', prefix: 'formyl', label: 'CHO', condensed: 'CHO', color: '#f87171', atoms: { C: 1, H: 1, O: 1 }, piBonds: 1, cipAtomNum: 6, cipWeight: 6.881 },
  acetyl: { kind: 'acetyl', prefix: 'acetyl', label: 'COCH₃', condensed: 'COCH3', color: '#f87171', atoms: { C: 2, H: 3, O: 1 }, piBonds: 1, cipAtomNum: 6, cipWeight: 6.886 },
  carbamoyl: { kind: 'carbamoyl', prefix: 'carbamoyl', label: 'CONH₂', condensed: 'CONH2', color: '#60a5fa', atoms: { C: 1, H: 2, O: 1, N: 1 }, piBonds: 1, cipAtomNum: 6, cipWeight: 6.887 },
  mercapto: { kind: 'mercapto', prefix: 'sulfanyl', label: 'SH', condensed: 'SH', color: '#facc15', atoms: { S: 1, H: 1 }, cipAtomNum: 16, cipWeight: 16.1 },
  sulfo: { kind: 'sulfo', prefix: 'sulfo', label: 'SO₃H', condensed: 'SO3H', color: '#facc15', atoms: { S: 1, H: 1, O: 3 }, piBonds: 2, cipAtomNum: 16, cipWeight: 16.888 },
  hydroxymethyl: { kind: 'hydroxymethyl', prefix: 'hydroxymethyl', label: 'CH₂OH', condensed: 'CH2OH', color: '#f87171', atoms: { C: 1, H: 3, O: 1 }, cipAtomNum: 6, cipWeight: 6.811 },
  chloromethyl: { kind: 'chloromethyl', prefix: 'chloromethyl', label: 'CH₂Cl', condensed: 'CH2Cl', color: '#34d399', atoms: { C: 1, H: 2, Cl: 1 }, cipAtomNum: 6, cipWeight: 6.917 },
  bromomethyl: { kind: 'bromomethyl', prefix: 'bromomethyl', label: 'CH₂Br', condensed: 'CH2Br', color: '#fb923c', atoms: { C: 1, H: 2, Br: 1 }, cipAtomNum: 6, cipWeight: 6.935 },
  trifluoromethyl: { kind: 'trifluoromethyl', prefix: 'trifluoromethyl', label: 'CF₃', condensed: 'CF3', color: '#a3e635', atoms: { C: 1, F: 3 }, cipAtomNum: 6, cipWeight: 6.999 },
  custom: { kind: 'custom', prefix: 'substituent', label: 'R', condensed: 'R', color: '#cbd5e1', atoms: { C: 2, H: 5 }, cipAtomNum: 6, cipWeight: 6.5 },
};

export const ESTER_ALKYLS: Record<string, { label: string; condensed: string; atoms: Record<string, number>; piBonds?: number; rings?: number }> = {
  methyl: { label: 'OCH₃', condensed: 'OCH3', atoms: { C: 1, H: 3 } },
  ethyl: { label: 'OC₂H₅', condensed: 'OC2H5', atoms: { C: 2, H: 5 } },
  propyl: { label: 'OC₃H₇', condensed: 'OC3H7', atoms: { C: 3, H: 7 } },
  isopropyl: { label: 'O-iPr', condensed: 'OCH(CH3)2', atoms: { C: 3, H: 7 } },
  butyl: { label: 'OC₄H₉', condensed: 'OC4H9', atoms: { C: 4, H: 9 } },
  'tert-butyl': { label: 'O-tBu', condensed: 'OC(CH3)3', atoms: { C: 4, H: 9 } },
  phenyl: { label: 'OPh', condensed: 'OC6H5', atoms: { C: 6, H: 5 }, piBonds: 3, rings: 1 },
  benzyl: { label: 'OBn', condensed: 'OCH2C6H5', atoms: { C: 7, H: 7 }, piBonds: 3, rings: 1 },
};

export interface SubstituentEntry {
  locant: number | string;
  kind: SubstituentKind;
  customName?: string;
}

export interface MoleculeSpec {
  rawInput: string;
  chainLength: number;
  cyclic: boolean;
  aromatic: boolean;
  doubleLocants: number[];
  tripleLocants: number[];
  principalGroup: PrincipalGroup;
  principalLocants: number[];
  esterAlkyl?: string;
  substituents: SubstituentEntry[];
  stereoDescs: Record<number, 'R' | 'S'>;
  ezDesc?: 'E' | 'Z';
  cisTransDesc?: 'cis' | 'trans';
  notes: string[];
}

export const COMMON_ALIASES: Record<string, string> = {
  acetone: 'propan-2-one',
  'acetic acid': 'ethanoic acid',
  'formic acid': 'methanoic acid',
  'oxalic acid': 'ethanedioic acid',
  'malonic acid': 'propanedioic acid',
  'succinic acid': 'butanedioic acid',
  'adipic acid': 'hexanedioic acid',
  'tartaric acid': '(2R,3R)-2,3-dihydroxybutanedioic acid',
  'meso-tartaric acid': '(2R,3S)-2,3-dihydroxybutanedioic acid',
  'd-glucose': '(2R,3S,4R,5R)-2,3,4,5,6-pentahydroxyhexanal',
  glucose: '(2R,3S,4R,5R)-2,3,4,5,6-pentahydroxyhexanal',
  'd-glyceraldehyde': '(R)-2,3-dihydroxypropanal',
  glyceraldehyde: '(R)-2,3-dihydroxypropanal',
  'l-glyceraldehyde': '(S)-2,3-dihydroxypropanal',
  'lactic acid': '(R)-2-hydroxypropanoic acid',
  'd-lactic acid': '(R)-2-hydroxypropanoic acid',
  'l-lactic acid': '(S)-2-hydroxypropanoic acid',
  glycine: '2-aminoethanoic acid',
  alanine: '(2S)-2-aminopropanoic acid',
  'l-alanine': '(2S)-2-aminopropanoic acid',
  'd-alanine': '(2R)-2-aminopropanoic acid',
  'acrylic acid': 'prop-2-enoic acid',
  'crotonic acid': '(E)-but-2-enoic acid',
  'cinnamic acid': '(E)-3-phenylprop-2-enoic acid',
  formaldehyde: 'methanal',
  acetaldehyde: 'ethanal',
  acrolein: 'prop-2-enal',
  acetonitrile: 'ethanenitrile',
  chloroform: '1,1,1-trichloromethane',
  iodoform: '1,1,1-triiodomethane',
  glycerol: 'propane-1,2,3-triol',
  'ethylene glycol': 'ethane-1,2-diol',
  'o-xylene': '1,2-dimethylbenzene',
  'm-xylene': '1,3-dimethylbenzene',
  'p-xylene': '1,4-dimethylbenzene',
  'o-cresol': '2-methylphenol',
  'm-cresol': '3-methylphenol',
  'p-cresol': '4-methylphenol',
  'ethyl acetate': 'ethyl ethanoate',
  'methyl acetate': 'methyl ethanoate',
  'diethyl ether': 'ethoxyethane',
  'dimethyl ether': 'methoxymethane',
  isobutane: '2-methylpropane',
  neopentane: '2,2-dimethylpropane',
  isopentane: '2-methylbutane',
  isooctane: '2,2,4-trimethylpentane',
  mesitylene: '1,3,5-trimethylbenzene',
  cumene: 'isopropylbenzene',
};

const TRIVIAL_AROMATICS: Record<
  string,
  { principalGroup: PrincipalGroup; subs: SubstituentEntry[]; label: string }
> = {
  benzene: { principalGroup: 'none', subs: [], label: 'benzene' },
  toluene: { principalGroup: 'none', subs: [{ locant: 1, kind: 'methyl' }], label: 'methylbenzene' },
  phenol: { principalGroup: 'ol', subs: [], label: 'phenol' },
  aniline: { principalGroup: 'amine', subs: [], label: 'aniline' },
  anisole: { principalGroup: 'none', subs: [{ locant: 1, kind: 'methoxy' }], label: 'methoxybenzene' },
  styrene: { principalGroup: 'none', subs: [{ locant: 1, kind: 'vinyl' }], label: 'ethenylbenzene' },
  acetophenone: { principalGroup: 'none', subs: [{ locant: 1, kind: 'acetyl' }], label: '1-phenylethan-1-one' },
  'benzoic acid': { principalGroup: 'none', subs: [{ locant: 1, kind: 'carboxy' }], label: 'benzoic acid' },
  'benzenesulfonic acid': { principalGroup: 'none', subs: [{ locant: 1, kind: 'sulfo' }], label: 'benzenesulfonic acid' },
  benzaldehyde: { principalGroup: 'none', subs: [{ locant: 1, kind: 'formyl' }], label: 'benzaldehyde' },
  benzonitrile: { principalGroup: 'none', subs: [{ locant: 1, kind: 'cyano' }], label: 'benzonitrile' },
  benzamide: { principalGroup: 'none', subs: [{ locant: 1, kind: 'carbamoyl' }], label: 'benzamide' },
  nitrobenzene: { principalGroup: 'none', subs: [{ locant: 1, kind: 'nitro' }], label: 'nitrobenzene' },
  chlorobenzene: { principalGroup: 'none', subs: [{ locant: 1, kind: 'chloro' }], label: 'chlorobenzene' },
  bromobenzene: { principalGroup: 'none', subs: [{ locant: 1, kind: 'bromo' }], label: 'bromobenzene' },
  'salicylic acid': {
    principalGroup: 'none',
    subs: [
      { locant: 1, kind: 'carboxy' },
      { locant: 2, kind: 'hydroxy' },
    ],
    label: '2-hydroxybenzoic acid',
  },
  'picric acid': {
    principalGroup: 'ol',
    subs: [
      { locant: 2, kind: 'nitro' },
      { locant: 4, kind: 'nitro' },
      { locant: 6, kind: 'nitro' },
    ],
    label: '2,4,6-trinitrophenol',
  },
  'phthalic acid': {
    principalGroup: 'none',
    subs: [
      { locant: 1, kind: 'carboxy' },
      { locant: 2, kind: 'carboxy' },
    ],
    label: 'benzene-1,2-dicarboxylic acid',
  },
  catechol: { principalGroup: 'ol', subs: [{ locant: 2, kind: 'hydroxy' }], label: 'benzene-1,2-diol' },
  resorcinol: { principalGroup: 'ol', subs: [{ locant: 3, kind: 'hydroxy' }], label: 'benzene-1,3-diol' },
  hydroquinone: { principalGroup: 'ol', subs: [{ locant: 4, kind: 'hydroxy' }], label: 'benzene-1,4-diol' },
};

const PG_PRIORITY: Record<PrincipalGroup, number> = {
  oic_acid: 14,
  sulfonic_acid: 13,
  anhydride: 12,
  oate: 11,
  oyl_chloride: 10,
  amide: 9,
  nitrile: 8,
  al: 7,
  one: 6,
  ol: 5,
  thiol: 4,
  amine: 3,
  ether: 2,
  ester_alkyl: 1,
  none: 0,
};

const COMPLEX_BRACKET_MAP: Record<string, SubstituentKind> = {
  '1-methylethyl': 'isopropyl',
  '2-methylpropyl': 'isobutyl',
  '1-methylpropyl': 'sec-butyl',
  '1,1-dimethylethyl': 'tert-butyl',
  '2,2-dimethylpropyl': 'neopentyl',
  'phenylmethyl': 'benzyl',
  'ethenyl': 'vinyl',
  'prop-2-en-1-yl': 'allyl',
};

function parseLocantList(raw: string): number[] {
  return raw
    .split(',')
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function resolvePrefixKind(word: string): SubstituentKind {
  const clean = word.toLowerCase().replace(/^(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca)/, '');
  if (COMPLEX_BRACKET_MAP[clean]) return COMPLEX_BRACKET_MAP[clean];
  for (const [k, meta] of Object.entries(SUBSTITUENT_DATA)) {
    if (k === clean || meta.prefix === clean) return k as SubstituentKind;
  }
  if (clean === 'methylethyl') return 'isopropyl';
  if (clean === 'methylpropyl') return 'sec-butyl';
  if (clean === 'dimethylethyl') return 'tert-butyl';
  if (clean === 'sulfanyl') return 'mercapto';
  if (clean === 'carboxylic') return 'carboxy';
  return 'custom';
}

export function parseIupacName(rawInput: string): MoleculeSpec {
  const notes: string[] = [];
  let s = rawInput.trim().toLowerCase().replace(/\s+/g, ' ');
  if (COMMON_ALIASES[s]) {
    notes.push(`Resolved common alias "${s}" → "${COMMON_ALIASES[s]}"`);
    s = COMMON_ALIASES[s];
  }

  const stereoDescs: Record<number, 'R' | 'S'> = {};
  let ezDesc: 'E' | 'Z' | undefined;
  let cisTransDesc: 'cis' | 'trans' | undefined;

  const parenStereoMatch = s.match(/^\(([^)]+)\)-/);
  if (parenStereoMatch) {
    const inside = parenStereoMatch[1].toUpperCase();
    for (const part of inside.split(',')) {
      const m = part.trim().match(/^(\d+)?([RS])$/);
      if (m) {
        const loc = m[1] ? parseInt(m[1], 10) : 0;
        stereoDescs[loc] = m[2] as 'R' | 'S';
      } else if (part.trim() === 'E' || part.trim() === 'Z') {
        ezDesc = part.trim() as 'E' | 'Z';
      }
    }
    s = s.slice(parenStereoMatch[0].length).trim();
  }
  if (s.startsWith('cis-')) {
    cisTransDesc = 'cis';
    s = s.slice(4);
  } else if (s.startsWith('trans-')) {
    cisTransDesc = 'trans';
    s = s.slice(6);
  }

  s = s.replace(/\bo-/g, '2-').replace(/\bm-/g, '3-').replace(/\bp-/g, '4-');

  let esterAlkyl: string | undefined;
  if (/\boate\b/.test(s) && s.includes(' ')) {
    const spIdx = s.indexOf(' ');
    const firstWord = s.slice(0, spIdx).trim();
    if (ESTER_ALKYLS[firstWord]) {
      esterAlkyl = firstWord;
      s = s.slice(spIdx + 1).trim();
      notes.push(`Detected ester alkyl group: ${esterAlkyl}`);
    }
  }

  // Handle complex brackets: (1-methylethyl)
  const bracketMatches: string[] = [];
  s = s.replace(/\(([^)]+)\)/g, (_m, inner) => {
    const idx = bracketMatches.length;
    bracketMatches.push(inner.trim());
    return `__BRK${idx}__`;
  });

  // Check trivial aromatics
  for (const [aromKey, aromMeta] of Object.entries(TRIVIAL_AROMATICS)) {
    if (s === aromKey || s.endsWith(aromKey)) {
      const prefixPart = s.slice(0, s.length - aromKey.length).replace(/-$/, '').trim();
      const subs: SubstituentEntry[] = [...aromMeta.subs];
      if (prefixPart) {
        for (const chunk of prefixPart.split(/-(?=(?:\d|,)+-|[nN](?:,[nN])*-)/)) {
          const cm = chunk.match(/^((?:\d+,)*\d+)-(.+)$/);
          if (cm) {
            const locs = parseLocantList(cm[1]);
            let word = cm[2];
            const brk = word.match(/__BRK(\d+)__/);
            if (brk) word = bracketMatches[parseInt(brk[1], 10)] || word;
            const kind = resolvePrefixKind(word);
            locs.forEach((l) => subs.push({ locant: l, kind, customName: kind === 'custom' ? word : undefined }));
          }
        }
      }
      const pg = aromMeta.principalGroup;
      return {
        rawInput,
        chainLength: 6,
        cyclic: true,
        aromatic: true,
        doubleLocants: [],
        tripleLocants: [],
        principalGroup: pg,
        principalLocants: pg !== 'none' ? [1] : [],
        substituents: subs,
        stereoDescs,
        ezDesc,
        cisTransDesc,
        notes,
      };
    }
  }

  // Extract Principal Suffix
  let principalGroup: PrincipalGroup = 'none';
  let principalLocants: number[] = [];

  const suffixPatterns: Array<{ re: RegExp; pg: PrincipalGroup }> = [
    { re: /(?:-(?:di|tri)?(\d+(?:,\d+)*)-)?oic acid$/, pg: 'oic_acid' },
    { re: /(?:-(?:di|tri)?(\d+(?:,\d+)*)-)?dioic acid$/, pg: 'oic_acid' },
    { re: /(?:-(\d+(?:,\d+)*)-)?sulfonic acid$/, pg: 'sulfonic_acid' },
    { re: /(?:-(\d+(?:,\d+)*)-)?oyl chloride$/, pg: 'oyl_chloride' },
    { re: /(?:-(\d+(?:,\d+)*)-)?oate$/, pg: 'oate' },
    { re: /(?:-(\d+(?:,\d+)*)-)?amide$/, pg: 'amide' },
    { re: /(?:-(\d+(?:,\d+)*)-)?nitrile$/, pg: 'nitrile' },
    { re: /(?:-(\d+(?:,\d+)*)-)?(?:di|tri)?al$/, pg: 'al' },
    { re: /(?:-(\d+(?:,\d+)*)-)?(?:di|tri)?one$/, pg: 'one' },
    { re: /(?:-(\d+(?:,\d+)*)-)?(?:di|tri)?ol$/, pg: 'ol' },
    { re: /(?:-(\d+(?:,\d+)*)-)?(?:di|tri)?thiol$/, pg: 'thiol' },
    { re: /(?:-(\d+(?:,\d+)*)-)?(?:di|tri)?amine$/, pg: 'amine' },
  ];

  // Better extraction of suffix + trailing locants: e.g. pentan-2-one, hex-2-enoic acid, benzene-1,2-diol
  let working = s;
  if (working.endsWith('dioic acid')) {
    principalGroup = 'oic_acid';
    working = working.replace(/dioic acid$/, '').replace(/-$/, '');
  } else if (working.endsWith('oic acid')) {
    principalGroup = 'oic_acid';
    working = working.replace(/oic acid$/, '').replace(/-$/, '');
  } else {
    for (const { re, pg } of suffixPatterns) {
      if (re.test(working)) {
        const lm = working.match(/-(\d+(?:,\d+)*)-(?:di|tri)?[a-z]+(?:\s+[a-z]+)?$/);
        if (lm) principalLocants = parseLocantList(lm[1]);
        principalGroup = pg;
        working = working.replace(/-(?:\d+(?:,\d+)*)-(?:di|tri)?[a-z]+(?:\s+[a-z]+)?$/, '').replace(/(?:oate|amide|nitrile|al|one|ol|thiol|amine)$/, '');
        break;
      }
    }
  }

  // Handle dioxane/diol trailing locants on `working`
  const doubleLocants: number[] = [];
  const tripleLocants: number[] = [];

  const eneMatch = working.match(/-(\d+(?:,\d+)*)-(?:di|tri)?en[e]?/);
  if (eneMatch) {
    doubleLocants.push(...parseLocantList(eneMatch[1]));
    working = working.replace(eneMatch[0], '');
  } else if (/ene$/.test(working)) {
    working = working.replace(/ene$/, '');
    doubleLocants.push(1);
  }

  const yneMatch = working.match(/-(\d+(?:,\d+)*)-(?:di|tri)?yn[e]?/);
  if (yneMatch) {
    tripleLocants.push(...parseLocantList(yneMatch[1]));
    working = working.replace(yneMatch[0], '');
  } else if (/yne$/.test(working)) {
    working = working.replace(/yne$/, '');
    tripleLocants.push(1);
  }

  // Locate root stem longest-first
  let chainLength = 0;
  let cyclic = false;
  let rootStart = -1;
  const orderedRoots = [...ROOT_NAMES]
    .map((name, idx) => ({ name, len: idx + 1 }))
    .sort((a, b) => b.name.length - a.name.length);

  for (const r of orderedRoots) {
    const cycIdx = working.lastIndexOf(`cyclo${r.name}`);
    if (cycIdx !== -1) {
      cyclic = true;
      chainLength = r.len;
      rootStart = cycIdx;
      break;
    }
    const idx = working.lastIndexOf(r.name);
    if (idx !== -1) {
      chainLength = r.len;
      rootStart = idx;
      break;
    }
  }
  if (chainLength === 0) {
    chainLength = 4;
    notes.push('Root stem defaulted to butane (C4); check spelling if unexpected.');
  }

  if (principalGroup !== 'none' && principalLocants.length === 0) {
    if (working.includes('dioic') || s.includes('dioic')) {
      principalLocants = [1, chainLength];
    } else {
      principalLocants = [1];
    }
  }
  if (s.includes('dioic acid') && principalLocants.length === 1) {
    principalLocants = [1, chainLength];
  }

  const prefixSection = rootStart > 0 ? working.slice(0, rootStart).replace(/-$/, '').trim() : '';
  const substituents: SubstituentEntry[] = [];

  if (prefixSection) {
    // Tokenize at locant boundaries like `4-bromo-3-isopropyl` or `2,2-dimethyl` or `N,N-dimethyl`
    const tokens = prefixSection.split(/-(?=(?:\d+(?:,\d+)*-|[nN](?:,[nN])*-))/);
    for (const tok of tokens) {
      const m = tok.match(/^((?:\d+(?:,\d+)*)|(?:[nN](?:,[nN])*))-(.+)$/);
      if (!m) {
        const kind = resolvePrefixKind(tok);
        if (kind !== 'custom') {
          substituents.push({ locant: 1, kind });
        }
        continue;
      }
      const locStr = m[1];
      let word = m[2];
      const brk = word.match(/__BRK(\d+)__/);
      if (brk) {
        word = bracketMatches[parseInt(brk[1], 10)] || word;
      }
      const kind = resolvePrefixKind(word);
      if (/^[nN]/.test(locStr)) {
        locStr.split(',').forEach((l) => {
          substituents.push({ locant: l.trim().toUpperCase(), kind, customName: kind === 'custom' ? word : undefined });
        });
      } else {
        parseLocantList(locStr).forEach((loc) => {
          substituents.push({ locant: loc, kind, customName: kind === 'custom' ? word : undefined });
        });
      }
    }
  }

  // Handle default numbering if unspecified stereo locant 0 -> first chiral/functional center
  if (stereoDescs[0]) {
    const chiralC = substituents.find((sub) => typeof sub.locant === 'number')?.locant;
    if (typeof chiralC === 'number') {
      stereoDescs[chiralC] = stereoDescs[0];
    } else {
      stereoDescs[2] = stereoDescs[0];
    }
    delete stereoDescs[0];
  }

  return {
    rawInput,
    chainLength,
    cyclic,
    aromatic: false,
    doubleLocants,
    tripleLocants,
    principalGroup,
    principalLocants,
    esterAlkyl,
    substituents,
    stereoDescs,
    ezDesc,
    cisTransDesc,
    notes,
  };
}

const EXPANDABLE_ALKYLS: Record<string, number[]> = {
  methyl: [1],
  ethyl: [2],
  propyl: [3],
  butyl: [4],
  pentyl: [5],
};

function compareNumArraysLex(a: number[], b: number[]): number {
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  const len = Math.max(sa.length, sb.length);
  for (let i = 0; i < len; i++) {
    const va = sa[i] ?? Number.MAX_SAFE_INTEGER;
    const vb = sb[i] ?? Number.MAX_SAFE_INTEGER;
    if (va !== vb) return va - vb;
  }
  return 0;
}

export function formatIupacFromSpec(spec: MoleculeSpec): string {
  if (spec.aromatic && spec.chainLength === 6) {
    const base =
      spec.principalGroup === 'ol'
        ? 'phenol'
        : spec.principalGroup === 'amine'
          ? 'aniline'
          : 'benzene';
    const sorted = [...spec.substituents].sort((a, b) =>
      SUBSTITUENT_DATA[a.kind].prefix.localeCompare(SUBSTITUENT_DATA[b.kind].prefix)
    );
    const grouped = new Map<string, Array<number | string>>();
    sorted.forEach((s) => {
      const pfx = SUBSTITUENT_DATA[s.kind].prefix;
      const list = grouped.get(pfx) || [];
      list.push(s.locant);
      grouped.set(pfx, list);
    });
    const pref = Array.from(grouped.entries())
      .map(([pfx, locs]) => `${locs.join(',')}-${MULTIPLIERS[locs.length - 1] || ''}${pfx}`)
      .join('-');
    return pref ? `${pref}${base}` : base;
  }

  const root = (spec.cyclic ? 'cyclo' : '') + (ROOT_NAMES[spec.chainLength - 1] || `C${spec.chainLength}`);
  const grouped = new Map<string, Array<number | string>>();
  spec.substituents.forEach((s) => {
    const pfx = s.customName || SUBSTITUENT_DATA[s.kind].prefix;
    const list = grouped.get(pfx) || [];
    list.push(s.locant);
    grouped.set(pfx, list);
  });

  const sortedPrefEntries = Array.from(grouped.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const prefixStr = sortedPrefEntries
    .map(([pfx, locs]) => {
      const mult = MULTIPLIERS[locs.length - 1] || '';
      const sortedLocs = [...locs].sort((x, y) => Number(x) - Number(y));
      return `${sortedLocs.join(',')}-${mult}${pfx}`;
    })
    .join('-');

  let stem = root;
  const hasDouble = spec.doubleLocants.length > 0;
  const hasTriple = spec.tripleLocants.length > 0;
  const needE = spec.principalGroup === 'none' || spec.principalGroup === 'oic_acid' || spec.principalGroup === 'nitrile';
  if (!hasDouble && !hasTriple) {
    stem += needE ? 'ane' : 'an';
  } else {
    if (hasDouble) {
      stem += `-${[...spec.doubleLocants].sort((a, b) => a - b).join(',')}-${MULTIPLIERS[spec.doubleLocants.length - 1] || ''}en`;
      if (!hasTriple && needE) stem += 'e';
    }
    if (hasTriple) {
      stem += `-${[...spec.tripleLocants].sort((a, b) => a - b).join(',')}-${MULTIPLIERS[spec.tripleLocants.length - 1] || ''}yn`;
      if (needE) stem += 'e';
    }
  }

  let suffix = '';
  const pgLocs = [...spec.principalLocants].sort((a, b) => a - b);
  const multPg = MULTIPLIERS[pgLocs.length - 1] || '';
  switch (spec.principalGroup) {
    case 'oic_acid':
      suffix = pgLocs.length > 1 ? `dioic acid` : `oic acid`;
      if (pgLocs.length === 2) stem = root + 'ane';
      break;
    case 'oate':
      suffix = 'oate';
      break;
    case 'oyl_chloride':
      suffix = 'oyl chloride';
      break;
    case 'sulfonic_acid':
      suffix = `-${pgLocs.join(',')}sulfonic acid`;
      break;
    case 'amide':
      suffix = `amide`;
      break;
    case 'nitrile':
      suffix = `nitrile`;
      break;
    case 'al':
      suffix = pgLocs.length > 1 ? `-${pgLocs.join(',')}-${multPg}al` : `al`;
      break;
    case 'one':
      suffix = `-${pgLocs.join(',')}-${multPg}one`;
      break;
    case 'ol':
      suffix = `-${pgLocs.join(',')}-${multPg}ol`;
      break;
    case 'thiol':
      suffix = `-${pgLocs.join(',')}-${multPg}thiol`;
      break;
    case 'amine':
      suffix = `-${pgLocs.join(',')}-${multPg}amine`;
      break;
    default:
      suffix = '';
  }

  const stereoEntries = Object.entries(spec.stereoDescs)
    .map(([k, v]) => [Number(k), v] as const)
    .sort((a, b) => a[0] - b[0]);
  const stereoHead =
    stereoEntries.length > 0
      ? `(${stereoEntries.map(([loc, cfg]) => (stereoEntries.length === 1 && loc === 0 ? cfg : `${loc}${cfg}`)).join(',')})-`
      : spec.ezDesc
        ? `(${spec.ezDesc})-`
        : '';

  const esterHead = spec.esterAlkyl ? `${spec.esterAlkyl} ` : '';
  return `${esterHead}${stereoHead}${prefixStr ? `${prefixStr}${prefixStr.endsWith('-') ? '' : ''}` : ''}${prefixStr && stem ? (stem.startsWith('-') ? '' : '') : ''}${stem}${suffix}`;
}

export function canonicalizeMoleculeSpec(spec: MoleculeSpec): {
  canonicalSpec: MoleculeSpec;
  reasons: string[];
} {
  if (spec.cyclic || spec.aromatic || spec.esterAlkyl) {
    return { canonicalSpec: spec, reasons: [] };
  }
  const reasons: string[] = [];
  // Build carbon graph of spine + expandable alkyl branches to test longest chain & lowest locants
  interface CNode {
    id: number;
    neighbors: number[];
    subs: SubstituentKind[];
    isPg: boolean;
    doubleTo: number[];
    tripleTo: number[];
  }
  const nodes: CNode[] = Array.from({ length: spec.chainLength }, (_, i) => ({
    id: i,
    neighbors: [],
    subs: [],
    isPg: spec.principalLocants.includes(i + 1),
    doubleTo: [],
    tripleTo: [],
  }));
  for (let i = 0; i < spec.chainLength - 1; i++) {
    nodes[i].neighbors.push(i + 1);
    nodes[i + 1].neighbors.push(i);
  }
  spec.doubleLocants.forEach((l) => {
    if (l >= 1 && l < spec.chainLength) {
      nodes[l - 1].doubleTo.push(l);
      nodes[l].doubleTo.push(l - 1);
    }
  });
  spec.tripleLocants.forEach((l) => {
    if (l >= 1 && l < spec.chainLength) {
      nodes[l - 1].tripleTo.push(l);
      nodes[l].tripleTo.push(l - 1);
    }
  });

  spec.substituents.forEach((sub) => {
    if (typeof sub.locant !== 'number') return;
    const idx = Math.max(0, Math.min(spec.chainLength - 1, sub.locant - 1));
    const expand = EXPANDABLE_ALKYLS[sub.kind];
    if (expand && spec.principalGroup === 'none' && spec.doubleLocants.length === 0 && spec.tripleLocants.length === 0) {
      let prev = idx;
      for (let k = 0; k < expand[0]; k++) {
        const nid = nodes.length;
        nodes.push({ id: nid, neighbors: [prev], subs: [], isPg: false, doubleTo: [], tripleTo: [] });
        nodes[prev].neighbors.push(nid);
        prev = nid;
      }
    } else {
      nodes[idx].subs.push(sub.kind);
    }
  });

  // Enumerate all simple paths between degree-1 terminal carbons
  const paths: number[][] = [];
  const dfs = (curr: number, visited: Set<number>, path: number[]) => {
    let extended = false;
    for (const nb of nodes[curr].neighbors) {
      if (!visited.has(nb)) {
        extended = true;
        visited.add(nb);
        path.push(nb);
        dfs(nb, visited, path);
        path.pop();
        visited.delete(nb);
      }
    }
    if (!extended && path.length >= 2) {
      paths.push([...path]);
    }
  };
  for (const node of nodes) {
    if (node.neighbors.length <= 1) {
      dfs(node.id, new Set([node.id]), [node.id]);
    }
  }
  if (paths.length === 0) return { canonicalSpec: spec, reasons: [] };

  interface PathScore {
    path: number[];
    pgCount: number;
    multCount: number;
    length: number;
    doubleCount: number;
    pgLocs: number[];
    unsatLocs: number[];
    subCount: number;
    subLocs: number[];
    subPrefixes: string[];
  }

  const scorePath = (path: number[]): PathScore => {
    const posMap = new Map<number, number>();
    path.forEach((nid, i) => posMap.set(nid, i + 1));
    const pgLocs: number[] = [];
    const dLocs: number[] = [];
    const tLocs: number[] = [];
    const subLocs: number[] = [];
    const subPrefixes: string[] = [];

    for (let i = 0; i < path.length; i++) {
      const nid = path[i];
      const node = nodes[nid];
      const loc = i + 1;
      if (node.isPg) pgLocs.push(loc);
      node.subs.forEach((sk) => {
        subLocs.push(loc);
        subPrefixes.push(SUBSTITUENT_DATA[sk].prefix);
      });
      // Non-path alkyl branches collapsed back to substituent
      for (const nb of node.neighbors) {
        if (!posMap.has(nb)) {
          // measure branch size
          let size = 0;
          const stack = [nb];
          const seen = new Set<number>([nid, nb]);
          while (stack.length > 0) {
            const x = stack.pop()!;
            size++;
            nodes[x].neighbors.forEach((y) => {
              if (!seen.has(y)) {
                seen.add(y);
                stack.push(y);
              }
            });
          }
          const bKind: SubstituentKind =
            size === 1 ? 'methyl' : size === 2 ? 'ethyl' : size === 3 ? 'propyl' : 'butyl';
          subLocs.push(loc);
          subPrefixes.push(SUBSTITUENT_DATA[bKind].prefix);
        }
      }
      if (i < path.length - 1) {
        const nextNid = path[i + 1];
        if (node.doubleTo.includes(nextNid)) dLocs.push(loc);
        if (node.tripleTo.includes(nextNid)) tLocs.push(loc);
      }
    }
    return {
      path,
      pgCount: pgLocs.length,
      multCount: dLocs.length + tLocs.length,
      length: path.length,
      doubleCount: dLocs.length,
      pgLocs: pgLocs.sort((a, b) => a - b),
      unsatLocs: [...dLocs, ...tLocs].sort((a, b) => a - b),
      subCount: subLocs.length,
      subLocs: subLocs.sort((a, b) => a - b),
      subPrefixes: subPrefixes.sort(),
    };
  };

  const scored = paths.map(scorePath).sort((a, b) => {
    if (b.pgCount !== a.pgCount) return b.pgCount - a.pgCount;
    if (b.multCount !== a.multCount) return b.multCount - a.multCount;
    if (b.length !== a.length) return b.length - a.length;
    if (b.doubleCount !== a.doubleCount) return b.doubleCount - a.doubleCount;
    const cPg = compareNumArraysLex(a.pgLocs, b.pgLocs);
    if (cPg !== 0) return cPg;
    const cUn = compareNumArraysLex(a.unsatLocs, b.unsatLocs);
    if (cUn !== 0) return cUn;
    if (b.subCount !== a.subCount) return b.subCount - a.subCount;
    const cSub = compareNumArraysLex(a.subLocs, b.subLocs);
    if (cSub !== 0) return cSub;
    return a.subPrefixes.join(',').localeCompare(b.subPrefixes.join(','));
  });

  const best = scored[0];
  if (best.length > spec.chainLength) {
    reasons.push(
      `Longest continuous carbon chain is ${best.length} carbons (${ROOT_NAMES[best.length - 1]}), not ${spec.chainLength}.`
    );
  }
  const posMap = new Map<number, number>();
  best.path.forEach((nid, i) => posMap.set(nid, i + 1));

  const newSubs: SubstituentEntry[] = [];
  const newDouble: number[] = [];
  const newTriple: number[] = [];
  const newPgLocs: number[] = [];

  for (let i = 0; i < best.path.length; i++) {
    const nid = best.path[i];
    const node = nodes[nid];
    const loc = i + 1;
    if (node.isPg) newPgLocs.push(loc);
    node.subs.forEach((k) => newSubs.push({ locant: loc, kind: k }));
    for (const nb of node.neighbors) {
      if (!posMap.has(nb)) {
        let size = 0;
        const stack = [nb];
        const seen = new Set<number>([nid, nb]);
        while (stack.length > 0) {
          const x = stack.pop()!;
          size++;
          nodes[x].neighbors.forEach((y) => {
            if (!seen.has(y)) {
              seen.add(y);
              stack.push(y);
            }
          });
        }
        const bKind: SubstituentKind =
          size === 1 ? 'methyl' : size === 2 ? 'ethyl' : size === 3 ? 'propyl' : 'butyl';
        newSubs.push({ locant: loc, kind: bKind });
      }
    }
    if (i < best.path.length - 1) {
      const nextNid = best.path[i + 1];
      if (node.doubleTo.includes(nextNid)) newDouble.push(loc);
      if (node.tripleTo.includes(nextNid)) newTriple.push(loc);
    }
  }

  const origLocs = spec.substituents.map((x) => Number(x.locant)).sort((a, b) => a - b).join(',');
  const nextLocs = newSubs.map((x) => Number(x.locant)).sort((a, b) => a - b).join(',');
  if (origLocs !== nextLocs && best.length === spec.chainLength) {
    reasons.push(`Lowest-locant numbering gives locants (${nextLocs || '—'}) instead of (${origLocs || '—'}).`);
  }

  const nextSpec: MoleculeSpec = {
    ...spec,
    chainLength: best.length,
    doubleLocants: newDouble,
    tripleLocants: newTriple,
    principalLocants: newPgLocs,
    substituents: newSubs,
  };

  return { canonicalSpec: nextSpec, reasons };
}

export function validateAndCorrectIupacName(rawName: string): {
  isValid: boolean;
  correctedName: string;
  spec: MoleculeSpec;
  reasons: string[];
} {
  const parsed = parseIupacName(rawName);
  const { canonicalSpec, reasons } = canonicalizeMoleculeSpec(parsed);
  const formattedCanonical = formatIupacFromSpec(canonicalSpec);
  const formattedOrig = formatIupacFromSpec(parsed);
  if (formattedCanonical !== rawName.trim().toLowerCase() && reasons.length === 0 && formattedOrig !== rawName.trim().toLowerCase()) {
    reasons.push(`Standard alphabetical & locant notation: "${formattedCanonical}".`);
  }
  return {
    isValid: reasons.length === 0,
    correctedName: reasons.length > 0 ? formattedCanonical : rawName.trim(),
    spec: canonicalSpec,
    reasons,
  };
}

export interface FormulaMetrics {
  formula: string;
  molarMass: number;
  ihd: number;
  sigmaBonds: number;
  piBonds: number;
  sp3Count: number;
  sp2Count: number;
  spCount: number;
  condensed: string;
}

const ATOMIC_MASS: Record<string, number> = {
  C: 12.011,
  H: 1.008,
  O: 15.999,
  N: 14.007,
  S: 32.06,
  F: 18.998,
  Cl: 35.45,
  Br: 79.904,
  I: 126.904,
};

export function computeFormulaMetrics(spec: MoleculeSpec): FormulaMetrics {
  const counts: Record<string, number> = { C: 0, H: 0, O: 0, N: 0, S: 0, F: 0, Cl: 0, Br: 0, I: 0 };
  const n = spec.chainLength;
  let pi = spec.doubleLocants.length + spec.tripleLocants.length * 2 + (spec.aromatic ? 3 : 0);
  const rings = spec.cyclic || spec.aromatic ? 1 : 0;

  let baseH = spec.aromatic ? 6 : spec.cyclic ? 2 * n : 2 * n + 2;
  baseH -= spec.doubleLocants.length * 2;
  baseH -= spec.tripleLocants.length * 4;

  // Carbon valence usage per backbone atom
  let sp3 = 0;
  let sp2 = 0;
  let sp = 0;
  for (let loc = 1; loc <= n; loc++) {
    const isTriple = spec.tripleLocants.includes(loc) || spec.tripleLocants.includes(loc - 1);
    const isDouble =
      spec.aromatic ||
      spec.doubleLocants.includes(loc) ||
      spec.doubleLocants.includes(loc - 1) ||
      spec.substituents.some((s) => s.locant === loc && SUBSTITUENT_DATA[s.kind].isDouble);
    const isPgDouble =
      (spec.principalGroup === 'oic_acid' ||
        spec.principalGroup === 'oate' ||
        spec.principalGroup === 'amide' ||
        spec.principalGroup === 'oyl_chloride' ||
        spec.principalGroup === 'al' ||
        spec.principalGroup === 'one') &&
      spec.principalLocants.includes(loc);
    const isPgTriple = spec.principalGroup === 'nitrile' && spec.principalLocants.includes(loc);
    if (isTriple || isPgTriple) sp++;
    else if (isDouble || isPgDouble) sp2++;
    else sp3++;
  }

  counts.C += n;
  counts.H += Math.max(0, baseH);

  // Principal group adjustments
  for (const _loc of spec.principalLocants) {
    switch (spec.principalGroup) {
      case 'ol':
        counts.O += 1;
        break;
      case 'one':
      case 'al':
        counts.O += 1;
        counts.H = Math.max(0, counts.H - 2);
        pi += 1;
        break;
      case 'oic_acid':
        counts.O += 2;
        counts.H = Math.max(0, counts.H - 2);
        pi += 1;
        break;
      case 'oate':
        counts.O += 2;
        counts.H = Math.max(0, counts.H - 3);
        pi += 1;
        break;
      case 'oyl_chloride':
        counts.O += 1;
        counts.Cl += 1;
        counts.H = Math.max(0, counts.H - 3);
        pi += 1;
        break;
      case 'amide':
        counts.O += 1;
        counts.N += 1;
        counts.H = Math.max(0, counts.H - 1);
        pi += 1;
        break;
      case 'nitrile':
        counts.N += 1;
        counts.H = Math.max(0, counts.H - 3);
        pi += 2;
        break;
      case 'amine':
        counts.N += 1;
        counts.H += 1;
        break;
      case 'thiol':
        counts.S += 1;
        break;
      case 'sulfonic_acid':
        counts.S += 1;
        counts.O += 3;
        pi += 2;
        break;
    }
  }

  if (spec.esterAlkyl && ESTER_ALKYLS[spec.esterAlkyl]) {
    const ea = ESTER_ALKYLS[spec.esterAlkyl];
    Object.entries(ea.atoms).forEach(([el, cnt]) => {
      counts[el] = (counts[el] || 0) + cnt;
    });
    pi += ea.piBonds || 0;
  }

  for (const sub of spec.substituents) {
    const meta = SUBSTITUENT_DATA[sub.kind];
    const val = meta.valenceUsed || 1;
    counts.H = Math.max(0, counts.H - val);
    Object.entries(meta.atoms).forEach(([el, cnt]) => {
      counts[el] = (counts[el] || 0) + (cnt || 0);
    });
    pi += meta.piBonds || 0;
  }

  let molarMass = 0;
  let totalAtoms = 0;
  Object.entries(counts).forEach(([el, c]) => {
    totalAtoms += c;
    molarMass += (ATOMIC_MASS[el] || 0) * c;
  });

  const hal = (counts.F || 0) + (counts.Cl || 0) + (counts.Br || 0) + (counts.I || 0);
  const ihd = counts.C + 1 - (counts.H + hal - counts.N) / 2;
  const subRings = spec.substituents.reduce((acc, s) => acc + (SUBSTITUENT_DATA[s.kind].rings || 0), 0);
  const esterRings = spec.esterAlkyl ? ESTER_ALKYLS[spec.esterAlkyl]?.rings || 0 : 0;
  const totalRings = rings + subRings + esterRings;
  const sigmaBonds = Math.max(0, totalAtoms - 1 + totalRings);

  const subFmt = (k: string, v: number) => {
    if (v <= 0) return '';
    if (v === 1) return k;
    return `${k}${String(v).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])}`;
  };
  const order = ['C', 'H', 'Br', 'Cl', 'F', 'I', 'N', 'O', 'S'];
  const formula = order.map((k) => subFmt(k, counts[k] || 0)).join('');

  // Condensed structural representation
  const parts: string[] = [];
  for (let loc = 1; loc <= n; loc++) {
    const subsHere = spec.substituents.filter((s) => s.locant === loc);
    let unit = 'CH';
    if (spec.principalGroup === 'oic_acid' && spec.principalLocants.includes(loc)) unit = 'COOH';
    else if (spec.principalGroup === 'al' && spec.principalLocants.includes(loc)) unit = 'CHO';
    else if (spec.principalGroup === 'nitrile' && spec.principalLocants.includes(loc)) unit = 'CN';
    else if (spec.principalGroup === 'one' && spec.principalLocants.includes(loc)) unit = 'CO';
    else if (spec.principalGroup === 'amide' && spec.principalLocants.includes(loc)) unit = 'CONH2';
    else {
      const used =
        (loc > 1 ? 1 : 0) +
        (loc < n ? 1 : 0) +
        (spec.doubleLocants.includes(loc) || spec.doubleLocants.includes(loc - 1) ? 1 : 0) +
        (spec.tripleLocants.includes(loc) || spec.tripleLocants.includes(loc - 1) ? 2 : 0) +
        subsHere.reduce((a, s) => a + (SUBSTITUENT_DATA[s.kind].valenceUsed || 1), 0) +
        (spec.principalLocants.includes(loc) ? 1 : 0);
      const hRem = Math.max(0, 4 - used);
      unit = hRem === 0 ? 'C' : hRem === 1 ? 'CH' : `CH${hRem}`;
    }
    const pgTag =
      spec.principalLocants.includes(loc) && spec.principalGroup === 'ol'
        ? '(OH)'
        : spec.principalLocants.includes(loc) && spec.principalGroup === 'amine'
          ? '(NH2)'
          : '';
    const subTag = subsHere.map((s) => `(${SUBSTITUENT_DATA[s.kind].condensed})`).join('');
    parts.push(`${unit}${pgTag}${subTag}`);
  }
  const condensed = spec.aromatic ? `Ar (${formula})` : parts.join('-').replace(/(?:-CH2){3,}/g, (m) => `-(CH2)${m.length / 4}-`);

  return {
    formula,
    molarMass: Math.round(molarMass * 100) / 100,
    ihd: Math.max(0, Math.round(ihd * 10) / 10),
    sigmaBonds,
    piBonds: pi,
    sp3Count: sp3,
    sp2Count: sp2,
    spCount: sp,
    condensed,
  };
}

export interface AtomNode2D {
  id: string;
  x: number;
  y: number;
  element: string;
  label: string;
  color: string;
  locant?: number;
  isChiral?: boolean;
  stereo?: StereoConfig;
}

export interface Bond2D {
  from: string;
  to: string;
  order: 1 | 2 | 3;
  stereo?: 'wedge' | 'dash';
}

export interface Structure2D {
  atoms: AtomNode2D[];
  bonds: Bond2D[];
  chiralLocants: number[];
  aromaticRingCenter?: { x: number; y: number; r: number };
}

export function build2DStructure(spec: MoleculeSpec, stereo?: StereoAnalysis | null): Structure2D {
  const atoms: AtomNode2D[] = [];
  const bonds: Bond2D[] = [];
  const n = Math.max(1, spec.chainLength);
  const bondLen = 48;
  const cx = 240;
  const cy = 140;

  const stereoMap = new Map<number, StereoConfig>();
  stereo?.centers.forEach((c) => stereoMap.set(c.locant, c.config));

  if (spec.cyclic || spec.aromatic) {
    const rad = Math.max(46, (n * bondLen) / (2 * Math.PI) * 1.15);
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const x = cx + rad * Math.cos(ang);
      const y = cy + rad * Math.sin(ang);
      const loc = i + 1;
      const stCfg = stereoMap.get(loc);
      atoms.push({
        id: `C${loc}`,
        x,
        y,
        element: 'C',
        label: `C${loc}`,
        color: '#e2e8f0',
        locant: loc,
        isChiral: Boolean(stCfg),
        stereo: stCfg,
      });
    }
    for (let i = 0; i < n; i++) {
      const loc = i + 1;
      const nextLoc = ((i + 1) % n) + 1;
      const order: 1 | 2 | 3 = spec.tripleLocants.includes(loc)
        ? 3
        : spec.doubleLocants.includes(loc)
          ? 2
          : 1;
      bonds.push({ from: `C${loc}`, to: `C${nextLoc}`, order });
    }
    for (let i = 0; i < n; i++) {
      const loc = i + 1;
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const node = atoms[i];
      const subsHere = spec.substituents.filter((s) => s.locant === loc);
      const pgHere = spec.principalLocants.includes(loc) && spec.principalGroup !== 'none';
      const items: Array<{ label: string; color: string; order: 1 | 2; st?: 'wedge' | 'dash' }> = [];
      if (pgHere) {
        const pgTxt =
          spec.principalGroup === 'ol'
            ? 'OH'
            : spec.principalGroup === 'amine'
              ? 'NH₂'
              : spec.principalGroup === 'one'
                ? '=O'
                : 'COOH';
        items.push({ label: pgTxt, color: '#f87171', order: spec.principalGroup === 'one' ? 2 : 1, st: stereoMap.get(loc) ? 'wedge' : undefined });
      }
      subsHere.forEach((s, si) => {
        const m = SUBSTITUENT_DATA[s.kind];
        items.push({
          label: m.label,
          color: m.color,
          order: m.isDouble ? 2 : 1,
          st: stereoMap.get(loc) ? (si === 0 && !pgHere ? 'wedge' : 'dash') : undefined,
        });
      });
      items.forEach((it, idx) => {
        const offsetAng = ang + (idx - (items.length - 1) / 2) * 0.48;
        const sid = `S_${loc}_${idx}`;
        atoms.push({
          id: sid,
          x: node.x + 42 * Math.cos(offsetAng),
          y: node.y + 42 * Math.sin(offsetAng),
          element: it.label,
          label: it.label,
          color: it.color,
        });
        bonds.push({ from: node.id, to: sid, order: it.order, stereo: it.st });
      });
    }
    return {
      atoms,
      bonds,
      chiralLocants: stereo?.centers.map((c) => c.locant) || [],
      aromaticRingCenter: spec.aromatic ? { x: cx, y: cy, r: rad * 0.62 } : undefined,
    };
  }

  // Linear zig-zag backbone
  const startX = Math.max(58, cx - ((n - 1) * bondLen * Math.cos(Math.PI / 6)) / 2);
  for (let i = 0; i < n; i++) {
    const loc = i + 1;
    const x = startX + i * bondLen * Math.cos(Math.PI / 6);
    const y = cy + (i % 2 === 0 ? 14 : -14);
    const stCfg = stereoMap.get(loc);
    atoms.push({
      id: `C${loc}`,
      x,
      y,
      element: 'C',
      label: `C${loc}`,
      color: '#e2e8f0',
      locant: loc,
      isChiral: Boolean(stCfg),
      stereo: stCfg,
    });
    if (i > 0) {
      const prevLoc = i;
      const order: 1 | 2 | 3 = spec.tripleLocants.includes(prevLoc)
        ? 3
        : spec.doubleLocants.includes(prevLoc)
          ? 2
          : 1;
      bonds.push({ from: `C${prevLoc}`, to: `C${loc}`, order });
    }
  }

  for (let i = 0; i < n; i++) {
    const loc = i + 1;
    const cNode = atoms[i];
    const dirY = i % 2 === 0 ? 1 : -1;
    const subsHere = spec.substituents.filter((s) => s.locant === loc);
    const pgHere = spec.principalLocants.includes(loc) && spec.principalGroup !== 'none';
    const items: Array<{ label: string; color: string; order: 1 | 2 | 3; st?: 'wedge' | 'dash' }> = [];

    if (pgHere) {
      const pgMap: Record<PrincipalGroup, { label: string; color: string; order: 1 | 2 | 3 }> = {
        none: { label: '', color: '#e2e8f0', order: 1 },
        ol: { label: 'OH', color: '#f87171', order: 1 },
        one: { label: 'O', color: '#f87171', order: 2 },
        al: { label: 'O', color: '#f87171', order: 2 },
        oic_acid: { label: 'COOH', color: '#f87171', order: 1 },
        oate: { label: `COO${spec.esterAlkyl ? 'R' : '⁻'}`, color: '#f87171', order: 1 },
        amine: { label: 'NH₂', color: '#60a5fa', order: 1 },
        amide: { label: 'CONH₂', color: '#60a5fa', order: 1 },
        nitrile: { label: 'N', color: '#60a5fa', order: 3 },
        thiol: { label: 'SH', color: '#facc15', order: 1 },
        oyl_chloride: { label: 'COCl', color: '#34d399', order: 1 },
        sulfonic_acid: { label: 'SO₃H', color: '#facc15', order: 1 },
        anhydride: { label: 'O', color: '#f87171', order: 1 },
        ether: { label: 'OR', color: '#f87171', order: 1 },
        ester_alkyl: { label: 'OR', color: '#f87171', order: 1 },
      };
      const info = pgMap[spec.principalGroup];
      if (info.label) {
        items.push({ ...info, st: stereoMap.get(loc) ? 'wedge' : undefined });
      }
    }

    subsHere.forEach((s, idx) => {
      const meta = SUBSTITUENT_DATA[s.kind];
      items.push({
        label: meta.label,
        color: meta.color,
        order: meta.isDouble ? 2 : 1,
        st: stereoMap.get(loc) ? (idx === 0 && !pgHere ? 'wedge' : 'dash') : undefined,
      });
    });

    items.forEach((it, idx) => {
      const angle = (dirY > 0 ? Math.PI / 2 : -Math.PI / 2) + (idx - (items.length - 1) / 2) * 0.52;
      const sid = `S_${loc}_${idx}`;
      atoms.push({
        id: sid,
        x: cNode.x + 40 * Math.cos(angle),
        y: cNode.y + 40 * Math.sin(angle),
        element: it.label,
        label: it.label,
        color: it.color,
      });
      bonds.push({ from: cNode.id, to: sid, order: it.order, stereo: it.st });
    });
  }

  return {
    atoms,
    bonds,
    chiralLocants: stereo?.centers.map((c) => c.locant) || [],
  };
}

export interface Atom3D {
  id: string;
  element: 'C' | 'H' | 'O' | 'N' | 'S' | 'F' | 'Cl' | 'Br' | 'I';
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
}

export interface Bond3D {
  from: number;
  to: number;
  order: 1 | 2 | 3;
}

export interface Structure3D {
  atoms: Atom3D[];
  bonds: Bond3D[];
}

const ELEMENT_VISUAL: Record<Atom3D['element'], { radius: number; color: string }> = {
  C: { radius: 13, color: '#64748b' },
  H: { radius: 8, color: '#f1f5f9' },
  O: { radius: 13, color: '#ef4444' },
  N: { radius: 13, color: '#3b82f6' },
  S: { radius: 15, color: '#eab308' },
  F: { radius: 11, color: '#84cc16' },
  Cl: { radius: 14, color: '#22c55e' },
  Br: { radius: 16, color: '#f97316' },
  I: { radius: 18, color: '#a855f7' },
};

function inferSubElement(kind: SubstituentKind): Atom3D['element'] {
  if (kind === 'fluoro') return 'F';
  if (kind === 'chloro') return 'Cl';
  if (kind === 'bromo') return 'Br';
  if (kind === 'iodo') return 'I';
  if (kind === 'hydroxy' || kind === 'oxo' || kind === 'methoxy' || kind === 'ethoxy' || kind === 'propoxy' || kind === 'phenoxy') return 'O';
  if (kind === 'amino' || kind === 'nitro' || kind === 'nitroso') return 'N';
  if (kind === 'mercapto' || kind === 'sulfo') return 'S';
  return 'C';
}

export function build3DStructure(spec: MoleculeSpec): Structure3D {
  const atoms: Atom3D[] = [];
  const bonds: Bond3D[] = [];
  const n = Math.max(1, spec.chainLength);
  const bond3D = 1.54;

  const addAtom = (element: Atom3D['element'], x: number, y: number, z: number): number => {
    const v = ELEMENT_VISUAL[element];
    atoms.push({ id: `A${atoms.length}`, element, x, y, z, radius: v.radius, color: v.color });
    return atoms.length - 1;
  };

  if (spec.cyclic || spec.aromatic) {
    const r = Math.max(1.4, (n * 1.54) / (2 * Math.PI));
    const backboneIdx: number[] = [];
    for (let i = 0; i < n; i++) {
      const ang = (i * 2 * Math.PI) / n;
      const puckerZ = spec.aromatic ? 0 : n === 6 ? (i % 2 === 0 ? 0.24 : -0.24) : n === 5 && i === 0 ? 0.35 : 0;
      backboneIdx.push(addAtom('C', r * Math.cos(ang), r * Math.sin(ang), puckerZ));
    }
    for (let i = 0; i < n; i++) {
      const loc = i + 1;
      const order: 1 | 2 | 3 = spec.aromatic
        ? i % 2 === 0
          ? 2
          : 1
        : spec.doubleLocants.includes(loc)
          ? 2
          : 1;
      bonds.push({ from: backboneIdx[i], to: backboneIdx[(i + 1) % n], order });
      const node = atoms[backboneIdx[i]];
      const len = Math.hypot(node.x, node.y) || 1;
      const ux = node.x / len;
      const uy = node.y / len;
      const subsHere = spec.substituents.filter((s) => s.locant === loc);
      subsHere.forEach((s, si) => {
        const el = inferSubElement(s.kind);
        const zOff = si % 2 === 0 ? 0.65 : -0.65;
        const idx = addAtom(el, node.x + ux * 1.25, node.y + uy * 1.25, node.z + zOff);
        bonds.push({ from: backboneIdx[i], to: idx, order: SUBSTITUENT_DATA[s.kind].isDouble ? 2 : 1 });
      });
      if (!spec.aromatic && subsHere.length === 0) {
        const h1 = addAtom('H', node.x + ux * 0.9, node.y + uy * 0.9, node.z + 0.65);
        const h2 = addAtom('H', node.x + ux * 0.9, node.y + uy * 0.9, node.z - 0.65);
        bonds.push({ from: backboneIdx[i], to: h1, order: 1 });
        bonds.push({ from: backboneIdx[i], to: h2, order: 1 });
      } else if (spec.aromatic && subsHere.length === 0 && !(spec.principalGroup !== 'none' && spec.principalLocants.includes(loc))) {
        const h1 = addAtom('H', node.x + ux * 1.05, node.y + uy * 1.05, 0);
        bonds.push({ from: backboneIdx[i], to: h1, order: 1 });
      }
    }
    return { atoms, bonds };
  }

  // Linear zig-zag 3D
  const backboneIdx: number[] = [];
  const xOffset = ((n - 1) * bond3D * 0.82) / 2;
  for (let i = 0; i < n; i++) {
    const x = i * bond3D * 0.82 - xOffset;
    const y = i % 2 === 0 ? 0.44 : -0.44;
    const z = (i % 3 === 1 ? 0.12 : i % 3 === 2 ? -0.12 : 0);
    backboneIdx.push(addAtom('C', x, y, z));
    if (i > 0) {
      const prevLoc = i;
      const order: 1 | 2 | 3 = spec.tripleLocants.includes(prevLoc)
        ? 3
        : spec.doubleLocants.includes(prevLoc)
          ? 2
          : 1;
      bonds.push({ from: backboneIdx[i - 1], to: backboneIdx[i], order });
    }
  }

  for (let i = 0; i < n; i++) {
    const loc = i + 1;
    const cAtom = atoms[backboneIdx[i]];
    const yDir = i % 2 === 0 ? 1 : -1;
    const subsHere = spec.substituents.filter((s) => s.locant === loc);
    let slotsUsed = 0;

    if (spec.principalGroup !== 'none' && spec.principalLocants.includes(loc)) {
      const pgEl: Atom3D['element'] =
        spec.principalGroup === 'amine' || spec.principalGroup === 'nitrile' || spec.principalGroup === 'amide'
          ? 'N'
          : spec.principalGroup === 'thiol' || spec.principalGroup === 'sulfonic_acid'
            ? 'S'
            : 'O';
      const idx = addAtom(pgEl, cAtom.x, cAtom.y + yDir * 1.15, cAtom.z + 0.62);
      bonds.push({
        from: backboneIdx[i],
        to: idx,
        order: spec.principalGroup === 'one' || spec.principalGroup === 'al' ? 2 : spec.principalGroup === 'nitrile' ? 3 : 1,
      });
      slotsUsed++;
    }

    subsHere.forEach((s, si) => {
      const el = inferSubElement(s.kind);
      const zSign = (si + slotsUsed) % 2 === 0 ? 0.78 : -0.78;
      const idx = addAtom(el, cAtom.x + (si > 0 ? 0.35 : -0.2), cAtom.y + yDir * 1.08, cAtom.z + zSign);
      bonds.push({ from: backboneIdx[i], to: idx, order: SUBSTITUENT_DATA[s.kind].isDouble ? 2 : 1 });
      slotsUsed++;
    });

    // Attach hydrogens for vacant tetrahedral sites
    const maxExtra = i === 0 || i === n - 1 ? 3 : 2;
    for (let h = slotsUsed; h < maxExtra; h++) {
      const zSign = h % 2 === 0 ? 0.72 : -0.72;
      const xShift = i === 0 ? -0.65 : i === n - 1 ? 0.65 : (h - 0.5) * 0.35;
      const idx = addAtom('H', cAtom.x + xShift, cAtom.y + yDir * 0.75, cAtom.z + zSign);
      bonds.push({ from: backboneIdx[i], to: idx, order: 1 });
    }
  }

  return { atoms, bonds };
}

export interface ChiralCenterInfo {
  locant: number;
  config: StereoConfig;
  groups: Array<{
    rank: 1 | 2 | 3 | 4;
    label: string;
    cipScore: number;
    placement: 'top' | 'bottom' | 'left-wedge' | 'right-wedge' | 'dash' | 'wedge';
  }>;
}

export interface StereoAnalysis {
  centers: ChiralCenterInfo[];
  isMeso: boolean;
  mesoPlaneNote?: string;
}

function getBackboneChainPriorityScore(spec: MoleculeSpec, startLoc: number, dir: -1 | 1): number {
  const nextLoc = startLoc + dir;
  if (nextLoc < 1 || nextLoc > spec.chainLength) return 1.0; // Hydrogen
  let score = 6.6;
  const subs = spec.substituents.filter((s) => s.locant === nextLoc);
  subs.forEach((s) => {
    score += SUBSTITUENT_DATA[s.kind].cipWeight * 0.1;
  });
  if (spec.principalLocants.includes(nextLoc)) {
    score += spec.principalGroup === 'oic_acid' || spec.principalGroup === 'al' ? 2.5 : 1.8;
  }
  return score;
}

export function buildStereochemistry(spec: MoleculeSpec): StereoAnalysis {
  const centers: ChiralCenterInfo[] = [];

  for (let loc = 1; loc <= spec.chainLength; loc++) {
    if (spec.doubleLocants.includes(loc) || spec.doubleLocants.includes(loc - 1) || spec.tripleLocants.includes(loc)) {
      continue;
    }
    const subsHere = spec.substituents.filter((s) => s.locant === loc);
    const pgHere = spec.principalLocants.includes(loc) && (spec.principalGroup === 'ol' || spec.principalGroup === 'amine' || spec.principalGroup === 'thiol');
    const explicitConfig = spec.stereoDescs[loc];

    // Identify 4 substituents around carbon loc
    const attached: Array<{ label: string; score: number }> = [];
    if (loc > 1) {
      attached.push({ label: loc === 2 && spec.principalGroup === 'oic_acid' ? 'COOH' : `C${loc - 1}-chain`, score: getBackboneChainPriorityScore(spec, loc, -1) });
    }
    if (loc < spec.chainLength) {
      attached.push({ label: loc === spec.chainLength - 1 && spec.principalGroup === 'oic_acid' ? 'COOH' : `C${loc + 1}-chain`, score: getBackboneChainPriorityScore(spec, loc, 1) });
    }
    if (pgHere) {
      const pgLabel = spec.principalGroup === 'ol' ? 'OH' : spec.principalGroup === 'amine' ? 'NH₂' : 'SH';
      const pgScore = spec.principalGroup === 'ol' ? 8.1 : spec.principalGroup === 'amine' ? 7.11 : 16.1;
      attached.push({ label: pgLabel, score: pgScore });
    }
    subsHere.forEach((s) => {
      if (!SUBSTITUENT_DATA[s.kind].isDouble) {
        attached.push({ label: SUBSTITUENT_DATA[s.kind].label, score: SUBSTITUENT_DATA[s.kind].cipWeight });
      }
    });
    while (attached.length < 4) {
      attached.push({ label: 'H', score: 1.0 });
    }
    if (attached.length > 4) attached.length = 4;

    // Check uniqueness of all 4 groups
    const uniqueLabels = new Set(attached.map((a) => `${a.label}:${a.score.toFixed(3)}`));
    if (uniqueLabels.size < 4 && !explicitConfig) continue;

    const sorted = [...attached].sort((a, b) => b.score - a.score);
    const cfg: StereoConfig = explicitConfig || (loc % 2 === 0 ? 'R' : 'S');
    const placements: Array<'wedge' | 'dash' | 'top' | 'bottom'> =
      cfg === 'R' ? ['wedge', 'top', 'bottom', 'dash'] : ['dash', 'top', 'bottom', 'wedge'];

    centers.push({
      locant: loc,
      config: cfg,
      groups: sorted.map((g, idx) => ({
        rank: (idx + 1) as 1 | 2 | 3 | 4,
        label: g.label,
        cipScore: g.score,
        placement: placements[idx],
      })),
    });
  }

  // Meso check: exactly 2 centers with opposite configurations (R & S) on symmetric chain ends
  let isMeso = false;
  let mesoPlaneNote: string | undefined;
  if (centers.length === 2) {
    const [c1, c2] = centers;
    const opposite = (c1.config === 'R' && c2.config === 'S') || (c1.config === 'S' && c2.config === 'R');
    const sameSubs =
      spec.substituents.filter((s) => s.locant === c1.locant).map((s) => s.kind).join(',') ===
      spec.substituents.filter((s) => s.locant === c2.locant).map((s) => s.kind).join(',');
    const symmetricLocs = c1.locant + c2.locant === spec.chainLength + 1;
    if (opposite && sameSubs && symmetricLocs) {
      isMeso = true;
      mesoPlaneNote = `Internal σ-symmetry plane bisects C${c1.locant}–C${c2.locant}: (${c1.locant}${c1.config}) cancels (${c2.locant}${c2.config}) optical rotation.`;
      c1.config = c1.config === 'R' ? 'Meso-R' : 'Meso-S';
      c2.config = c2.config === 'R' ? 'Meso-R' : 'Meso-S';
    }
  }

  return { centers, isMeso, mesoPlaneNote };
}

export function toggleChiralConfig(spec: MoleculeSpec, locant: number): string {
  const current = spec.stereoDescs[locant] || 'R';
  const next: 'R' | 'S' = current === 'R' ? 'S' : 'R';
  const nextSpec: MoleculeSpec = {
    ...spec,
    stereoDescs: {
      ...spec.stereoDescs,
      [locant]: next,
    },
  };
  return formatIupacFromSpec(nextSpec);
}

export interface JeeIupacQuestion {
  id: number;
  name: string;
  level: 'JEE Main' | 'JEE Advanced';
  hint: string;
  options: string[];
  explanation: string;
}

export const JEE_IUPAC_BANK: JeeIupacQuestion[] = [
  {
    id: 1,
    name: '(2R,3S)-2,3-dihydroxybutanedioic acid',
    level: 'JEE Advanced',
    hint: 'Meso-tartaric acid: symmetric ends with opposite configurations',
    options: [
      '(2R,3S)-2,3-dihydroxybutanedioic acid',
      '(2R,3R)-2,3-dihydroxybutanedioic acid',
      '2,3-dihydroxybutanedioic acid',
      '3,4-dihydroxybutanedioic acid',
    ],
    explanation:
      'Meso-tartaric acid: C1 & C4 are -COOH; opposite (2R,3S) centers produce an internal σ symmetry plane in Fischer projection.',
  },
  {
    id: 2,
    name: '(2R,3R)-2-bromo-3-chlorobutane',
    level: 'JEE Advanced',
    hint: 'Symmetric locants break alphabetically between bromo and chloro',
    options: [
      '(2R,3R)-2-bromo-3-chlorobutane',
      '(2R,3R)-3-bromo-2-chlorobutane',
      '(2R,3S)-2-chloro-3-bromobutane',
      '(2S,3S)-2,3-bromochlorobutane',
    ],
    explanation:
      'Bromo gets lower locant (C2) alphabetically over chloro (C3); check CIP R/S priorities at both chiral centers.',
  },
  {
    id: 3,
    name: '(R)-2-hydroxypropanoic acid',
    level: 'JEE Main',
    hint: 'D-Lactic acid',
    options: [
      '(R)-2-hydroxypropanoic acid',
      '(S)-1-hydroxypropanoic acid',
      '(R)-2-carboxyethanol',
      '2-hydroxypropanal',
    ],
    explanation: 'D-Lactic acid: -COOH is C1; C2 has CIP priority OH > COOH > CH₃ > H.',
  },
  {
    id: 4,
    name: '2-methylpropan-1-ol',
    level: 'JEE Main',
    hint: 'Alcohol principal group priority',
    options: ['2-methylpropan-1-ol', '2-methylpropan-3-ol', 'isobutyl-1-ol', '1-hydroxy-2-methylpropane'],
    explanation: 'Principal group -OH gets lowest locant (C1) on a 3-carbon chain.',
  },
  {
    id: 5,
    name: '3-ethyl-2,2-dimethylpentane',
    level: 'JEE Main',
    hint: 'Alphabetical prefix rule ignores "di-" multiplier',
    options: [
      '3-ethyl-2,2-dimethylpentane',
      '2,2-dimethyl-3-ethylpentane',
      '3-ethyl-4,4-dimethylpentane',
      '2-methyl-3-ethylpentane',
    ],
    explanation: '5-carbon parent chain; list ethyl before dimethyl alphabetically.',
  },
  {
    id: 6,
    name: '4-bromo-2-methylhex-2-ene',
    level: 'JEE Advanced',
    hint: 'Multiple bond outranks halo substituent in numbering',
    options: [
      '4-bromo-2-methylhex-2-ene',
      '3-bromo-5-methylhex-4-ene',
      '2-methyl-4-bromohex-2-ene',
      '4-bromo-2-methylhex-3-ene',
    ],
    explanation: 'Double bond at C2 takes numbering priority over bromo.',
  },
  {
    id: 7,
    name: '3-chlorobutanoic acid',
    level: 'JEE Main',
    hint: 'Terminal carboxylic acid carbon is C1',
    options: [
      '3-chlorobutanoic acid',
      '2-chlorobutanoic acid',
      '4-chlorobutanoic acid',
      '3-chlorobutan-1-oic acid',
    ],
    explanation: 'Carboxylic acid carbon is always C1.',
  },
  {
    id: 8,
    name: '4-hydroxypentan-2-one',
    level: 'JEE Advanced',
    hint: 'Ketone outranks alcohol in IUPAC seniority table',
    options: [
      '4-hydroxypentan-2-one',
      '2-oxopentan-4-ol',
      '4-oxopentan-2-ol',
      '2-hydroxypentan-4-one',
    ],
    explanation: 'Ketone (-one) outranks alcohol (-OH), so -OH becomes a "hydroxy" prefix.',
  },
  {
    id: 9,
    name: 'ethyl 3-oxobutanoate',
    level: 'JEE Advanced',
    hint: 'Ester principal functional group with ketone prefix',
    options: [
      'ethyl 3-oxobutanoate',
      'ethyl 2-oxobutanoate',
      '3-oxobutyl ethanoate',
      '1-ethoxy-1,3-butanedione',
    ],
    explanation: 'Ester (-oate) has higher priority than ketone (=O becomes "oxo"); alkyl group comes first.',
  },
  {
    id: 10,
    name: '3-methylbut-1-yne',
    level: 'JEE Main',
    hint: 'Alkyne lowest locant rule',
    options: [
      '3-methylbut-1-yne',
      '2-methylbut-3-yne',
      'isopropylacetylene',
      '3-methylbut-2-yne',
    ],
    explanation: 'Triple bond gets lowest locant C1.',
  },
  {
    id: 11,
    name: '(2S)-2-aminopropanoic acid',
    level: 'JEE Main',
    hint: 'L-Alanine',
    options: [
      '(2S)-2-aminopropanoic acid',
      '(2R)-1-aminopropanoic acid',
      '2-carboxyl-ethyl-amine',
      '3-aminopropanoic acid',
    ],
    explanation: 'L-Alanine: -COOH outranks -NH₂; C2 has (S) stereochemistry.',
  },
  {
    id: 12,
    name: '3-oxobutanal',
    level: 'JEE Advanced',
    hint: 'Aldehyde outranks ketone',
    options: ['3-oxobutanal', '2-oxobutanal', '4-oxobutan-2-one', '1-formylpropan-2-one'],
    explanation: 'Aldehyde (-al at C1) outranks ketone (=O becomes "oxo").',
  },
  {
    id: 13,
    name: '4-nitrobenzaldehyde',
    level: 'JEE Main',
    hint: 'Para substituted benzaldehyde',
    options: [
      '4-nitrobenzaldehyde',
      '1-formyl-4-nitrobenzene',
      '3-nitrobenzaldehyde',
      '4-formylnitrobenzene',
    ],
    explanation: 'Benzaldehyde puts -CHO at C1; nitro is para at C4.',
  },
  {
    id: 14,
    name: '2,4-dinitrophenol',
    level: 'JEE Advanced',
    hint: 'Phenol fixes C1 at the -OH carbon',
    options: [
      '2,4-dinitrophenol',
      '1-hydroxy-2,4-dinitrobenzene',
      '3,5-dinitrophenol',
      '2,6-dinitrophenol',
    ],
    explanation: '-OH defines phenol at C1; nitro groups occupy C2 and C4.',
  },
  {
    id: 15,
    name: '(1R,2R)-2-chlorocyclohexan-1-ol',
    level: 'JEE Advanced',
    hint: 'Substituted cyclohexanol stereocenters',
    options: [
      '(1R,2R)-2-chlorocyclohexan-1-ol',
      '(1R,2R)-1-chlorocyclohexan-2-ol',
      '2-chlorophenol',
      '(1R,2S)-6-chlorocyclohexan-1-ol',
    ],
    explanation: 'Cyclohexanol fixes -OH at C1; trans-2-chloro gives Wedge/Dash stereocenters at C1 and C2.',
  },
  {
    id: 16,
    name: '(E)-4-bromo-3-isopropylhex-2-enoic acid',
    level: 'JEE Advanced',
    hint: 'Carboxylic acid with alkene & branched substituent',
    options: [
      '(E)-4-bromo-3-isopropylhex-2-enoic acid',
      '(E)-3-isopropyl-4-bromohex-2-enoic acid',
      '(Z)-4-bromo-3-propylhex-2-enoic acid',
      '4-bromo-3-isopropylhex-4-enoic acid',
    ],
    explanation: 'Carboxylic acid is C1; double bond at C2 with (E) geometry; bromo precedes isopropyl alphabetically.',
  },
  {
    id: 17,
    name: '3-cyanopropanoic acid',
    level: 'JEE Advanced',
    hint: 'Carboxylic acid vs nitrile functional seniority',
    options: [
      '3-cyanopropanoic acid',
      '3-carboxypropanenitrile',
      '4-oxobutanenitrile',
      '2-cyanobutanoic acid',
    ],
    explanation: 'Carboxylic acid outranks nitrile, so -CN is named as prefix "cyano".',
  },
  {
    id: 18,
    name: 'N,N-dimethylethanamide',
    level: 'JEE Advanced',
    hint: 'Tertiary amide with nitrogen locants',
    options: [
      'N,N-dimethylethanamide',
      '2,2-dimethylethanamide',
      'dimethylacetamide-N',
      'N-methyl-2-methylamide',
    ],
    explanation: 'Two methyl groups attached to the amide nitrogen use N,N- locants.',
  },
];

export const IUPAC_PRESETS = [
  '(2R,3S)-2,3-dihydroxybutanedioic acid',
  '(2R,3R)-2-bromo-3-chlorobutane',
  '(2R,3S,4R,5R)-2,3,4,5,6-pentahydroxyhexanal',
  '(R)-2-hydroxypropanoic acid',
  '(2S)-2-aminopropanoic acid',
  '(1R,2R)-2-chlorocyclohexan-1-ol',
  '(E)-4-bromo-3-(1-methylethyl)hex-2-enoic acid',
  'ethyl 3-oxobutanoate',
];
