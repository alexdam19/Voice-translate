import type { App } from '../app';
import { mountWeapon } from '../game/actions';
import { bestMount, collection, CRATE_KINDS, crateOdds, CRATES, GOALS, openCrate, PITY_EPIC, PITY_LEGENDARY, type CrateKind, type Prize } from '../game/crates';
import { gunPicture, gunStudio } from '../render/guns3d';
import { weaponIcon } from '../render/icons';
import { RARITIES, starText, type Rarity } from '../shared/rarity';
import { homeRarity, TURRET_COUNT, TURRET_TIERS } from '../shared/turrets';
import { AFFIXES, WEAPONS, weaponStats } from '../shared/weapons';
import { button, esc, h, tooltip } from './dom';
import type { PanelCtx } from './panels';

const pic = (key: string, r: Rarity, dark = false): string => gunPicture(key, r, dark) ?? weaponIcon(key, r);

/** How long the reel runs, and which place along it wins. */
const REEL = 3.6, WIN = 34, TILE = 148;

/** Opening a crate: a reel of turrets slows onto yours, then it comes up on a turntable in its tier's light. */
export class CrateUI {
  root: HTMLDivElement;
  isOpen = false;
  private kind: CrateKind = 'field';
  private prize: Prize | null = null;
  private stage: 'reel' | 'show' = 'reel';
  private t = 0;
  private strip: HTMLDivElement | null = null;
  private jit = 0;
  private tick = -1;
  private view: HTMLCanvasElement | null = null;
  private onKey = (e: KeyboardEvent): void => {
    if (!this.isOpen) return;
    e.stopImmediatePropagation();
    if (['Escape', 'Enter', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (this.stage === 'reel') this.skip();
    else if (e.code === 'Escape') this.close();
    else if (e.code === 'Enter' || e.code === 'Space') this.root.querySelector<HTMLButtonElement>('.cr-acts .btn')?.click();
  };

  constructor(parent: HTMLElement, private app: App) {
    this.root = h('div', 'crate-screen');
    parent.appendChild(this.root);
    window.addEventListener('keydown', this.onKey, true);
  }

  open(kind: CrateKind): void {
    const g = this.app.game;
    // Odds as they stood when it was opened, for the tiles that go by.
    const odds = crateOdds(g, kind), p = openCrate(g, kind);
    if (!p) return;
    this.kind = kind;
    this.prize = p;
    this.stage = 'reel';
    this.t = 0;
    this.tick = -1;
    this.jit = (Math.random() - 0.5) * TILE * 0.6;
    this.isOpen = true;
    this.root.style.display = 'flex';
    this.root.style.setProperty('--rc', CRATES[kind].color);
    this.root.className = 'crate-screen';
    this.root.innerHTML = `<div class="cr-title" style="color:${CRATES[kind].color}">${CRATES[kind].name}</div><div class="cr-reel"><div class="cr-strip"></div><div class="cr-mark"></div></div><div class="cr-skip">Click to skip</div>`;
    this.strip = this.root.querySelector('.cr-strip')!;
    for (let i = 0; i < WIN + 5; i++) {
      let r = p.rarity, key = p.key;
      if (i !== WIN) {
        let u = Math.random();
        r = Math.max(0, odds.findIndex((o) => (u -= o) < 0)) as Rarity;
        key = TURRET_TIERS[r][Math.floor(Math.random() * TURRET_TIERS[r].length)];
      }
      const el = h('div', 'cr-tile', `<img src="${pic(key, r)}"><b>${esc(WEAPONS[key].name)}</b>`);
      el.style.setProperty('--tc', RARITIES[r].color);
      this.strip.appendChild(el);
    }
    this.root.onclick = () => this.skip();
    this.app.sound('chest');
  }

  private skip(): void {
    if (this.stage === 'reel') this.t = Math.max(this.t, REEL);
  }

  update(dt: number): void {
    if (!this.isOpen || !this.prize) return;
    this.t += Math.min(dt, 0.1);
    if (this.stage === 'reel') {
      const u = Math.min(1, this.t / REEL), at = (1 - (1 - u) ** 3.6) * (WIN * TILE + this.jit), n = Math.floor((at + TILE / 2) / TILE);
      this.strip!.style.transform = `translateX(${-at - TILE / 2}px)`;
      if (n !== this.tick) {
        this.tick = n;
        this.app.sound('ui', undefined, undefined, 0.5);
      }
      if (this.t > REEL + 0.35) this.show();
    } else if (this.view) this.turn();
  }

  private turn(): void {
    const s = gunStudio(), v = this.view!, p = this.prize!;
    if (!s) return;
    const rise = Math.min(1, this.t / 0.7), w = v.width, hh = v.height;
    s.draw(p.key, w, hh, -0.5 + this.t * 0.55 + (1 - rise) ** 2 * -4, p.item.rarity, false, -((1 - rise) ** 3) * 1.2);
    const c = v.getContext('2d')!;
    c.clearRect(0, 0, w, hh);
    c.drawImage(s.canvas, 0, 0);
  }

  private show(): void {
    const g = this.app.game, p = this.prize!, d = WEAPONS[p.key], r = p.item.rarity, col = RARITIES[r].color, s = weaponStats(p.item);
    this.stage = 'show';
    this.t = 0;
    this.root.onclick = null;
    this.root.className = `crate-screen show r${p.rarity}`;
    this.root.style.setProperty('--rc', col);
    const tag = p.outcome === 'new' ? 'NEW TURRET!' : p.outcome === 'star' ? `DUPLICATE: ${starText(p.was!).replace(/☆/g, '')} → ${starText(r).replace(/☆/g, '')}` : p.outcome === 'melted' ? 'ALREADY 6★: MELTED DOWN FOR PARTS AND ESSENCE' : 'BACK IN THE ARMOURY';
    const n = Object.keys(collection(g)).length;
    this.root.innerHTML = `<div class="cr-rays"></div><div class="cr-flash"></div><div class="cr-tag ${p.outcome}">${tag}</div><canvas class="cr-gun"></canvas>
      <div class="cr-rar">${RARITIES[r].name}</div><div class="cr-name">${esc(d.name)}</div><div class="cr-stars">${[...Array(6).keys()].map((i) => `<i class="${i <= r ? 'on' : ''}" style="animation-delay:${0.35 + i * 0.09}s">★</i>`).join('')}</div>
      <div class="cr-stats"><span><b>${Math.round(s.dmg)}${s.pellets > 1 ? `×${s.pellets}` : ''}</b> damage</span><span><b>${s.rate.toFixed(1)}</b> a second</span><span><b>${Math.round(s.range)}</b> range</span><span><b>${d.size}</b> mount</span></div>
      <div class="cr-desc">${esc(d.desc.replace(/^EXCLUSIVE\. /, ''))}${p.item.affixes.length ? `<br>${p.item.affixes.map((a) => `<b>${AFFIXES[a].name}</b>: ${AFFIXES[a].desc}`).join(' · ')}` : ''}</div>
      ${p.goal ? `<div class="cr-goal" style="color:${CRATES[p.goal.crate].color}">${p.goal.n} turrets found: a ${CRATES[p.goal.crate].name} is yours</div>` : `<div class="cr-goal dim">Collection ${n} / ${TURRET_COUNT}</div>`}<div class="cr-acts"></div>`;
    this.view = this.root.querySelector('canvas')!;
    this.view.width = Math.min(720, window.innerWidth) * Math.min(2, devicePixelRatio);
    this.view.height = this.view.width * 0.5;
    const acts = this.root.querySelector('.cr-acts')!, more = g.crates.held[this.kind], spare = g.armory.includes(p.item), slot = spare ? bestMount(g, p.item) : null;
    if (more) acts.appendChild(button(`Open another (${more})`, () => this.open(this.kind), 'primary'));
    if (slot) acts.appendChild(button(slot.weapon ? `Mount it (swap out ${WEAPONS[slot.weapon.key].name})` : 'Mount it', () => {
      const res = mountWeapon(g, slot.id, p.item.uid);
      this.app.hud.toast(res.msg ?? '', res.ok ? '#76ff03' : '#ff8a80');
      this.app.sound(res.ok ? 'craft' : 'error');
      this.close();
    }));
    acts.appendChild(button('Done', () => this.close(), more || slot ? '' : 'primary'));
    this.app.sound(p.rarity >= 4 ? 'legendary' : p.rarity >= 2 ? 'levelup' : 'finish');
    this.turn();
  }

  close(): void {
    this.isOpen = false;
    this.prize = null;
    this.view = null;
    this.root.style.display = 'none';
    this.root.innerHTML = '';
    if (this.app.panels.isOpen) this.app.panels.render();
  }
}

/** The ARSENAL's crates tab: what's waiting to be opened, the odds, and every turret there is. */
export function renderCollection(ctx: PanelCtx): void {
  const g = ctx.app.game, s = g.crates, found = collection(g), n = Object.keys(found).length, next = GOALS[s.goal];
  const row = h('div', 'crate-row');
  for (const k of CRATE_KINDS) {
    const c = CRATES[k], have = s.held[k], el = h('div', `crate-card ${have ? 'have' : ''}`), odds = crateOdds(g, k);
    el.style.setProperty('--cc', c.color);
    el.innerHTML = `<div class="cbox"><i></i><u>${have}</u></div><div class="cinfo"><b style="color:${c.color}">${c.name}</b><small>${c.from}</small><div class="codds">${odds.map((o, i) => (o > 0 ? `<span style="color:${RARITIES[i].color}">${RARITIES[i].name} ${o >= 0.1 ? Math.round(o * 100) : (o * 100).toFixed(1)}%</span>` : '')).join('')}</div></div>`;
    if (have) el.appendChild(button('OPEN', () => ctx.app.crate.open(k), 'primary'));
    row.appendChild(el);
  }
  ctx.body.appendChild(row);
  ctx.body.appendChild(h('div', 'hint', `An <b style="color:${RARITIES[3].color}">Epic</b> or better is certain within ${PITY_EPIC - s.dryEpic} more, a <b style="color:${RARITIES[4].color}">Legendary</b> within ${PITY_LEGENDARY - s.dryLegend}. A turret you already have adds a star to it.`));
  ctx.body.appendChild(h('div', 'coll-head', `<b>COLLECTION ${n} / ${TURRET_COUNT}</b><div class="coll-bar"><i style="width:${(n / TURRET_COUNT) * 100}%"></i>${GOALS.map(([q, k], i) => `<u class="${i < s.goal ? 'got' : ''}" style="left:${(q / TURRET_COUNT) * 100}%;background:${CRATES[k].color}"></u>`).join('')}</div><small>${next ? `Next at ${next[0]}: a ${CRATES[next[1]].name}` : 'Every mark reached'}</small>`));
  for (let r = TURRET_TIERS.length - 1; r >= 0; r--) {
    const tier = TURRET_TIERS[r], got = tier.filter((k) => found[k] !== undefined).length;
    ctx.body.appendChild(h('div', 'cat', `<span style="color:${RARITIES[r].color}">${RARITIES[r].name.toUpperCase()}</span> <small>${got} / ${tier.length}</small>`));
    const grid = h('div', 'coll-grid');
    for (const k of tier) {
      const best = found[k], has = best !== undefined, d = WEAPONS[k], el = h('div', `coll-item ${has ? '' : 'dark'}`);
      el.style.setProperty('--rc', RARITIES[has ? best : homeRarity(k)].color);
      el.innerHTML = `<img alt=""><b>${has ? esc(d.name) : '? ? ?'}</b><small>${has ? starText(best) : d.size}</small>`;
      later(el.querySelector('img')!, k, has ? best : homeRarity(k), !has);
      tooltip(el, () => (has ? `<h4>${esc(d.name)}</h4><div>${esc(d.desc)}</div><div class="d">${d.size} mount · base ${d.dmg} dmg · ${d.rate}/s · range ${d.range}</div>` : `<h4>Not found yet</h4><div>A ${RARITIES[r].name} ${d.size} turret. Found in crates${d.exclusive ? '' : ', chests and wrecks'}.</div>`));
      grid.appendChild(el);
    }
    ctx.body.appendChild(grid);
  }
}

/** Pictures are drawn a few at a time, so the page comes up at once. */
const waiting: (() => void)[] = [];
function later(img: HTMLImageElement, key: string, r: Rarity, dark: boolean): void {
  const had = gunPicture(key, r, dark, false);
  if (had) {
    img.src = had;
    return;
  }
  waiting.push(() => {
    if (img.isConnected) img.src = pic(key, r, dark);
  });
  if (waiting.length === 1) requestAnimationFrame(function go() {
    const t = performance.now();
    while (waiting.length && performance.now() - t < 10) waiting.shift()!();
    if (waiting.length) requestAnimationFrame(go);
  });
}
