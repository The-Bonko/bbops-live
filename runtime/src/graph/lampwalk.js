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


// A ray that went into a thing. How deep it is there says how thick the thing is, not how far the lamp is behind its rim:
// a flat cap is never deep, so under it the lamp was never gone, and every fold inside the cap showed in its shadow as a
// ring. So at every least below 0 that the walk finds (where the ray was deepest in a thing, or in a part of it), and
// where it ends on its way down, it looks around itself, across the ray, six ways: first twice as far as it is deep,
// then twice as far again each time, until as far as the lamp is wide there. The first round with a way outside ends
// that (the way that was nearest to outside the round before, if it is outside now, so the answer runs on from one round
// to the next); three looks halfway along that way then find the rim. How far the rim is, against how wide the lamp is,
// says how much of the lamp is gone. No way outside at all: the lamp is gone. In a ball or a drop of goop the first round
// is outside and the rim is as far as the ray is deep: the number the walk gave (other things near by have no say, the
// looks stay close).
// Every least gets its own looks, and the lowest answer counts: so the shadow does not jump where one thing takes over
// from another as the deepest along the ray.
// The looks are more rounds of the loop of the walk, 96 at most (nine for a least in a round thing; the distance of the
// world stands once in a function, or a kernel under WebGL2 takes twice as long to build). In the loop: AROUND.begin
// (may leave it) and "place" where the distance is read, then AROUND.look(value) right after it is read (value: how far
// the nearest thing is there that hides the lamp), and AROUND.keep around the stop of the walk. After the loop
// AROUND.end sets "open".
export const AROUND = {
  vars: `  var ring: i32 = -1;
  var most: f32 = -100000.0;
  var reach: f32 = 0.0;
  var way: vec2f = vec2f(1.0, 0.0);
  var lean: vec2f = vec2f(0.0);
  var hint: vec3f = vec3f(0.0); // the way nearest to outside the round before, and the distance there
  var hinted: f32 = -1.0; // the distance along that way in this round
  var inner: vec2f = vec2f(0.0); // the last place inside along the way: how far, and what the distance is there
  var outer: vec2f = vec2f(0.0); // and the first place outside
  var seen: f32 = 0.0; // how much of the lamp is seen at the least that is looked around (below 0),
  var seenAt: f32 = 1.0; // and how far along the ray that is
  var under: f32 = 1.0; // the lowest answer of the looks
  var walked: i32 = 0;
  var rung: f32 = 0.0; // the least that was looked around last
  var ending: bool = false;
  let across: vec3f = normalize(cross(d, select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(d.z) > 0.8)));
  let along: vec3f = cross(d, across);
`,
  rounds: 'many + 96',
  begin: `    if (ring < 0 && (t >= far || open <= -1.0 || walked >= many)) {
      if (seen >= 0.0 || open <= -1.0) { break; }
      ring = 0;
      ending = true;
    }
    let rim: f32 = wide * seenAt + 0.5;
    let deep: f32 = clamp(-seen, 0.0, 1.0) * rim;
    if (ring == 0) { reach = clamp(2.0 * deep, 0.03 * rim, rim); }
    var turn: vec2f = vec2f(cos(f32(ring) * 1.0471976), sin(f32(ring) * 1.0471976));
    var aside: f32 = reach;
    if (ring >= 1000) { turn = way; aside = 0.5 * (inner.x + outer.x); }
    var place: vec3f = o + d * t;
    if (ring >= 0) { place = o + d * seenAt + (across * turn.x + along * turn.y) * aside; }
`,
  look: (value) => `    if (ring >= 0) {
      let found: f32 = ${value};
      var answer: f32 = 8.0;
      if (ring >= 1000) {
        if (found > 0.0) { outer = vec2f(aside, found); } else { inner = vec2f(aside, found); }
        ring = ring + 1;
        if (ring > 1002) {
          // (between the two places the distance is that to the rim, on both sides)
          answer = min(seen, -mix(inner.x, outer.x, clamp(-inner.y / max(outer.y - inner.y, 0.000001), 0.0, 1.0)) / rim);
        }
      } else {
        if (found > most) { most = found; way = turn; }
        lean = lean + turn * found;
        if (dot(turn, hint.xy) > 0.99) { hinted = found; }
        ring = ring + 1;
        if (ring % 6 == 0) {
          if (most > 0.0) {
            inner = vec2f(select(0.5 * reach, 0.0, ring == 6), select(-0.001 * rim, -deep, ring == 6));
            outer = vec2f(reach, most);
            // (the first round: what the six ways found, added up, points straight out of a thing that is thick there)
            if (ring == 6 && dot(lean, lean) > 0.000001) { way = normalize(lean); }
            if (hinted > 0.0) { way = hint.xy; inner.y = min(hint.z, -0.001 * rim); outer.y = hinted; }
            ring = 1000;
          } else if (reach >= rim) {
            answer = -1.0;
          } else {
            hint = vec3f(way, most);
            hinted = -1.0;
            most = -100000.0;
            lean = vec2f(0.0);
            reach = min(2.0 * reach, rim);
          }
        }
      }
      if (answer < 4.0) {
        under = min(under, answer);
        ring = -1;
        seen = 0.0;
        most = -100000.0;
        hint = vec3f(0.0);
        hinted = -1.0;
        lean = vec2f(0.0);
        if (ending || under <= -1.0) { break; }
      }
      continue;
    }
`,
  keep: (stop) => `    let here: f32 = t;
${stop}    walked = walked + 1;
    // (on its way down the ray may end before it has passed a least: that place is looked at when it ends)
    if (walking && r1 < r0 && r < seen) { seen = r; seenAt = here; }
    // A least below 0 that the walk has found and looked back at: look around it.
    if (looks == 0 && tb != rung && rb < 0.0 && rb > -1.0) { ring = 0; seen = rb; seenAt = tb; rung = tb; }
`,
  end: `  open = min(open, under);
`,
};
