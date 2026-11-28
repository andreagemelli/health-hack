// Pure touch-control math, shared by the town joystick (main.jsx) and the local Hero (Hero.jsx).

// Pointer offset from the pad centre (1 = the rim, more = outside it) → knob position on the unit disc and the
// Hero's move intent. Inside the dead zone the Hero stands still.
export function stickVector(dx, dy) {
  const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  return { x: dx, y: dy, move: m < 0.14 ? { fwd: 0, right: 0 } : { fwd: -dy, right: dx } };
}

// Keys (±1 per axis) plus the stick → move direction, never longer than 1: diagonals and keys + stick are
// normalised, while a half-pushed stick stays at half speed. Pushing the stick past 80% sprints.
export function moveIntent(fwd, right, stick) {
  let touchSprint = false;
  if (stick && (Math.abs(stick.fwd) > 0.05 || Math.abs(stick.right) > 0.05)) {
    fwd += stick.fwd;
    right += stick.right;
    touchSprint = Math.hypot(stick.fwd, stick.right) > 0.8;
  }
  const mag = Math.max(1, Math.hypot(fwd, right));
  return { fwd: fwd / mag, right: right / mag, touchSprint };
}
