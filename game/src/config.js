// Frostline Curling Club — sheet geometry, named weights and match shape.
// The sheet runs left (hack) to right (house) so a whole end fits one
// 1280x720 frame and still reads when the cover is shrunk to 768x480.
// Lateral scale is honest (house radius = 6 ft); length is compressed,
// the way every top-down curling broadcast graphic compresses it.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  left: 64, right: 1216, top: 116, bottom: 614,
  centreY: 365,
  hackX: 148,          // footholds the delivery starts from
  releaseX: 216,       // where the stone leaves the hand
  hogX: 548,           // far hog line: a stone stopping short is removed
  teeX: 1012,          // centre of the house (the button)
  backX: 1184,         // back line, 6 ft behind the tee
  houseR: 168,         // 12-foot ring radius in px (28 px per foot)
  stoneR: 17,
};
SHEET.ring8 = SHEET.houseR * (4 / 6);   // 8-foot ring
SHEET.ring4 = SHEET.houseR * (2 / 6);   // 4-foot ring
SHEET.buttonR = SHEET.houseR * (0.5 / 6);

export const TEAMS = {
  ruby:  { id: 'ruby',  name: 'You',       skip: 'You',       main: '#c62f3b', dark: '#7e1620', light: '#ff7a6b' },
  amber: { id: 'amber', name: 'Skip Mara', skip: 'Skip Mara', main: '#e8a812', dark: '#8a5f04', light: '#ffd94d' },
};
export const otherTeam = (t) => (t === 'ruby' ? 'amber' : 'ruby');

export const MATCH = {
  ends: 8,
  stonesPerEnd: 8,        // per team, alternating, hammer throws last
  freeGuardStones: 5,     // first five stones: guards in the FGZ are protected
};

// Named delivery weights (initial speed, px/s). The charge meter is
// labelled with these so the weight a player sets is the shot they play:
// a draw-weight stone, unswept, dies right on the button.
export const WEIGHTS = [
  { name: 'Guard',    speed: 252, blurb: 'dies in front of the house' },
  { name: 'Draw',     speed: 298, blurb: 'dies on the button' },
  { name: 'Hack',     speed: 318, blurb: 'through the house to the back' },
  { name: 'Take-out', speed: 438, blurb: 'removes a stone and stays' },
  { name: 'Peel',     speed: 512, blurb: 'removes everything, rolls out' },
];
export const MIN_SPEED = 196;
export const MAX_SPEED = 540;

export const ICE = {
  friction: 55,        // px/s^2, pebbled ice slowing a sliding stone
  curlK: 1050,         // lateral accel = spin * curlK / (speed + 90):
                       // curl grows as the stone slows, late and visible
  restitution: 0.94,   // granite on granite is nearly elastic
  sweepFriction: 0.84, // sweeping melts a film: the stone runs ~2 m farther
  sweepCurl: 0.42,     // and the line holds instead of curling away
  stopSpeed: 4,
};

export const SHOT_CALLS = [
  { key: '1', name: 'Guard',    weight: 252, hint: 'protect the house' },
  { key: '2', name: 'Draw',     weight: 298, hint: 'bury it on the button' },
  { key: '3', name: 'Take-out', weight: 438, hint: 'remove their best stone' },
];
