// bbops live — the walk of a ray to a lamp, for a soft shadow without ripples (rays.js, volume.js).
//
// A ray to a lamp only knows the distance at its own stops, and the nearest it comes to a thing lies between two of them.
// Read at the stops alone, a soft shadow shows ripples: one ring for every stop, as the stops shift from pixel to pixel.
// So where the walk has passed a least (a stop lower than the one before and the one after), it goes back and looks there:
// twice, each time at the lowest place of the curve through the three stops around it. What it finds is a distance that was
// read, not a guess, so a wall along the ray is not darker for it. These looks come out of the same number of stops.
// LAMP_WALK.vars: what the walk keeps. LAMP_WALK.stop(stride, counts): after "gap" is read at "t"; stride: how far the
// walk goes on from a stop of its own; counts: whether this stop hides the lamp (false where glass is the nearest).
// leans: "real" is how far a thing really is, where "gap" is only how far the walk may go (a Volume Displace).
// Uses "wide" and gives "open": how much of the lamp is seen, -1 to 1. "walking" says a stop is one of the walk itself.
export const LAMP_WALK = {
  vars: `  var t: f32 = 1.0;
  var open: f32 = 1.0;
  var t0: f32 = 0.0;
  var r0: f32 = 8.0;
  var t1: f32 = 0.0;
  var r1: f32 = 8.0;
  var ta: f32 = 0.0;
  var ra: f32 = 8.0;
  var tb: f32 = 0.0;
  var rb: f32 = 8.0;
  var tc: f32 = 0.0;
  var rc: f32 = 8.0;
  var on: f32 = 1.0;
  var stops: i32 = 0;
  var looks: i32 = 0;
`,
  stop: (stride, counts = '', leans = false) => `    var r: f32 = ${leans ? 'real' : 'gap'} / (wide * t + 0.5);
${counts ? `    if (${counts}) { open = min(open, r); } else { r = 8.0; }` : '    open = min(open, r);'}
    if (walking) {
      if (stops >= 2 && r1 < r0 && r1 < r && r1 < 1.0 && r1 - open < 0.5) {
        ta = t0; ra = r0; tb = t1; rb = r1; tc = t; rc = r;
        looks = 2;
      }
      t0 = t1; r0 = r1; t1 = t; r1 = r;
      stops = stops + 1;
      on = t + ${stride};
    } else {
      if (t < tb) {
        if (r < rb) { tc = tb; rc = rb; tb = t; rb = r; } else { ta = t; ra = r; }
      } else {
        if (r < rb) { ta = tb; ra = rb; tb = t; rb = r; } else { tc = t; rc = r; }
      }
      looks = looks - 1;
    }
    t = on;
    if (looks > 0) {
      let down: f32 = (rb - ra) / max(tb - ta, 0.0001);
      let up: f32 = (rc - rb) / max(tc - tb, 0.0001);
      let least: f32 = clamp(0.5 * (ta + tb) - down * 0.5 * (tc - ta) / max(up - down, 0.000001), mix(ta, tb, 0.2), mix(tc, tb, 0.2));
      if (abs(least - tb) > 0.02 * (tc - ta)) { t = least; } else { looks = 0; }
    }
`,
};

