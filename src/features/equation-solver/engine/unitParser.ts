import { normalizeMathUnicode } from './ast';

export interface DimVec {
  M: number;
  L: number;
  T: number;
  I: number;
  K: number;
  mol: number;
  isAngle?: boolean;
}

export interface UnitAtom {
  symbol: string;
  name: string;
  toSiScale: number;
  toSiOffset?: number;
  dim: DimVec;
}

export interface ParsedUnit {
  raw: string;
  normalized: string;
  commonName: string;
  toSiScale: number;
  toSiOffset: number;
  isAffineTemp: boolean;
  isDimensionless: boolean;
  isAngle?: boolean;
  dim: DimVec;
}

export interface UnitConversionRecord {
  symbol: string;
  explanation: string;
}

export interface OutputParamSpec {
  symbol: string;
  targetUnit?: string;
}

const zeroDim = (): DimVec => ({ M: 0, L: 0, T: 0, I: 0, K: 0, mol: 0 });
const addDim = (a: DimVec, b: DimVec, factor = 1): DimVec => ({
  M: a.M + b.M * factor,
  L: a.L + b.L * factor,
  T: a.T + b.T * factor,
  I: a.I + b.I * factor,
  K: a.K + b.K * factor,
  mol: a.mol + b.mol * factor,
  isAngle: a.isAngle || b.isAngle,
});

export function sameDim(a: DimVec, b: DimVec): boolean {
  return a.M === b.M && a.L === b.L && a.T === b.T && a.I === b.I && a.K === b.K && a.mol === b.mol;
}

const mkDim = (partial: Partial<DimVec>): DimVec => ({ ...zeroDim(), ...partial });

