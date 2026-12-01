// The castaway: position, the four survival meters, and how they move through the island.
import { PLAYER } from '../config.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = PLAYER.radius;
    this.aim = 0;
    this.health = PLAYER.maxHealth;
    this.hunger = PLAYER.maxHunger;
    this.warmth = PLAYER.maxWarmth;
    this.stamina = PLAYER.maxStamina;
    this.swing = 0;
    this.swingCooldown = 0;
    this.hurt = 0;
    this.invulnerable = 0;
    this.walk = 0;
    this.moving = false;
    this.sprinting = false;
    this.sheltered = false;
    this.nearFire = false;
    this.stepTimer = 0;
    this.dead = false;
  }

  /**
   * Steer by the input axis; `speedAt(x, y)` gives the ground's speed factor (0 where it cannot go)
   * and `collide(entity)` pushes it out of solid things. Returns true on a footstep.
   */
  move(dt, axisX, axisY, wantSprint, speedAt, collide) {
    const len = Math.hypot(axisX, axisY);
    this.moving = len > 0.01;
    this.sprinting = this.moving && wantSprint && this.stamina > 4;
    const ground = speedAt(this.x, this.y) || 0.5;
    const speed = PLAYER.speed * ground * (this.sprinting ? PLAYER.sprint : 1) * (this.swing > 0 ? 0.7 : 1);
    const tx = this.moving ? (axisX / len) * speed : 0;
    const ty = this.moving ? (axisY / len) * speed : 0;
    const k = Math.min(1, dt * 14);
    this.vx += (tx - this.vx) * k;
    this.vy += (ty - this.vy) * k;
    const nx = this.x + this.vx * dt;
    const ny = this.y + this.vy * dt;
    if (speedAt(nx, this.y) > 0) this.x = nx;
    if (speedAt(this.x, ny) > 0) this.y = ny;
    collide(this);
    if (this.moving) this.walk += dt * (this.sprinting ? 13 : 9);
    this.stepTimer -= dt * (this.sprinting ? 1.6 : 1);
    if (this.moving && this.stepTimer <= 0) {
      this.stepTimer = 0.34;
      return true;
    }
    return false;
  }

  /** Take `amount` damage from a source at (sx, sy); returns false while briefly invulnerable. */
  damage(amount, sx, sy) {
    if (this.invulnerable > 0 || this.dead) return false;
    this.health = Math.max(0, this.health - amount);
    this.hurt = 0.35;
    this.invulnerable = 0.55;
    const d = Math.hypot(this.x - sx, this.y - sy) || 1;
    this.vx += ((this.x - sx) / d) * 260;
    this.vy += ((this.y - sy) / d) * 260;
    if (this.health <= 0) this.dead = true;
    return true;
  }

  /** Count down the short timers. */
  tickTimers(dt) {
    this.swing = Math.max(0, this.swing - dt);
    this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
  }
}
