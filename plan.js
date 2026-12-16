// The training plan. Everything the app shows comes from here.
// Rules: the vault's FTP Build Plan page. Change a load, date or set count here and the app follows.
//
// A row: k = label on the card · sets · mode:
//   reps  -> do the reps, tap Set done          hold -> timed hold
//   time  -> one long countdown                 max  -> one all-out set, count typed in
// Rows sharing a letter (C1 + C2) run back to back. `lift` rows take +/-10 lb, saved on the phone.
(function () {
  'use strict';

  var PHASE = { BASE: 'Base', BUILD: 'Build', SPECIALTY: 'Specialty', RECOVERY: 'Recovery' };

  function reps(k, name, sets, n, o) { return Object.assign({ k: k, name: name, sets: sets, mode: 'reps', reps: n }, o); }
  function hold(k, name, sets, key, o) { return Object.assign({ k: k, name: name, sets: sets, mode: 'hold', hold: key }, o); }
  function skip(k, name) { return { k: k, name: name, skip: true }; }

  var FOAM = { k: '1', name: 'Foam roll + Therabody', sets: 1, mode: 'time', secs: 600, range: '8–10 min', note: 'Hamstrings, glutes, lower back, lats' };
  var PULL_NOTE = 'Stop 2–3 reps short. The first hip drive ends the set.';

  function finisher(letter, rounds) {
    return [
      hold(letter + '1', 'Suitcase hold', rounds, 'suitcase', { side: true, range: '30–45 s', kit: '43 lb kettlebell', note: 'Stand tall, don’t lean' }),
      hold(letter + '2', 'Dead bug hold', rounds, 'deadbug', { side: true, range: '20–30 s', kit: '25 lb dumbbell', note: 'Weight over the chest, one leg out low, back flat' }),
      hold(letter + '3', 'Aero hold', rounds, 'aero', { range: '30–45 s', note: 'Forearm plank, narrow elbows, flat back, neutral head' })
    ];
  }

  function core(pullSets, off, optional) {
    return [
      FOAM,
      reps('2', 'Strict pull-ups', pullSets, 'pull', { note: PULL_NOTE }),
      hold('3', 'Hollow hold', 3, 'hollow', { off: off }),
      hold('4', 'Superman hold', 3, 'superman', { off: off }),
      hold('5', 'Side plank + top-leg raise', 3, 'sideplank', { off: off, side: true }),
      hold('6', 'Aero hold', optional || 1, 'aero', { range: '30–45 s', opt: true, note: 'Forearm plank, narrow elbows, flat back' })
    ];
  }

  var list = [];

  // ---- "Increasing FTP" block, the cards left in it -------------------------------
  function monNow(o) {
    return [
      o.squat ? reps('A', 'Front squat', 2, 5, { rpe: o.rpe, lift: 'squat', load: o.squat, note: 'Clean from the floor' }) : skip('A', 'Front squat'),
      reps('B', 'Romanian deadlift', 2, 5, { rpe: o.rpe, lift: 'rdl', load: o.rdl, opt: o.opt, note: 'Main hinge' }),
      reps('C1', 'Dumbbell bench press', 2, o.bench, { kit: '25 lb each hand', opt: o.opt }),
      reps('C2', 'Bent-over row', 2, 5, { rpe: o.rpe, lift: 'row', load: o.row }),
      reps('D', 'Overhead press', 2, 5, { rpe: o.rpe, lift: 'ohp', load: o.ohp }),
      reps('E', 'Strict pull-ups', 2, 'pull', { opt: o.opt, note: PULL_NOTE })
    ].concat(o.finisher ? finisher('F', 2) : [skip('F1', 'Suitcase hold'), skip('F2', 'Dead bug hold'), skip('F3', 'Aero hold')]);
  }
  function add(date, title, week, of, phase, o) {
    list.push(Object.assign({ id: date, date: date, title: title, week: week, of: of, phase: phase, phaseName: PHASE[phase] }, o));
  }

  add('2026-12-18', 'Pull-ups + core', 9, 11, 'SPECIALTY', { mins: 35, rows: core(3, 0), tip: 'Hold last Friday’s times. No increase this week.' });
  add('2026-12-21', 'Strength + core finisher', 10, 11, 'SPECIALTY', { mins: 60, rows: monNow({ squat: 85, rdl: 165, row: 115, ohp: 95, bench: 15, rpe: '6', finisher: true }), tip: 'Maintenance week. Never to failure.' });
  add('2026-12-25', 'Pull-ups + core', 10, 11, 'SPECIALTY', { mins: 35, rows: core(3, 0), tip: 'Christmas Day: move or skip.' });
  add('2026-12-28', 'Strength + core finisher', 11, 11, 'SPECIALTY', { mins: 60, rec: true, rows: monNow({ rdl: 155, row: 105, ohp: 85, bench: 12, rpe: '5', opt: true }), tip: 'Recovery week. Light, or skip.' });
  add('2027-01-01', 'Pull-ups + core', 11, 11, 'SPECIALTY', { mins: 35, rec: true, rows: core(3, 0), tip: 'New Year’s Day: move or skip. Hold last Friday’s times and reps.' });

  // ---- "Unlimited Ride" block, Jan 4 - Apr 23, 2027 -------------------------------
  var START = Date.UTC(2027, 0, 4);
  function day(week, plus) { return new Date(START + ((week - 1) * 7 + plus) * 864e5).toISOString().slice(0, 10); }
  function phaseOf(n) { return n <= 4 ? 'BASE' : n <= 12 ? 'BUILD' : n <= 15 ? 'SPECIALTY' : 'RECOVERY'; }
  function isRec(n) { return n === 4 || n === 8 || n === 12 || n === 16; }
  var HOLD = [0, 0, 5, 10, 10, 15, 20, 25, 25, 30, 35, 40, 40, 40, 40, 40, 40]; // seconds added to Jan 1's hold times
  function loads(n) {
    return n === 1 ? [85, 165, 115, 95] : n === 2 ? [95, 175, 125, 105]
      : (isRec(n) || n === 15) ? [95, 165, 125, 105] : [105, 185, 135, 115];
  }

  function monday(n) {
    var L = loads(n), two = isRec(n) || n === 14 || n === 15, s = two ? 2 : 3;
    var rpe = n === 1 ? '7' : n <= 3 ? '7–8' : (isRec(n) || n === 15) ? '6' : '6–7';
    var rows = [
      reps('A', 'Front squat', s, 5, { rpe: rpe, lift: 'squat', load: L[0], note: 'Clean from the floor' }),
      reps('B', 'Romanian deadlift', s, 5, { rpe: rpe, lift: 'rdl', load: L[1], note: 'Main hinge' }),
      reps('C1', 'Push-ups', s, 'short', {}),
      reps('C2', 'Bent-over row', s, 5, { rpe: rpe, lift: 'row', load: L[2] }),
      reps('D1', 'Overhead press', s, 5, { rpe: rpe, lift: 'ohp', load: L[3] }),
      reps('D2', 'Strict pull-ups', s, 'pull', { note: PULL_NOTE })
    ].concat(finisher('E', n === 15 ? 1 : 2));
    var tip = n === 1 ? 'First week back: Dec 21 loads at RPE 7.'
      : n === 2 ? 'RPE 8 means two reps left.'
      : n === 3 ? '10 lb up on each lift if every week 2 set was RPE 7 or easier. If not, take it back down.'
      : n === 14 ? 'Taper: 2 sets at the same loads.'
      : n === 15 ? 'Taper: 2 light sets, nothing new.'
      : isRec(n) ? 'Recovery week: 2 sets, about 10% lighter.'
      : n === 5 ? 'Build: hold week 3’s loads at RPE 6–7. If Tuesday’s ride feels 1–2 points too hard, cut the front squat first.'
      : 'Hold week 3’s loads at RPE 6–7.';
    add(day(n, 0), 'Strength + core finisher', n, 16, phaseOf(n), { mins: two ? 40 : 60, rec: isRec(n), taper: n === 14 || n === 15, rows: rows, tip: tip });
  }

  function wednesday(n) {
    var L = loads(n), rpe = n === 1 ? '7' : '7–8', k = n === 1 ? ['B', 'C', 'D1', 'D2'] : ['A', 'B', 'C1', 'C2'];
    var rows = n === 1 ? [{ k: 'A', name: 'Pull-up max test', sets: 1, mode: 'max', note: 'First, while fresh. Stop at the first hip drive.' }] : [];
    rows.push(reps(k[0], 'Front squat', 2, 5, { rpe: rpe, lift: 'squat', load: L[0], note: 'Monday’s load' }));
    rows.push(reps(k[1], 'Romanian deadlift', 2, 5, { rpe: rpe, lift: 'rdl', load: L[1], note: 'Monday’s load' }));
    rows.push(reps(k[2], 'Push-ups', 2, 'short', { note: 'In place of today’s post-ride set' }));
    rows.push(reps(k[3], 'One-arm kettlebell row', 2, 10, { each: true, kit: '43 lb kettlebell', note: 'Hand and knee on the bench' }));
    add(day(n, 2), 'Strength B', n, 16, phaseOf(n), { mins: 30, rows: rows, tip: 'After the endurance ride.' });
  }

  function friday(n) {
    var off = HOLD[n], o = { mins: 35, rec: isRec(n), taper: n === 14 || n === 15 };
    if (n === 15) {
      o.mins = 15;
      o.rows = [
        Object.assign({}, FOAM, { range: '10 min' }), skip('2', 'Strict pull-ups'),
        hold('3', 'Hollow hold', 1, 'hollow', { off: off, easy: true, note: 'Loosen up, no effort' }), skip('4', 'Superman hold'),
        hold('5', 'Side plank + top-leg raise', 1, 'sideplank', { off: off, easy: true, side: true, note: 'Loosen up, no effort' }), skip('6', 'Aero hold')
      ];
      o.tip = 'Night before the big ride. Loosen up, nothing hard.';
    } else {
      o.rows = core(isRec(n) ? 2 : 3, off);
      o.tip = n === 1 ? 'Hold every time this week. Pull-ups: Wednesday’s max minus 3, at least 3.'
        : isRec(n) ? 'Recovery week: hold last Friday’s times, no added reps.'
        : phaseOf(n) === 'SPECIALTY' ? 'Hold the times, no increase.'
        : n === 10 ? '5 s more on every hold. Do this after today’s ride, or skip it.'
        : '5 s more on every hold than last Friday.';
    }
    add(day(n, 4), 'Pull-ups + core', n, 16, phaseOf(n), o);
  }

  for (var n = 1; n <= 16; n++) {
    monday(n);
    if (n <= 3) wednesday(n);
    friday(n);
  }

  var api = {
    workouts: list,
    bar: 45,
    plates: [45, 25, 10, 10, 5], // per side: 2x45, 2x25, 4x10, 2x5
    // Jan 1 hold times in seconds. null = not on record, so the app asks once.
    holds: { superman: 65, hollow: null, sideplank: null, suitcase: 30, deadbug: 20, aero: 30 },
    holdCap: { hollow: 60 }, // past this, arms overhead instead of more time
    pullReps: 4
  };
  if (typeof module !== 'undefined') module.exports = api; else window.PLAN = api;
})();