export const ATOM_CATALOG: Record<string, UnitAtom> = {
  // Length
  m: { symbol: 'm', name: 'metre', toSiScale: 1, dim: mkDim({ L: 1 }) },
  metre: { symbol: 'm', name: 'metre', toSiScale: 1, dim: mkDim({ L: 1 }) },
  meter: { symbol: 'm', name: 'metre', toSiScale: 1, dim: mkDim({ L: 1 }) },
  metres: { symbol: 'm', name: 'metre', toSiScale: 1, dim: mkDim({ L: 1 }) },
  meters: { symbol: 'm', name: 'metre', toSiScale: 1, dim: mkDim({ L: 1 }) },
  km: { symbol: 'km', name: 'kilometre', toSiScale: 1e3, dim: mkDim({ L: 1 }) },
  cm: { symbol: 'cm', name: 'centimetre', toSiScale: 1e-2, dim: mkDim({ L: 1 }) },
  mm: { symbol: 'mm', name: 'millimetre', toSiScale: 1e-3, dim: mkDim({ L: 1 }) },
  dm: { symbol: 'dm', name: 'decimetre', toSiScale: 1e-1, dim: mkDim({ L: 1 }) },
  um: { symbol: 'μm', name: 'micrometre', toSiScale: 1e-6, dim: mkDim({ L: 1 }) },
  'μm': { symbol: 'μm', name: 'micrometre', toSiScale: 1e-6, dim: mkDim({ L: 1 }) },
  nm: { symbol: 'nm', name: 'nanometre', toSiScale: 1e-9, dim: mkDim({ L: 1 }) },
  pm: { symbol: 'pm', name: 'picometre', toSiScale: 1e-12, dim: mkDim({ L: 1 }) },
  fm: { symbol: 'fm', name: 'femtometre', toSiScale: 1e-15, dim: mkDim({ L: 1 }) },
  'Å': { symbol: 'Å', name: 'angstrom', toSiScale: 1e-10, dim: mkDim({ L: 1 }) },
  angstrom: { symbol: 'Å', name: 'angstrom', toSiScale: 1e-10, dim: mkDim({ L: 1 }) },
  ft: { symbol: 'ft', name: 'foot', toSiScale: 0.3048, dim: mkDim({ L: 1 }) },
  foot: { symbol: 'ft', name: 'foot', toSiScale: 0.3048, dim: mkDim({ L: 1 }) },
  feet: { symbol: 'ft', name: 'foot', toSiScale: 0.3048, dim: mkDim({ L: 1 }) },
  inch: { symbol: 'in', name: 'inch', toSiScale: 0.0254, dim: mkDim({ L: 1 }) },
  inches: { symbol: 'in', name: 'inch', toSiScale: 0.0254, dim: mkDim({ L: 1 }) },
  yd: { symbol: 'yd', name: 'yard', toSiScale: 0.9144, dim: mkDim({ L: 1 }) },
  mi: { symbol: 'mi', name: 'mile', toSiScale: 1609.344, dim: mkDim({ L: 1 }) },
  mile: { symbol: 'mi', name: 'mile', toSiScale: 1609.344, dim: mkDim({ L: 1 }) },
  miles: { symbol: 'mi', name: 'mile', toSiScale: 1609.344, dim: mkDim({ L: 1 }) },
  au: { symbol: 'AU', name: 'astronomical unit', toSiScale: 1.495978707e11, dim: mkDim({ L: 1 }) },
  ly: { symbol: 'ly', name: 'light-year', toSiScale: 9.46073047e15, dim: mkDim({ L: 1 }) },

  // Mass
  kg: { symbol: 'kg', name: 'kilogram', toSiScale: 1, dim: mkDim({ M: 1 }) },
  g: { symbol: 'g', name: 'gram', toSiScale: 1e-3, dim: mkDim({ M: 1 }) },
  gm: { symbol: 'g', name: 'gram', toSiScale: 1e-3, dim: mkDim({ M: 1 }) },
  gram: { symbol: 'g', name: 'gram', toSiScale: 1e-3, dim: mkDim({ M: 1 }) },
  grams: { symbol: 'g', name: 'gram', toSiScale: 1e-3, dim: mkDim({ M: 1 }) },
  mg: { symbol: 'mg', name: 'milligram', toSiScale: 1e-6, dim: mkDim({ M: 1 }) },
  ug: { symbol: 'μg', name: 'microgram', toSiScale: 1e-9, dim: mkDim({ M: 1 }) },
  'μg': { symbol: 'μg', name: 'microgram', toSiScale: 1e-9, dim: mkDim({ M: 1 }) },
  tonne: { symbol: 't', name: 'metric tonne', toSiScale: 1000, dim: mkDim({ M: 1 }) },
  lb: { symbol: 'lb', name: 'pound', toSiScale: 0.45359237, dim: mkDim({ M: 1 }) },
  lbs: { symbol: 'lb', name: 'pound', toSiScale: 0.45359237, dim: mkDim({ M: 1 }) },
  slug: { symbol: 'slug', name: 'slug', toSiScale: 14.593903, dim: mkDim({ M: 1 }) },
  amu: { symbol: 'u', name: 'atomic mass unit', toSiScale: 1.6605390666e-27, dim: mkDim({ M: 1 }) },

  // Time
  s: { symbol: 's', name: 'second', toSiScale: 1, dim: mkDim({ T: 1 }) },
  sec: { symbol: 's', name: 'second', toSiScale: 1, dim: mkDim({ T: 1 }) },
  secs: { symbol: 's', name: 'second', toSiScale: 1, dim: mkDim({ T: 1 }) },
  second: { symbol: 's', name: 'second', toSiScale: 1, dim: mkDim({ T: 1 }) },
  seconds: { symbol: 's', name: 'second', toSiScale: 1, dim: mkDim({ T: 1 }) },
  ms: { symbol: 'ms', name: 'millisecond', toSiScale: 1e-3, dim: mkDim({ T: 1 }) },
  us: { symbol: 'μs', name: 'microsecond', toSiScale: 1e-6, dim: mkDim({ T: 1 }) },
  'μs': { symbol: 'μs', name: 'microsecond', toSiScale: 1e-6, dim: mkDim({ T: 1 }) },
  ns: { symbol: 'ns', name: 'nanosecond', toSiScale: 1e-9, dim: mkDim({ T: 1 }) },
  min: { symbol: 'min', name: 'minute', toSiScale: 60, dim: mkDim({ T: 1 }) },
  mins: { symbol: 'min', name: 'minute', toSiScale: 60, dim: mkDim({ T: 1 }) },
  minute: { symbol: 'min', name: 'minute', toSiScale: 60, dim: mkDim({ T: 1 }) },
  minutes: { symbol: 'min', name: 'minute', toSiScale: 60, dim: mkDim({ T: 1 }) },
  h: { symbol: 'h', name: 'hour', toSiScale: 3600, dim: mkDim({ T: 1 }) },
  hr: { symbol: 'h', name: 'hour', toSiScale: 3600, dim: mkDim({ T: 1 }) },
  hrs: { symbol: 'h', name: 'hour', toSiScale: 3600, dim: mkDim({ T: 1 }) },
  hour: { symbol: 'h', name: 'hour', toSiScale: 3600, dim: mkDim({ T: 1 }) },
  hours: { symbol: 'h', name: 'hour', toSiScale: 3600, dim: mkDim({ T: 1 }) },
  day: { symbol: 'day', name: 'day', toSiScale: 86400, dim: mkDim({ T: 1 }) },
  days: { symbol: 'day', name: 'day', toSiScale: 86400, dim: mkDim({ T: 1 }) },
  yr: { symbol: 'yr', name: 'year', toSiScale: 31557600, dim: mkDim({ T: 1 }) },
  year: { symbol: 'yr', name: 'year', toSiScale: 31557600, dim: mkDim({ T: 1 }) },

  // Speed shorthands
  kmph: { symbol: 'km h⁻¹', name: 'kilometre per hour', toSiScale: 1000 / 3600, dim: mkDim({ L: 1, T: -1 }) },
  mph: { symbol: 'mi h⁻¹', name: 'mile per hour', toSiScale: 1609.344 / 3600, dim: mkDim({ L: 1, T: -1 }) },

  // Force
  N: { symbol: 'N', name: 'newton', toSiScale: 1, dim: mkDim({ M: 1, L: 1, T: -2 }) },
  kN: { symbol: 'kN', name: 'kilonewton', toSiScale: 1e3, dim: mkDim({ M: 1, L: 1, T: -2 }) },
  mN: { symbol: 'mN', name: 'millinewton', toSiScale: 1e-3, dim: mkDim({ M: 1, L: 1, T: -2 }) },
  dyn: { symbol: 'dyne', name: 'dyne', toSiScale: 1e-5, dim: mkDim({ M: 1, L: 1, T: -2 }) },
  dyne: { symbol: 'dyne', name: 'dyne', toSiScale: 1e-5, dim: mkDim({ M: 1, L: 1, T: -2 }) },
  kgf: { symbol: 'kgf', name: 'kilogram-force', toSiScale: 9.80665, dim: mkDim({ M: 1, L: 1, T: -2 }) },
  lbf: { symbol: 'lbf', name: 'pound-force', toSiScale: 4.4482216, dim: mkDim({ M: 1, L: 1, T: -2 }) },

  // Energy
  J: { symbol: 'J', name: 'joule', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  kJ: { symbol: 'kJ', name: 'kilojoule', toSiScale: 1e3, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  MJ: { symbol: 'MJ', name: 'megajoule', toSiScale: 1e6, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  mJ: { symbol: 'mJ', name: 'millijoule', toSiScale: 1e-3, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  erg: { symbol: 'erg', name: 'erg', toSiScale: 1e-7, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  cal: { symbol: 'cal', name: 'calorie', toSiScale: 4.184, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  kcal: { symbol: 'kcal', name: 'kilocalorie', toSiScale: 4184, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  eV: { symbol: 'eV', name: 'electronvolt', toSiScale: 1.602176634e-19, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  keV: { symbol: 'keV', name: 'kiloelectronvolt', toSiScale: 1.602176634e-16, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  MeV: { symbol: 'MeV', name: 'megaelectronvolt', toSiScale: 1.602176634e-13, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  GeV: { symbol: 'GeV', name: 'gigaelectronvolt', toSiScale: 1.602176634e-10, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  Wh: { symbol: 'Wh', name: 'watt-hour', toSiScale: 3600, dim: mkDim({ M: 1, L: 2, T: -2 }) },
  kWh: { symbol: 'kWh', name: 'kilowatt-hour', toSiScale: 3.6e6, dim: mkDim({ M: 1, L: 2, T: -2 }) },

  // Power
  W: { symbol: 'W', name: 'watt', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3 }) },
  kW: { symbol: 'kW', name: 'kilowatt', toSiScale: 1e3, dim: mkDim({ M: 1, L: 2, T: -3 }) },
  MW: { symbol: 'MW', name: 'megawatt', toSiScale: 1e6, dim: mkDim({ M: 1, L: 2, T: -3 }) },
  mW: { symbol: 'mW', name: 'milliwatt', toSiScale: 1e-3, dim: mkDim({ M: 1, L: 2, T: -3 }) },
  hp: { symbol: 'hp', name: 'horsepower', toSiScale: 745.7, dim: mkDim({ M: 1, L: 2, T: -3 }) },

  // Pressure
  Pa: { symbol: 'Pa', name: 'pascal', toSiScale: 1, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  kPa: { symbol: 'kPa', name: 'kilopascal', toSiScale: 1e3, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  MPa: { symbol: 'MPa', name: 'megapascal', toSiScale: 1e6, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  GPa: { symbol: 'GPa', name: 'gigapascal', toSiScale: 1e9, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  atm: { symbol: 'atm', name: 'atmosphere', toSiScale: 101325, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  bar: { symbol: 'bar', name: 'bar', toSiScale: 1e5, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  mbar: { symbol: 'mbar', name: 'millibar', toSiScale: 100, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  torr: { symbol: 'torr', name: 'torr', toSiScale: 101325 / 760, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  mmHg: { symbol: 'mmHg', name: 'millimetre of mercury', toSiScale: 101325 / 760, dim: mkDim({ M: 1, L: -1, T: -2 }) },
  psi: { symbol: 'psi', name: 'pound per square inch', toSiScale: 6894.75729, dim: mkDim({ M: 1, L: -1, T: -2 }) },

  // Volume
  L: { symbol: 'L', name: 'litre', toSiScale: 1e-3, dim: mkDim({ L: 3 }) },
  l: { symbol: 'L', name: 'litre', toSiScale: 1e-3, dim: mkDim({ L: 3 }) },
  litre: { symbol: 'L', name: 'litre', toSiScale: 1e-3, dim: mkDim({ L: 3 }) },
  litres: { symbol: 'L', name: 'litre', toSiScale: 1e-3, dim: mkDim({ L: 3 }) },
  mL: { symbol: 'mL', name: 'millilitre', toSiScale: 1e-6, dim: mkDim({ L: 3 }) },
  ml: { symbol: 'mL', name: 'millilitre', toSiScale: 1e-6, dim: mkDim({ L: 3 }) },
  cc: { symbol: 'cm³', name: 'cubic centimetre', toSiScale: 1e-6, dim: mkDim({ L: 3 }) },

  // Temperature
  K: { symbol: 'K', name: 'kelvin', toSiScale: 1, dim: mkDim({ K: 1 }) },
  '°C': { symbol: '°C', name: 'degree Celsius', toSiScale: 1, toSiOffset: 273.15, dim: mkDim({ K: 1 }) },
  degC: { symbol: '°C', name: 'degree Celsius', toSiScale: 1, toSiOffset: 273.15, dim: mkDim({ K: 1 }) },
  celsius: { symbol: '°C', name: 'degree Celsius', toSiScale: 1, toSiOffset: 273.15, dim: mkDim({ K: 1 }) },
  '°F': { symbol: '°F', name: 'degree Fahrenheit', toSiScale: 5 / 9, toSiOffset: 273.15 - (32 * 5) / 9, dim: mkDim({ K: 1 }) },
  degF: { symbol: '°F', name: 'degree Fahrenheit', toSiScale: 5 / 9, toSiOffset: 273.15 - (32 * 5) / 9, dim: mkDim({ K: 1 }) },

  // Current
  A: { symbol: 'A', name: 'ampere', toSiScale: 1, dim: mkDim({ I: 1 }) },
  amp: { symbol: 'A', name: 'ampere', toSiScale: 1, dim: mkDim({ I: 1 }) },
  amps: { symbol: 'A', name: 'ampere', toSiScale: 1, dim: mkDim({ I: 1 }) },
  mA: { symbol: 'mA', name: 'milliampere', toSiScale: 1e-3, dim: mkDim({ I: 1 }) },
  uA: { symbol: 'μA', name: 'microampere', toSiScale: 1e-6, dim: mkDim({ I: 1 }) },
  'μA': { symbol: 'μA', name: 'microampere', toSiScale: 1e-6, dim: mkDim({ I: 1 }) },
  nA: { symbol: 'nA', name: 'nanoampere', toSiScale: 1e-9, dim: mkDim({ I: 1 }) },
  kA: { symbol: 'kA', name: 'kiloampere', toSiScale: 1e3, dim: mkDim({ I: 1 }) },

  // Charge
  C: { symbol: 'C', name: 'coulomb', toSiScale: 1, dim: mkDim({ I: 1, T: 1 }) },
  mC: { symbol: 'mC', name: 'millicoulomb', toSiScale: 1e-3, dim: mkDim({ I: 1, T: 1 }) },
  uC: { symbol: 'μC', name: 'microcoulomb', toSiScale: 1e-6, dim: mkDim({ I: 1, T: 1 }) },
  'μC': { symbol: 'μC', name: 'microcoulomb', toSiScale: 1e-6, dim: mkDim({ I: 1, T: 1 }) },
  nC: { symbol: 'nC', name: 'nanocoulomb', toSiScale: 1e-9, dim: mkDim({ I: 1, T: 1 }) },
  pC: { symbol: 'pC', name: 'picocoulomb', toSiScale: 1e-12, dim: mkDim({ I: 1, T: 1 }) },

  // Voltage
  V: { symbol: 'V', name: 'volt', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }) },
  volt: { symbol: 'V', name: 'volt', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }) },
  volts: { symbol: 'V', name: 'volt', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }) },
  mV: { symbol: 'mV', name: 'millivolt', toSiScale: 1e-3, dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }) },
  kV: { symbol: 'kV', name: 'kilovolt', toSiScale: 1e3, dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }) },
  uV: { symbol: 'μV', name: 'microvolt', toSiScale: 1e-6, dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }) },

  // Resistance
  'Ω': { symbol: 'Ω', name: 'ohm', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  Ohm: { symbol: 'Ω', name: 'ohm', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  ohm: { symbol: 'Ω', name: 'ohm', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  ohms: { symbol: 'Ω', name: 'ohm', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  'kΩ': { symbol: 'kΩ', name: 'kilohm', toSiScale: 1e3, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  kOhm: { symbol: 'kΩ', name: 'kilohm', toSiScale: 1e3, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  kohm: { symbol: 'kΩ', name: 'kilohm', toSiScale: 1e3, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  'MΩ': { symbol: 'MΩ', name: 'megohm', toSiScale: 1e6, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  MOhm: { symbol: 'MΩ', name: 'megohm', toSiScale: 1e6, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },
  Mohm: { symbol: 'MΩ', name: 'megohm', toSiScale: 1e6, dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }) },

  // Capacitance & Inductance
  F: { symbol: 'F', name: 'farad', toSiScale: 1, dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }) },
  mF: { symbol: 'mF', name: 'millifarad', toSiScale: 1e-3, dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }) },
  uF: { symbol: 'μF', name: 'microfarad', toSiScale: 1e-6, dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }) },
  'μF': { symbol: 'μF', name: 'microfarad', toSiScale: 1e-6, dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }) },
  nF: { symbol: 'nF', name: 'nanofarad', toSiScale: 1e-9, dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }) },
  pF: { symbol: 'pF', name: 'picofarad', toSiScale: 1e-12, dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }) },
  H: { symbol: 'H', name: 'henry', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -2, I: -2 }) },
  mH: { symbol: 'mH', name: 'millihenry', toSiScale: 1e-3, dim: mkDim({ M: 1, L: 2, T: -2, I: -2 }) },
  uH: { symbol: 'μH', name: 'microhenry', toSiScale: 1e-6, dim: mkDim({ M: 1, L: 2, T: -2, I: -2 }) },

  // Magnetic
  T: { symbol: 'T', name: 'tesla', toSiScale: 1, dim: mkDim({ M: 1, T: -2, I: -1 }) },
  tesla: { symbol: 'T', name: 'tesla', toSiScale: 1, dim: mkDim({ M: 1, T: -2, I: -1 }) },
  mT: { symbol: 'mT', name: 'millitesla', toSiScale: 1e-3, dim: mkDim({ M: 1, T: -2, I: -1 }) },
  uT: { symbol: 'μT', name: 'microtesla', toSiScale: 1e-6, dim: mkDim({ M: 1, T: -2, I: -1 }) },
  gauss: { symbol: 'G', name: 'gauss', toSiScale: 1e-4, dim: mkDim({ M: 1, T: -2, I: -1 }) },
  Wb: { symbol: 'Wb', name: 'weber', toSiScale: 1, dim: mkDim({ M: 1, L: 2, T: -2, I: -1 }) },

  // Frequency
  Hz: { symbol: 'Hz', name: 'hertz', toSiScale: 1, dim: mkDim({ T: -1 }) },
  kHz: { symbol: 'kHz', name: 'kilohertz', toSiScale: 1e3, dim: mkDim({ T: -1 }) },
  MHz: { symbol: 'MHz', name: 'megahertz', toSiScale: 1e6, dim: mkDim({ T: -1 }) },
  GHz: { symbol: 'GHz', name: 'gigahertz', toSiScale: 1e9, dim: mkDim({ T: -1 }) },
  rpm: { symbol: 'rpm', name: 'revolutions per minute', toSiScale: (2 * Math.PI) / 60, dim: mkDim({ T: -1, isAngle: true }) },

  // Amount & Angle
  mol: { symbol: 'mol', name: 'mole', toSiScale: 1, dim: mkDim({ mol: 1 }) },
  moles: { symbol: 'mol', name: 'mole', toSiScale: 1, dim: mkDim({ mol: 1 }) },
  mmol: { symbol: 'mmol', name: 'millimole', toSiScale: 1e-3, dim: mkDim({ mol: 1 }) },
  kmol: { symbol: 'kmol', name: 'kilomole', toSiScale: 1e3, dim: mkDim({ mol: 1 }) },
  rad: { symbol: 'rad', name: 'radian', toSiScale: 1, dim: mkDim({ isAngle: true }) },
  deg: { symbol: 'deg', name: 'degree', toSiScale: Math.PI / 180, dim: mkDim({ isAngle: true }) },
  degree: { symbol: 'deg', name: 'degree', toSiScale: Math.PI / 180, dim: mkDim({ isAngle: true }) },
  degrees: { symbol: 'deg', name: 'degree', toSiScale: Math.PI / 180, dim: mkDim({ isAngle: true }) },
  '°': { symbol: '°', name: 'degree', toSiScale: Math.PI / 180, dim: mkDim({ isAngle: true }) },
  rev: { symbol: 'rev', name: 'revolution', toSiScale: 2 * Math.PI, dim: mkDim({ isAngle: true }) },
};

