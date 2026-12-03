// Formulas whose two sides can't agree in units, and why (v11). Each was looked at by hand: these are
// written in stated non-SI units or with numbers that carry units, as the textbooks write them. Nothing
// goes here to make a test pass: a formula whose units disagree because it is wrong is fixed instead.
export const DIMS_EXCEPTIONS: Record<string, string> = {
  'p-xi-2-7': 'The distance in the nth second carries a hidden factor of 1 s (one second); the textbooks write it without.',
  'p-xi-2-53': 'The difference in distance between successive seconds is a × (1 s)²; the 1 s is left unwritten.',
  'p-xi-2-66': 'tan θ is the slope measured in the graph’s own scales, so it stands for a velocity here.',
  'p-xi-2-67': 'tan θ is the slope measured in the graph’s own scales, so it stands for an acceleration here.',
  'p-xi-1-173': 'AB, BC and CA name the distances between the spherometer’s leg tips, not products of A, B and C.',
};
