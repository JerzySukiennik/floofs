// Locals of Gzowo. They keep the place alive, explain what to do and react when
// you bump into them. They are simulated separately on every client.
import { Creature } from './creature.js';
import { height, DANCE, PITCH } from './world.js';
import { blank } from './look.js';

const CAST = [
  { look: { species: 5, belly: 14, beard: 1 }, name: 'Pan Zdzisiek', x: 3.55, z: 3.1, yaw: -2.3, idle: 'sit', say: ['Siadaj, ognisko się samo nie posiedzi!', 'Pod emotką 4 się siada. Polecam.', 'Guziki? Porozrzucane po całym Gzowie.'] },
  { look: { species: 6, hat: 5 }, name: 'DJ Kum', x: DANCE.x + 4.1, z: DANCE.z - 4, yaw: -.8, idle: 'dance', say: ['Wskakuj na parkiet i wciśnij 2!', 'Kum. Kum. Bas.', 'Wszyscy tańczymy w tym samym rytmie!'] },
  { look: { species: 3, brow: 2, neck: 5 }, name: 'Trener Zając', x: PITCH.x - 15.6, z: PITCH.z + 5, yaw: 1.4, idle: '', say: ['Rozpędź się i walnij piłkę z bańki!', 'E wciąga piłkę do brzucha. Serio.', 'Gol z brzucha też się liczy.'] },
  { look: { species: 0, body: 2 }, name: 'Ratownik Bóbr', x: 11.3, z: -29.5, yaw: .6, idle: '', say: ['Kto najdłużej na wyspie, ten król!', 'Zepchnij wszystkich do wody. Grzecznie.', 'Woda w Narwi dziś idealna.'] },
  { look: { species: 7, face: 2 }, name: 'Ciocia Jeżowa', x: -11.4, z: 25.6, yaw: .9, idle: '', say: ['Na linie wciskaj skok, gdy jej dotykasz!', 'Traf w rytm, a polecisz do chmur.', 'Dwanaście metrów i dostaniesz skrzydełka.'] },
];

export class Residents {
  constructor(scene, mobile) {
    this.list = CAST.map((r) => { const c = new Creature(blank(r.look), { detail: mobile ? 9 : 12, shells: mobile ? 10 : 15, paint: 96 }); c.pos.set(r.x, height(r.x, r.z), r.z); c.yaw = r.yaw; scene.add(c.root); return { ...r, c, id: 'npc:' + r.name, solid: true, npc: true, home: [r.x, r.z], cd: 2 + Math.random() * 3, line: 0, mad: 0, touch: 0 }; });
    this.list[1].c.pos.y = height(DANCE.x, DANCE.z) + .22;
  }
  knock(r, x, z, p = 1) { r.c.vel.set(x * 10 * p, 6 * p, z * 10 * p); r.c.ground = false; r.mad = 3; }
  update(dt, player, support, say, beat) {
    for (const r of this.list) {
      const c = r.c, p = player.pos, dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz); r.touch -= dt; r.cd -= dt; r.mad -= dt; c.beat = beat;
      if (!c.ground) c.vel.y -= 24 * dt; const hx = r.home[0] - c.pos.x, hz = r.home[1] - c.pos.z, hd = Math.hypot(hx, hz), back = c.ground && r.mad < 1.6 && hd > .5;
      if (c.ground) { const s = back ? 3 : 0; c.vel.x += ((back ? hx / hd * s : 0) - c.vel.x) * Math.min(1, dt * 7); c.vel.z += ((back ? hz / hd * s : 0) - c.vel.z) * Math.min(1, dt * 7); }
      c.pos.addScaledVector(c.vel, dt); const y = support(c.pos.x, c.pos.z, c.pos.y + .4); if (c.pos.y <= y && c.vel.y <= 0) { c.pos.y = y; c.vel.y = 0; c.ground = true; } else if (c.ground) c.pos.y = y;
      const near = d < 6.5; c.lookAt = near ? player.c.headWorld(c._l || (c._l = p.clone()), -.7) : null; let ty = r.yaw; if (back) ty = Math.atan2(hx, hz); else if (near && r.idle !== 'dance') ty = Math.atan2(dx, dz); let q = ty - c.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); if (c.ground) c.yaw += q * (1 - Math.exp(-5 * dt));
      c.anim = !c.ground || back || r.mad > 0 ? '' : r.wave > 0 ? 'wave' : player.anim === 'dance' && near ? 'dance' : r.idle; r.wave = (r.wave || 0) - dt;
      if (near && r.cd < 0 && c.ground && !back) { r.cd = 9 + Math.random() * 6; if (r.idle === '') r.wave = 1.6; say(r, r.say[r.line++ % r.say.length]); }
    }
  }
}