const LOWER_ATOM_MAP = new Map<string, UnitAtom>();
for (const [k, v] of Object.entries(ATOM_CATALOG)) {
  if (!LOWER_ATOM_MAP.has(k.toLowerCase())) {
    LOWER_ATOM_MAP.set(k.toLowerCase(), v);
  }
}

export const SYMBOL_DEFAULT_SI_UNIT: Record<string, string> = {
  t: 's', t_asc: 's', T_proj: 's', T_shm: 's', T_kepler: 's', T_pend: 's', tau: 's', tau_rc: 's', tau_lr: 's', t_half: 's',
  u: 'm/s', v: 'm/s', v1: 'm/s', v2: 'm/s', v_esc: 'm/s', v_orb: 'm/s', v_rms: 'm/s', v_avg_eq: 'm/s', v_cm: 'm/s', v_d: 'm/s', c_light: 'm/s',
  a: 'm/s^2', a_c: 'm/s^2', a_inc: 'm/s^2', a_atw: 'm/s^2', a_roll: 'm/s^2', g: 'm/s^2',
  s: 'm', x: 'm', y: 'm', h: 'm', h_elev: 'm', h_depth: 'm', H_proj: 'm', R_proj: 'm', r: 'm', R_curv: 'm', d: 'm', L: 'm', L_0: 'm', l_len: 'm', lam: 'm', f_lens: 'm', f_mir: 'm', u_obj: 'm', v_img: 'm', beta_fringe: 'm',
  A: 'm^2', A1: 'm^2', A2: 'm^2', A_cs: 'm^2', A_cap: 'm^2',
  V_vol: 'm^3',
  m: 'kg', m1: 'kg', m2: 'kg', M: 'kg',
  M_mol_kg: 'kg/mol',
  rho: 'kg/m^3',
  F: 'N', F_b: 'N', F_mag: 'N', F_visc: 'N', N_inc: 'N', f_inc: 'N', T_atw: 'N',
  W: 'J', W_all: 'J', W_iso: 'J', W_adia: 'J', K: 'J', K_max: 'J', K_rot: 'J', U: 'J', U_g: 'J', U_cap: 'J', U_ind: 'J', E: 'J', Q_heat: 'J', dU: 'J', dH: 'J', dG: 'J', dG0: 'J', dG_cell: 'J', phi0: 'J',
  P_mech: 'W', P_rad: 'W',
  P_hydro: 'Pa', P_gauge: 'Pa', P0: 'Pa', pi_osm: 'Pa', Y_mod: 'Pa', B_mod: 'Pa',
  T_temp: 'K', T_hot: 'K', T_cold: 'K', T1: 'K', T2: 'K',
  n: 'mol',
  q: 'C', q1: 'C', q2: 'C', Q: 'C',
  I: 'A', I1: 'A', I2: 'A', I_rms: 'A',
  E_cell: 'V', E0_cell: 'V', emf: 'V', emf_mot: 'V', V_rms: 'V',
  R: 'Ω', R_ser: 'Ω', R_par: 'Ω', R1: 'Ω', R2: 'Ω', Z: 'Ω', X_L: 'Ω', X_C: 'Ω',
  C_cap: 'F', C1: 'F', C2: 'F',
  L_ind: 'H',
  B: 'T', B_wire: 'T', B_sol: 'T', B_loop: 'T',
  Phi_B: 'Wb',
  E_field: 'V/m',
  nu: 'Hz', f_freq: 'Hz', f_src: 'Hz', f_obs: 'Hz',
  omega: 'rad/s', omega0: 'rad/s', omega_res: 'rad/s',
  alpha: 'rad/s^2',
  theta: 'rad', theta_rot: 'rad', theta_tr: 'rad', phi_ac: 'rad', dphi: 'rad',
  tau_torque: 'N*m',
  P_mom: 'kg*m/s',
  L_ang: 'kg*m^2/s',
  I_mom: 'kg*m^2', I_cm: 'kg*m^2',
};

