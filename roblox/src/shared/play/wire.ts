/** Buffers for the busy traffic: positions ten times a second, and the ground as it comes into range. */
export class Writer {
	private b: buffer;
	private n = 0;
	constructor(size = 1024) {
		this.b = buffer.create(size);
	}
	private room(k: number): number {
		const at = this.n;
		this.n += k;
		if (this.n > buffer.len(this.b)) {
			const bigger = buffer.create(math.max(this.n, buffer.len(this.b) * 2));
			buffer.copy(bigger, 0, this.b);
			this.b = bigger;
		}
		return at;
	}
	u8(v: number): void {
		const at = this.room(1);
		buffer.writeu8(this.b, at, math.clamp(math.round(v), 0, 255));
	}
	u16(v: number): void {
		const at = this.room(2);
		buffer.writeu16(this.b, at, math.clamp(math.round(v), 0, 65535));
	}
	i16(v: number): void {
		const at = this.room(2);
		buffer.writei16(this.b, at, math.clamp(math.round(v), -32768, 32767));
	}
	u32(v: number): void {
		const at = this.room(4);
		buffer.writeu32(this.b, at, v);
	}
	f32(v: number): void {
		const at = this.room(4);
		buffer.writef32(this.b, at, v);
	}
	f64(v: number): void {
		const at = this.room(8);
		buffer.writef64(this.b, at, v);
	}
	/** An angle, to about a hundredth of a degree. */
	angle(a: number): void {
		this.i16((math.atan2(math.sin(a), math.cos(a)) / math.pi) * 32767);
	}
	done(): buffer {
		const out = buffer.create(this.n);
		buffer.copy(out, 0, this.b, 0, this.n);
		return out;
	}
}

export class Reader {
	private n = 0;
	constructor(private readonly b: buffer) {}
	private step(k: number): number {
		const at = this.n;
		this.n += k;
		return at;
	}
	u8(): number {
		return buffer.readu8(this.b, this.step(1));
	}
	u16(): number {
		return buffer.readu16(this.b, this.step(2));
	}
	i16(): number {
		return buffer.readi16(this.b, this.step(2));
	}
	u32(): number {
		return buffer.readu32(this.b, this.step(4));
	}
	f32(): number {
		return buffer.readf32(this.b, this.step(4));
	}
	f64(): number {
		return buffer.readf64(this.b, this.step(8));
	}
	angle(): number {
		return (this.i16() / 32767) * math.pi;
	}
}

/* ---------------------------------------------------------------------- */
/* A snapshot: the ship, every gun's aim, everything alive near her         */
/* ---------------------------------------------------------------------- */

export const FLAG = { FLYING: 1, ELITE: 2, HIT: 4, ATTACK: 8, LATCHED: 16, BOSS: 32, BURROWED: 64, STUNNED: 128 };

export interface Body {
	id: number;
	/** Index into KINDS. */
	kind: number;
	/** World metres, relative to the ship. */
	x: number;
	y: number;
	z: number;
	face: number;
	/** 0-1. */
	hp: number;
	r: number;
	flags: number;
}

export interface Snap {
	t: number;
	x: number;
	y: number;
	rot: number;
	speed: number;
	yaw: number;
	guns: { id: number; aim: number; recoil: number }[];
	bodies: Body[];
}

export function packSnap(s: Snap): buffer {
	const w = new Writer(64 + s.bodies.size() * 18 + s.guns.size() * 5);
	w.f64(s.t);
	w.f64(s.x);
	w.f64(s.y);
	w.angle(s.rot);
	w.f32(s.speed);
	w.f32(s.yaw);
	w.u8(s.guns.size());
	for (const g of s.guns) {
		w.u16(g.id);
		w.angle(g.aim);
		w.u8(g.recoil * 255);
	}
	w.u16(s.bodies.size());
	for (const b of s.bodies) {
		w.u32(b.id);
		w.u16(b.kind);
		w.i16(b.x * 20);
		w.i16(b.y * 20);
		w.u8(b.z * 4);
		w.angle(b.face);
		w.u8(math.ceil(b.hp * 255));
		w.u16(b.r * 100);
		w.u8(b.flags);
	}
	return w.done();
}

export function readSnap(b: buffer): Snap {
	const r = new Reader(b);
	const s: Snap = { t: r.f64(), x: r.f64(), y: r.f64(), rot: r.angle(), speed: r.f32(), yaw: r.f32(), guns: [], bodies: [] };
	const guns = r.u8();
	for (let i = 0; i < guns; i++) s.guns.push({ id: r.u16(), aim: r.angle(), recoil: r.u8() / 255 });
	const n = r.u16();
	for (let i = 0; i < n; i++) {
		s.bodies.push({ id: r.u32(), kind: r.u16(), x: r.i16() / 20, y: r.i16() / 20, z: r.u8() / 4, face: r.angle(), hp: r.u8() / 255, r: r.u16() / 100, flags: r.u8() });
	}
	return s;
}

/* ---------------------------------------------------------------------- */
/* A 32 m piece of the Crater                                               */
/* ---------------------------------------------------------------------- */

export interface Block {
	/** Tiles from the chunk's corner; h in metres. */
	x: number;
	y: number;
	w: number;
	d: number;
	h: number;
	obs: number;
}

export interface Lot {
	/** World metres. */
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	h: number;
	style: number;
	v: number;
}

export interface Ground {
	cx: number;
	cy: number;
	/** Terrain of each 8 m square, row by row (16). */
	ter: number[];
	zone: number;
	blocks: Block[];
	lots: Lot[];
}

export function packGround(list: Ground[]): buffer {
	const w = new Writer(2048);
	w.u8(list.size());
	for (const c of list) {
		w.u16(c.cx);
		w.u16(c.cy);
		w.u8(c.zone);
		for (const t of c.ter) w.u8(t);
		w.u8(c.blocks.size());
		for (const b of c.blocks) {
			w.u8(b.x);
			w.u8(b.y);
			w.u8(b.w);
			w.u8(b.d);
			w.u8(b.h * 2);
			w.u8(b.obs);
		}
		w.u8(c.lots.size());
		for (const l of c.lots) {
			w.u32(l.x0);
			w.u32(l.y0);
			w.u8(l.x1 - l.x0);
			w.u8(l.y1 - l.y0);
			w.u8(l.h);
			w.u8(l.style);
			w.u8(l.v);
		}
	}
	return w.done();
}

export function readGround(b: buffer): Ground[] {
	const r = new Reader(b);
	const out: Ground[] = [];
	const n = r.u8();
	for (let i = 0; i < n; i++) {
		const cx = r.u16(), cy = r.u16(), zone = r.u8();
		const ter: number[] = [];
		for (let k = 0; k < 16; k++) ter.push(r.u8());
		const blocks: Block[] = [];
		const nb = r.u8();
		for (let k = 0; k < nb; k++) blocks.push({ x: r.u8(), y: r.u8(), w: r.u8(), d: r.u8(), h: r.u8() / 2, obs: r.u8() });
		const lots: Lot[] = [];
		const nl = r.u8();
		for (let k = 0; k < nl; k++) {
			const x0 = r.u32(), y0 = r.u32();
			lots.push({ x0, y0, x1: x0 + r.u8(), y1: y0 + r.u8(), h: r.u8(), style: r.u8(), v: r.u8() });
		}
		out.push({ cx, cy, ter, zone, blocks, lots });
	}
	return out;
}
