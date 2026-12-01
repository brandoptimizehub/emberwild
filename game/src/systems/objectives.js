/** Count placed structures of the requested kind. */
function countStructures(game, kind) {
  let count = 0;
  for (const structure of game.structures) {
    if (structure.kind === kind) count += 1;
  }
  return count;
}

/** Define a milestone with a fixed target. */
function milestone(id, text, need, count) {
  return { id, text, need, progress: (game) => ({ have: count(game), need }) };
}

const MILESTONES = [
  milestone('wood', 'Gather 6 Driftwood', 6, (game) => game.inventory.count('wood')),
  milestone('stone', 'Gather 4 Stone', 4, (game) => game.inventory.count('stone')),
  milestone('torch', 'Craft a Torch', 1, (game) => game.inventory.count('torch')),
  milestone('campfire', 'Build a Campfire', 1, (game) => countStructures(game, 'campfire')),
  milestone('first-night', 'Survive the first night', 1, (game) => game.stats.nights),
  milestone('tool', 'Craft a Flint Axe or Stone Pick', 1,
    (game) => game.inventory.count('axe') + game.inventory.count('pick')),
  milestone('roast', 'Cook a Roast', 1, (game) => game.inventory.count('cooked')),
  milestone('walls', 'Build 4 Palisades', 4, (game) => countStructures(game, 'wall')),
  milestone('stalker', 'Slay a Gloamstalker', 1, (game) => game.inventory.count('ember')),
  milestone('lantern', 'Build an Ember Lantern', 1, (game) => countStructures(game, 'lantern')),
];

const NIGHT = {
  id: 'night',
  text: (day) => `Survive night ${day}`,
  progress: (game) => ({ have: game.stats.nights, need: game.clock.day }),
};

/** Pick the most urgent hint, prioritizing immediate survival over dusk preparation. */
function urgentHint(game) {
  if (game.player.hunger < 25) return 'You are starving: eat berries or a roast (right click)';
  if (game.player.warmth < 25) return 'You are freezing: get near a fire';
  if (game.clock.phase === 'dusk'
      && !game.structures.some((s) => s.kind === 'campfire' && s.fuel > 0)) {
    return 'Night is coming: light a campfire';
  }
  return null;
}

/** Tracks ordered milestones and the recurring night goal for one game run. */
export class Objectives {
  #rows;
  #next = 0;
  #hint = null;
  #night = { text: NIGHT.text(1), have: 0, need: 1, complete: false };
  #lastNight = 0;

  /** Start a fresh tracker with all milestones at zero progress. */
  constructor() {
    this.#rows = MILESTONES.map((goal) => ({
      text: goal.text, have: 0, need: goal.need, complete: false,
    }));
  }

  /** Sample game state, latch met milestones, and return at most one completion toast. */
  update(game) {
    this.#hint = urgentHint(game);
    for (let i = this.#next; i < MILESTONES.length; i += 1) {
      const row = this.#rows[i];
      if (row.complete) continue;
      const { have, need } = MILESTONES[i].progress(game);
      row.have = have;
      row.complete = have >= need;
    }

    const previousNight = this.#night.need;
    const { have, need } = NIGHT.progress(game);
    this.#night = { text: NIGHT.text(need), have, need, complete: false };

    const active = this.#rows[this.#next];
    if (active) {
      this.#lastNight = have;
      if (!active.complete) return null;
      this.#next += 1;
      return `Goal complete: ${active.text}`;
    }

    // Dawn advances the clock and the survival counter together.
    if (have >= previousNight && this.#lastNight < previousNight) {
      this.#lastNight = previousNight;
      return `Goal complete: ${NIGHT.text(previousNight)}`;
    }
    return null;
  }

  /**
   * Catch the chain up to `game` without toasting, as when a run resumes: the first `done`
   * milestones count as met, then any others the state already meets are latched too.
   */
  restore(game, done = 0) {
    for (let i = 0; i < Math.min(done, this.#rows.length); i += 1) this.#rows[i].complete = true;
    for (let i = 0; i < this.#rows.length + 1; i += 1) this.update(game);
  }

  /** Return the active goal's progress and the current urgent hint, if any. */
  get current() {
    const { text, have, need } = this.#rows[this.#next] ?? this.#night;
    return { text, have, need, hint: this.#hint };
  }

  /** Return the number of milestones advanced through in chain order. */
  get done() {
    return this.#next;
  }

  /** Return up to three goals starting at the active goal. */
  get list() {
    const rows = this.#rows.slice(this.#next, this.#next + 3);
    if (rows.length < 3) rows.push(this.#night);
    return rows.map((row) => ({ ...row }));
  }
}