export const COMPATIBLE_UNIT_GROUPS: Array<{ dim: DimVec; options: string[] }> = [
  { dim: mkDim({ T: 1 }), options: ['s', 'ms', 'min', 'h', 'day'] },
  { dim: mkDim({ L: 1 }), options: ['m', 'cm', 'mm', 'km', 'nm', 'Å', 'ft', 'mi'] },
  { dim: mkDim({ L: 1, T: -1 }), options: ['m/s', 'km h^-1', 'cm/s', 'ft/s', 'mi h^-1'] },
  { dim: mkDim({ L: 1, T: -2 }), options: ['m/s^2', 'cm/s^2', 'km/h^2', 'ft/s^2'] },
  { dim: mkDim({ M: 1 }), options: ['kg', 'g', 'mg', 'lb', 'amu'] },
  { dim: mkDim({ M: 1, L: 2, T: -2 }), options: ['J', 'kJ', 'MJ', 'cal', 'kcal', 'eV', 'erg', 'kWh'] },
  { dim: mkDim({ M: 1, L: 1, T: -2 }), options: ['N', 'kN', 'dyne', 'kgf', 'lbf'] },
  { dim: mkDim({ M: 1, L: 2, T: -3 }), options: ['W', 'kW', 'MW', 'hp', 'erg/s'] },
  { dim: mkDim({ M: 1, L: -1, T: -2 }), options: ['Pa', 'kPa', 'MPa', 'atm', 'bar', 'mmHg', 'dyne/cm^2'] },
  { dim: mkDim({ L: 3 }), options: ['m^3', 'L', 'mL', 'cm^3'] },
  { dim: mkDim({ L: 2 }), options: ['m^2', 'cm^2', 'mm^2', 'km^2', 'ft^2'] },
  { dim: mkDim({ M: 1, L: -3 }), options: ['kg/m^3', 'g/cm^3', 'g/L'] },
  { dim: mkDim({ K: 1 }), options: ['K', '°C', '°F'] },
  { dim: mkDim({ I: 1 }), options: ['A', 'mA', 'uA', 'kA'] },
  { dim: mkDim({ I: 1, T: 1 }), options: ['C', 'mC', 'uC', 'nC'] },
  { dim: mkDim({ M: 1, L: 2, T: -3, I: -1 }), options: ['V', 'mV', 'kV'] },
  { dim: mkDim({ M: 1, L: 2, T: -3, I: -2 }), options: ['Ω', 'kΩ', 'MΩ'] },
  { dim: mkDim({ M: -1, L: -2, T: 4, I: 2 }), options: ['F', 'mF', 'uF', 'nF', 'pF'] },
  { dim: mkDim({ M: 1, L: 2, T: -2, I: -2 }), options: ['H', 'mH', 'uH'] },
  { dim: mkDim({ T: -1 }), options: ['Hz', 'kHz', 'MHz', 's^-1'] },
  { dim: mkDim({ mol: 1 }), options: ['mol', 'mmol', 'kmol'] },
  { dim: mkDim({ M: 1, L: 1, T: -1 }), options: ['kg m s^-1', 'g cm s^-1', 'N s'] },
  { dim: mkDim({ M: 1, T: -2 }), options: ['N/m', 'dyne/cm', 'N/cm'] },
  { dim: mkDim({ isAngle: true }), options: ['rad', 'deg', 'rev'] },
];

