// Formulas whose two sides can't agree in units, and why (v11). Each was looked at by hand: these are
// written in stated non-SI units or with numbers that carry units, as the textbooks write them. Nothing
// goes here to make a test pass: a formula whose units disagree because it is wrong is fixed instead.
export const DIMS_EXCEPTIONS: Record<string, string> = {
  'p-xi-2-7': 'The distance in the nth second carries a hidden factor of 1 s (one second); the textbooks write it without.',
  'p-xi-2-53': 'The difference in distance between successive seconds is a × (1 s)²; the 1 s is left unwritten.',
  'p-xi-8-2': 'Readings on three temperature scales; 32 and 273.15 are readings in °F and K, not pure numbers.',
  'p-xi-8-7': 'Fahrenheit and Celsius readings; the 32 is a reading in °F.',
  'p-xi-8-12': 'Fahrenheit and Celsius readings; the 32 is a reading in °F.',
  'p-xi-8-15': 'Differences on three scales, each in its own degree; 5/9 converts Fahrenheit degrees to Celsius ones.',
  'p-xi-8-19': 'A reading that is the same number on two scales, −40 °C = −40 °F.',
  'p-xi-8-20': 'The 100 is 100 °C, the upper fixed point, so t/100 is a pure number.',
  'p-xi-8-98': 'The logarithm of a temperature difference: read with T in a fixed unit, the unit cancels between the two logarithms.',
  'p-xi-10-139': 'The 273 is 273 K, so T/273 is a pure number.',
  'p-xi-10-205': 'The 273s are kelvin and 0.61 is in m s⁻¹ °C⁻¹: an empirical formula with t in °C.',
  'p-xii-2-8': 'The 100 is the bridge wire’s 100 cm, so l/(100 − l) is a ratio of two lengths.',
  'p-xii-7-34': 'A practical form: λ in ångström and V in volts, with the constants folded into 12.27 and 150.',
  'p-xi-2-66': 'tan θ is the slope measured in the graph’s own scales, so it stands for a velocity here.',
  'p-xi-2-67': 'tan θ is the slope measured in the graph’s own scales, so it stands for an acceleration here.',
  'p-xii-8-8': 'BE is one symbol, the binding energy, written with two letters; read as B × E its units can’t agree.',
  'p-xi-1-173': 'AB, BC and CA name the distances between the spherometer’s leg tips, not products of A, B and C.',
};