export const UNIT_TABLE: Record<string, { scale: number; offset?: number; target: string }> = {
  'km/h': { scale: 1000 / 3600, target: 'm/s' },
  kmph: { scale: 1000 / 3600, target: 'm/s' },
  'km/hr': { scale: 1000 / 3600, target: 'm/s' },
  'm/s': { scale: 1, target: 'm/s' },
  'cm/s': { scale: 0.01, target: 'm/s' },
  'm/s^2': { scale: 1, target: 'm/s²' },
  'm/s2': { scale: 1, target: 'm/s²' },
  'cm/s^2': { scale: 0.01, target: 'm/s²' },
  'km/h^2': { scale: 1000 / 12960000, target: 'm/s²' },
  s: { scale: 1, target: 's' },
  sec: { scale: 1, target: 's' },
  secs: { scale: 1, target: 's' },
  second: { scale: 1, target: 's' },
  seconds: { scale: 1, target: 's' },
  min: { scale: 60, target: 's' },
  mins: { scale: 60, target: 's' },
  minute: { scale: 60, target: 's' },
  minutes: { scale: 60, target: 's' },
  h: { scale: 3600, target: 's' },
  hr: { scale: 3600, target: 's' },
  hrs: { scale: 3600, target: 's' },
  hour: { scale: 3600, target: 's' },
  hours: { scale: 3600, target: 's' },
  ms: { scale: 1e-3, target: 's' },
  m: { scale: 1, target: 'm' },
  km: { scale: 1000, target: 'm' },
  cm: { scale: 0.01, target: 'm' },
  mm: { scale: 0.001, target: 'm' },
  nm: { scale: 1e-9, target: 'm' },
  kg: { scale: 1, target: 'kg' },
  g: { scale: 0.001, target: 'kg' },
  gm: { scale: 0.001, target: 'kg' },
  grams: { scale: 0.001, target: 'kg' },
  n: { scale: 1, target: 'N' },
  kn: { scale: 1000, target: 'N' },
  pa: { scale: 1, target: 'Pa' },
  kpa: { scale: 1000, target: 'Pa' },
  atm: { scale: 101325, target: 'Pa' },
  bar: { scale: 1e5, target: 'Pa' },
  'm^3': { scale: 1, target: 'm³' },
  m3: { scale: 1, target: 'm³' },
  l: { scale: 1e-3, target: 'm³' },
  litre: { scale: 1e-3, target: 'm³' },
  litres: { scale: 1e-3, target: 'm³' },
  ml: { scale: 1e-6, target: 'm³' },
  k: { scale: 1, target: 'K' },
  c: { scale: 1, offset: 273.15, target: 'K' },
  '°c': { scale: 1, offset: 273.15, target: 'K' },
  celsius: { scale: 1, offset: 273.15, target: 'K' },
  v: { scale: 1, target: 'V' },
  volt: { scale: 1, target: 'V' },
  volts: { scale: 1, target: 'V' },
  a: { scale: 1, target: 'A' },
  amp: { scale: 1, target: 'A' },
  amps: { scale: 1, target: 'A' },
  ma: { scale: 1e-3, target: 'A' },
  ohm: { scale: 1, target: 'Ω' },
  ohms: { scale: 1, target: 'Ω' },
  kohm: { scale: 1000, target: 'Ω' },
  j: { scale: 1, target: 'J' },
  kj: { scale: 1000, target: 'J' },
  ev: { scale: 1.602176634e-19, target: 'J' },
  deg: { scale: Math.PI / 180, target: 'rad' },
  degree: { scale: Math.PI / 180, target: 'rad' },
  degrees: { scale: Math.PI / 180, target: 'rad' },
  '°': { scale: Math.PI / 180, target: 'rad' },
  rad: { scale: 1, target: 'rad' },
  mol: { scale: 1, target: 'mol' },
  moles: { scale: 1, target: 'mol' },
};

export const PHRASE_RULES: Array<{ regex: RegExp; symbol: string; meaning: string; context?: string }> = [
  { regex: /\b(?:initial\s+(?:velocity|speed)|launch\s+speed)\b/i, symbol: 'u', meaning: 'Initial Velocity', context: 'Kinematics' },
  { regex: /\b(?:final\s+(?:velocity|speed)|velocity|speed)\b/i, symbol: 'v', meaning: 'Velocity', context: 'Kinematics' },
  { regex: /\b(?:acceleration)\b/i, symbol: 'a', meaning: 'Acceleration', context: 'Kinematics' },
  { regex: /\b(?:time\s+constant)\b/i, symbol: 'tau', meaning: 'Time Constant', context: 'Universal Relaxation' },
  { regex: /\b(?:time)\b/i, symbol: 't', meaning: 'Time' },
  { regex: /\b(?:distance\s+travelled|distance\s+traveled|displacement|distance)\b/i, symbol: 's', meaning: 'Distance / Displacement', context: 'Kinematics' },
  { regex: /\b(?:kinetic\s+energy)\b/i, symbol: 'K', meaning: 'Kinetic Energy', context: 'Energy' },
  { regex: /\b(?:spring\s+(?:force\s+)?constant)\b/i, symbol: 'K', meaning: 'Spring Constant', context: 'Springs' },
  { regex: /\b(?:extension|compression)\b/i, symbol: 'x', meaning: 'Extension', context: 'Springs' },
  { regex: /\b(?:potential\s+energy)\b/i, symbol: 'U', meaning: 'Potential Energy', context: 'Springs' },
  { regex: /\b(?:mass)\b/i, symbol: 'm', meaning: 'Mass', context: 'Mechanics' },
  { regex: /\b(?:force)\b/i, symbol: 'F', meaning: 'Force', context: 'Mechanics' },
  { regex: /\b(?:pressure)\b/i, symbol: 'P', meaning: 'Gas Pressure', context: 'Thermal Physics' },
  { regex: /\b(?:volume)\b/i, symbol: 'V', meaning: 'Gas Volume', context: 'Thermal Physics' },
  { regex: /\b(?:temperature)\b/i, symbol: 'T', meaning: 'Temperature', context: 'Thermal Physics' },
  { regex: /\b(?:moles|number\s+of\s+moles)\b/i, symbol: 'n', meaning: 'Moles', context: 'Thermal Physics' },
  { regex: /\b(?:voltage|potential\s+difference)\b/i, symbol: 'V', meaning: 'Voltage', context: 'Circuits' },
  { regex: /\b(?:current)\b/i, symbol: 'I', meaning: 'Electric Current', context: 'Circuits' },
  { regex: /\b(?:resistance)\b/i, symbol: 'R', meaning: 'Resistance', context: 'Circuits' },
  { regex: /\b(?:electrical\s+power|power)\b/i, symbol: 'P', meaning: 'Electrical Power', context: 'Circuits' },
  { regex: /\b(?:charge)\b/i, symbol: 'Q', meaning: 'Electric Charge', context: 'Circuits' },
  { regex: /\b(?:wavelength)\b/i, symbol: 'lam', meaning: 'Wavelength', context: 'Modern Physics' },
  { regex: /\b(?:photon\s+energy|energy)\b/i, symbol: 'E', meaning: 'Photon Energy', context: 'Modern Physics' },
  { regex: /\b(?:angle|launch\s+angle)\b/i, symbol: 'theta', meaning: 'Angle', context: 'Projectile Motion' },
  { regex: /\b(?:horizontal\s+range|range)\b/i, symbol: 'R_proj', meaning: 'Horizontal Range', context: 'Projectile Motion' },
  { regex: /\b(?:maximum\s+height|max\s+height)\b/i, symbol: 'H_proj', meaning: 'Maximum Height', context: 'Projectile Motion' },
  { regex: /\b(?:time\s+of\s+flight)\b/i, symbol: 'T_proj', meaning: 'Time of Flight', context: 'Projectile Motion' },
  { regex: /\b(?:cell\s+emf|emf)\b/i, symbol: 'E_cell', meaning: 'Cell EMF', context: 'Electrochemistry' },
];

function formatSupExp(n: number): string {
  const sup: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  return String(n).split('').map((c) => sup[c] ?? c).join('');
}

export function inferCommonDimName(dim: DimVec): string {
  if (dim.isAngle && dim.M === 0 && dim.L === 0 && dim.T === 0) return 'angle';
  if (dim.M === 0 && dim.L === 1 && dim.T === 0) return 'length';
  if (dim.M === 1 && dim.L === 0 && dim.T === 0) return 'mass';
  if (dim.M === 0 && dim.L === 0 && dim.T === 1) return 'time';
  if (dim.M === 0 && dim.L === 1 && dim.T === -1) return 'speed / velocity';
  if (dim.M === 0 && dim.L === 1 && dim.T === -2) return 'acceleration';
  if (dim.M === 1 && dim.L === 1 && dim.T === -2) return 'force';
  if (dim.M === 1 && dim.L === 2 && dim.T === -2) return 'energy / work';
  if (dim.M === 1 && dim.L === 2 && dim.T === -3) return 'power';
  if (dim.M === 1 && dim.L === -1 && dim.T === -2) return 'pressure / stress';
  if (dim.M === 0 && dim.L === 2 && dim.T === 0) return 'area';
  if (dim.M === 0 && dim.L === 3 && dim.T === 0) return 'volume';
  if (dim.M === 1 && dim.L === -3 && dim.T === 0) return 'density';
  if (dim.M === 1 && dim.L === 2 && dim.T === -3 && dim.I === -1) return 'electric potential';
  if (dim.M === 1 && dim.L === 2 && dim.T === -3 && dim.I === -2) return 'resistance';
  return 'derived quantity';
}

export function parseUnitExpression(
  raw: string,
  options?: { allowCaseInsensitive?: boolean; temperatureHint?: boolean }
): ParsedUnit | null {
  let s = raw.trim();
  if (!s) return null;

  if (options?.temperatureHint) {
    if (s === 'C' || s === 'c') s = '°C';
    if (s === 'F' || s === 'f') s = '°F';
  }

  s = s
    .replace(/⁰/g, '^0').replace(/¹/g, '^1').replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4')
    .replace(/⁵/g, '^5').replace(/⁶/g, '^6').replace(/⁷/g, '^7').replace(/⁸/g, '^8').replace(/⁹/g, '^9')
    .replace(/⁻/g, '^-')
    .replace(/\^\s*-\s*/g, '^-')
    .replace(/[·×]/g, '*');

  // Split denominator like J/(mol*K) -> J * mol^-1 * K^-1
  s = s.replace(/\/\s*\(([^)]+)\)/g, (_m, inner: string) => {
    const parts = inner.split(/[* ]+/).filter(Boolean);
    return ' ' + parts.map((p) => `${p}^-1`).join(' ');
  });

  // Compact power like m/s2 -> m/s^2, m3 -> m^3
  s = s.replace(/([a-zA-ZÅΩ°]+)(-?\d+)\b/g, '$1^$2');

  const slashSplit = s.split('/');
  if (slashSplit.length > 2) return null;

  const parseSegment = (seg: string, sign: number): Array<{ atom: UnitAtom; exp: number }> | null => {
    const trimmed = seg.trim();
    if (!trimmed) return [];
    if (trimmed === '1') return [];
    const pieces = trimmed.split(/[\s*]+/).filter(Boolean);
    const out: Array<{ atom: UnitAtom; exp: number }> = [];
    for (const piece of pieces) {
      const m = piece.match(/^([a-zA-ZÅΩμ°]+)(?:\^(-?\d+))?$/);
      if (!m) return null;
      const baseKey = m[1];
      const exp = (m[2] ? parseInt(m[2], 10) : 1) * sign;
      if (!Number.isFinite(exp)) return null;
      let atom = ATOM_CATALOG[baseKey];
      if (!atom && options?.allowCaseInsensitive) {
        atom = LOWER_ATOM_MAP.get(baseKey.toLowerCase()) as UnitAtom;
      }
      if (!atom) return null;
      out.push({ atom, exp });
    }
    return out;
  };

  const numFactors = parseSegment(slashSplit[0], 1);
  if (!numFactors) return null;
  const denFactors = slashSplit[1] ? parseSegment(slashSplit[1], -1) : [];
  if (!denFactors) return null;

  const all = [...numFactors, ...denFactors];
  if (all.length === 0) return null;

  if (all.length === 1 && all[0].exp === 1 && typeof all[0].atom.toSiOffset === 'number') {
    const a = all[0].atom;
    return {
      raw,
      normalized: a.symbol,
      commonName: a.name,
      toSiScale: a.toSiScale,
      toSiOffset: a.toSiOffset ?? 0,
      isAffineTemp: true,
      isDimensionless: false,
      dim: { ...a.dim },
    };
  }

  let scale = 1;
  let dim = zeroDim();
  const normParts: string[] = [];
  for (const { atom, exp } of all) {
    if (typeof atom.toSiOffset === 'number') return null;
    scale *= Math.pow(atom.toSiScale, exp);
    dim = addDim(dim, atom.dim, exp);
    normParts.push(exp === 1 ? atom.symbol : `${atom.symbol}${formatSupExp(exp)}`);
  }

  const isDimensionless =
    dim.M === 0 && dim.L === 0 && dim.T === 0 && dim.I === 0 && dim.K === 0 && dim.mol === 0 && !dim.isAngle;

  const commonName =
    all.length === 1 && all[0].exp === 1
      ? all[0].atom.name
      : all.length === 2 && all[0].exp === 1 && all[1].exp === -1
        ? `${all[0].atom.name} per ${all[1].atom.name}`
        : inferCommonDimName(dim);

  return {
    raw,
    normalized: normParts.join('·'),
    commonName,
    toSiScale: scale,
    toSiOffset: 0,
    isAffineTemp: false,
    isDimensionless,
    dim,
  };
}

export function splitInputValueAndUnit(
  rawRhs: string,
  lhsHint?: string
): { exprPart: string; unit: ParsedUnit | null } {
  const s = rawRhs.trim();
  if (!s) return { exprPart: '', unit: null };
  const tempHint = Boolean(lhsHint && /^T\d*$/i.test(lhsHint.trim()));

  // Check attached number + unit like "24km", "90°", "27°C" without breaking 1.5e-3 or 2+3i
  const attached = s.match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))([a-zA-ZÅΩμ°][a-zA-ZÅΩμ°0-9^/*⁻⁰¹²³⁴⁵⁶⁷⁸⁹-]*)$/);
  if (attached && attached[2] !== 'i' && attached[2] !== 'j' && !/^[eE][+-]?\d/.test(attached[2])) {
    const u = parseUnitExpression(attached[2], { allowCaseInsensitive: true, temperatureHint: tempHint });
    if (u) return { exprPart: attached[1], unit: u };
  }

  // Scan depth-0 spaces right to left
  let depth = 0;
  const splits: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && /\s/.test(ch)) {
      splits.push(i);
    }
  }

  for (const idx of splits) {
    const left = s.slice(0, idx).trim();
    const right = s.slice(idx).trim();
    if (!left || !right) continue;
    if (!/[0-9a-zA-Z_)]$/.test(left)) continue;
    if (/^[+\-*/^=]/.test(right)) continue;
    if (/^(?:sin|cos|tan|asin|acos|atan|sqrt|ln|log|exp)\(/i.test(right)) continue;
    const u = parseUnitExpression(right, { allowCaseInsensitive: true, temperatureHint: tempHint });
    if (u) return { exprPart: left, unit: u };
  }

  return { exprPart: s, unit: null };
}

export function parseOutputParamList(rawOutputStr: string): OutputParamSpec[] {
  let clean = rawOutputStr.trim();
  if (clean.startsWith('[') && clean.endsWith(']')) {
    clean = clean.slice(1, -1).trim();
  }
  if (!clean) return [];

  return clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((entry) => {
      const mIn = entry.match(/^([a-zA-Zα-ωΑ-Ω_][a-zA-Z0-9α-ωΑ-Ω_.]*)\s+in\s+(.+)$/i);
      if (mIn) {
        return { symbol: normalizeMathUnicode(mIn[1].trim()), targetUnit: mIn[2].trim() };
      }
      const mBrk = entry.match(/^([a-zA-Zα-ωΑ-Ω_][a-zA-Z0-9α-ωΑ-Ω_.]*)\s*\[([^\]]+)\]$/);
      if (mBrk) {
        return { symbol: normalizeMathUnicode(mBrk[1].trim()), targetUnit: mBrk[2].trim() };
      }
      return { symbol: normalizeMathUnicode(entry) };
    });
}

export function convertValueWithUnit(
  value: number,
  rawUnit: string
): { siValue: number; targetUnit: string; explanation: string } {
  const parsed = parseUnitExpression(rawUnit, { allowCaseInsensitive: true });
  if (parsed) {
    const siValue = value * parsed.toSiScale + parsed.toSiOffset;
    return {
      siValue,
      targetUnit: parsed.normalized,
      explanation: `${value} ${rawUnit} → ${Number(siValue.toPrecision(6))} (SI)`,
    };
  }
  const tbl = UNIT_TABLE[rawUnit.trim().toLowerCase()];
  if (tbl) {
    const siValue = value * tbl.scale + (tbl.offset ?? 0);
    return {
      siValue,
      targetUnit: tbl.target,
      explanation: `${value} ${rawUnit} → ${Number(siValue.toPrecision(6))} ${tbl.target}`,
    };
  }
  return { siValue: value, targetUnit: rawUnit, explanation: `${value} ${rawUnit}` };
}

export function convertFromSI(siValue: number, targetUnit: string, symbolHint?: string): { value: number; parsed: ParsedUnit } | null {
  const tempHint = Boolean(symbolHint && /^T\d*$/i.test(symbolHint));
  const parsed = parseUnitExpression(targetUnit, { allowCaseInsensitive: true, temperatureHint: tempHint });
  if (!parsed) return null;
  const val = (siValue - parsed.toSiOffset) / parsed.toSiScale;
  return { value: val, parsed };
}

export function inferDefaultSiUnit(symbol: string, meaning?: string): string | undefined {
  const clean = symbol.includes('.') ? symbol.slice(symbol.lastIndexOf('.') + 1) : symbol;
  if (SYMBOL_DEFAULT_SI_UNIT[clean]) return SYMBOL_DEFAULT_SI_UNIT[clean];
  const m = (meaning || '').toLowerCase();
  if (m.includes('velocity') || m.includes('speed')) return 'm/s';
  if (m.includes('accel')) return 'm/s^2';
  if (m.includes('force') || m.includes('tension') || m.includes('friction') || m.includes('normal')) return 'N';
  if (m.includes('energy') || m.includes('work') || m.includes('heat') || m.includes('enthalpy') || m.includes('gibbs')) return 'J';
  if (m.includes('power')) return 'W';
  if (m.includes('pressure')) return 'Pa';
  if (m.includes('temp')) return 'K';
  if (m.includes('time') || m.includes('period')) return 's';
  if (m.includes('length') || m.includes('distance') || m.includes('height') || m.includes('radius') || m.includes('wavelength')) return 'm';
  if (m.includes('mass')) return 'kg';
  if (m.includes('angle') && !m.includes('solid')) return 'rad';
  if (m.includes('voltage') || m.includes('emf') || m.includes('potential')) return 'V';
  if (m.includes('resistance') || m.includes('reactance') || m.includes('impedance')) return 'Ω';
  if (m.includes('current')) return 'A';
  if (m.includes('charge')) return 'C';
  return undefined;
}

export function getCompatibleUnitOptions(siUnitSymbol: string): string[] {
  const parsed = parseUnitExpression(siUnitSymbol, { allowCaseInsensitive: true, temperatureHint: siUnitSymbol === 'K' });
  if (!parsed) return [siUnitSymbol];
  for (const grp of COMPATIBLE_UNIT_GROUPS) {
    if (sameDim(parsed.dim, grp.dim)) {
      return grp.options;
    }
  }
  return [siUnitSymbol];
}

export function formatFundamentalUnitSystem(
  siValue: number,
  siUnitSymbol: string,
  system: 'SI' | 'CGS' | 'FPS'
): { value: number; expr: string } | null {
  const parsed = parseUnitExpression(siUnitSymbol, { allowCaseInsensitive: true, temperatureHint: siUnitSymbol === 'K' });
  if (!parsed) return null;
  const d = parsed.dim;
  let value = siValue;
  let massUnit = 'kg';
  let lenUnit = 'm';
  if (system === 'CGS') {
    value = siValue * Math.pow(100, d.L) * Math.pow(1000, d.M);
    massUnit = 'g';
    lenUnit = 'cm';
  } else if (system === 'FPS') {
    value = siValue * Math.pow(1 / 0.3048, d.L) * Math.pow(1 / 0.45359237, d.M);
    massUnit = 'lb';
    lenUnit = 'ft';
  }
  const parts: string[] = [];
  const push = (u: string, p: number) => {
    if (p === 0) return;
    parts.push(p === 1 ? u : `${u}${formatSupExp(p)}`);
  };
  push(massUnit, d.M);
  push(lenUnit, d.L);
  push('s', d.T);
  push('A', d.I);
  push('K', d.K);
  push('mol', d.mol);
  return {
    value,
    expr: parts.join('·') || (d.isAngle ? 'rad' : 'dimensionless'),
  };
}

export function parseWordProblem(text: string): {
  inputParams: string;
  outputParams: string;
  conversions: UnitConversionRecord[];
} {
  const norm = text.trim();
  if (!norm) return { inputParams: '', outputParams: '', conversions: [] };

  const inputAssigns: string[] = [];
  const outputs: string[] = [];
  const conversions: UnitConversionRecord[] = [];
  const seenSyms = new Set<string>();

  for (const rule of PHRASE_RULES) {
    const valRe = new RegExp(
      rule.regex.source + '\\s*(?:is|of|=|:)?\\s*([+-]?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?)\\s*([a-zA-Z°/\\^0-9]+)?',
      'i'
    );
    const m = norm.match(valRe);
    if (m && !seenSyms.has(rule.symbol)) {
      const num = parseFloat(m[1]);
      const rawU = m[2] || '';
      if (rawU && parseUnitExpression(rawU, { allowCaseInsensitive: true })) {
        const conv = convertValueWithUnit(num, rawU);
        inputAssigns.push(`${rule.symbol}=${Number(conv.siValue.toPrecision(6))}`);
        conversions.push({ symbol: rule.symbol, explanation: conv.explanation });
      } else {
        inputAssigns.push(`${rule.symbol}=${num}`);
      }
      seenSyms.add(rule.symbol);
    }
  }

  const findMatch = norm.match(/(?:find|calculate|determine|compute)\s+(.+)$/i);
  const tail = findMatch ? findMatch[1] : '';
  if (tail) {
    for (const rule of PHRASE_RULES) {
      if (rule.regex.test(tail) && !outputs.includes(rule.symbol)) {
        outputs.push(rule.symbol);
      }
    }
  }

  return {
    inputParams: inputAssigns.join(', '),
    outputParams: outputs.join(', '),
    conversions,
  };
}

export function generateCalculatorQuestion(): string {
  const templates = [
    () => {
      const u = 18 + Math.floor(Math.random() * 5) * 18;
      const a = 2 + Math.floor(Math.random() * 5);
      const min = 1 + Math.floor(Math.random() * 3);
      return `Given initial velocity ${u} km/h, acceleration ${a} m/s^2, time ${min} mins, find the distance travelled and final velocity.`;
    },
    () => {
      const m = 250 + Math.floor(Math.random() * 6) * 250;
      const v = 36 + Math.floor(Math.random() * 4) * 18;
      return `A body of mass ${m} g moves at ${v} km/h. Calculate its kinetic energy and linear momentum.`;
    },
    () => {
      const p = 1 + Math.floor(Math.random() * 3);
      const vol = 5 + Math.floor(Math.random() * 15);
      return `A gas of 2 moles is at pressure ${p} atm and volume ${vol} L. Determine its temperature.`;
    },
    () => {
      const i = 20 + Math.floor(Math.random() * 8) * 10;
      const r = 1 + Math.floor(Math.random() * 5);
      return `Current ${i} mA flows through resistance ${r} kohm. Find voltage and power.`;
    },
    () => {
      const u = 15 + Math.floor(Math.random() * 4) * 5;
      const ang = [30, 37, 45, 53, 60][Math.floor(Math.random() * 5)];
      return `A projectile is thrown at ${u} m/s at an angle of ${ang} degrees. Calculate the horizontal range, maximum height, and time of flight.`;
    },
  ];
  return templates[Math.floor(Math.random() * templates.length)]();
}
