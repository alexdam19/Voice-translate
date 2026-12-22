/** Building things out of parts, tersely. */
export interface Look {
	mat?: Enum.Material;
	/** Turn about the vertical (radians), or a whole CFrame turn. */
	yaw?: number;
	turn?: CFrame;
	see?: number;
	ghost?: boolean;
	shape?: Enum.PartType;
	shadow?: boolean;
	shine?: number;
	name?: string;
	/** A wedge instead of a block. */
	wedge?: boolean;
}

const colors = new Map<string, Color3>();
export function hex(c: string): Color3 {
	let k = colors.get(c);
	if (!k) {
		k = Color3.fromHex(c);
		colors.set(c, k);
	}
	return k;
}

/** Lighter (k > 0) or darker (k < 0). */
export const shade = (c: Color3, k: number): Color3 => (k >= 0 ? c.Lerp(new Color3(1, 1, 1), k) : c.Lerp(new Color3(0, 0, 0), -k));

export function put(parent: Instance | undefined, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string | Color3, o: Look = {}): BasePart {
	const p = o.wedge ? new Instance('WedgePart') : new Instance('Part');
	p.Anchored = true;
	p.TopSurface = Enum.SurfaceType.Smooth;
	p.BottomSurface = Enum.SurfaceType.Smooth;
	p.Size = new Vector3(math.max(0.05, sx), math.max(0.05, sy), math.max(0.05, sz));
	if (o.shape && p.IsA('Part')) p.Shape = o.shape;
	let cf = new CFrame(x, y, z);
	if (o.yaw !== undefined) cf = cf.mul(CFrame.Angles(0, o.yaw, 0));
	if (o.turn) cf = cf.mul(o.turn);
	p.CFrame = cf;
	p.Color = typeIs(color, 'string') ? hex(color) : color;
	p.Material = o.mat ?? Enum.Material.SmoothPlastic;
	if (o.see !== undefined) p.Transparency = o.see;
	if (o.shine !== undefined) p.Reflectance = o.shine;
	if (o.shadow === false) p.CastShadow = false;
	if (o.ghost) {
		p.CanCollide = false;
		p.CanQuery = false;
		p.CanTouch = false;
		p.CastShadow = false;
	}
	if (o.name !== undefined) p.Name = o.name;
	p.Parent = parent;
	return p;
}

/** A cylinder standing up (or lying along an axis). */
export function rod(parent: Instance | undefined, x: number, y: number, z: number, r: number, h: number, color: string | Color3, axis: 'x' | 'y' | 'z' = 'y', o: Look = {}): BasePart {
	const turn = axis === 'y' ? CFrame.Angles(0, 0, math.pi / 2) : axis === 'z' ? CFrame.Angles(0, math.pi / 2, 0) : new CFrame();
	return put(parent, x, y, z, h, r * 2, r * 2, color, { ...o, shape: Enum.PartType.Cylinder, turn });
}

export function ball(parent: Instance | undefined, x: number, y: number, z: number, r: number, color: string | Color3, o: Look = {}): BasePart {
	return put(parent, x, y, z, r * 2, r * 2, r * 2, color, { ...o, shape: Enum.PartType.Ball });
}

export function lamp(p: BasePart, color: string, range: number, brightness = 1): void {
	const l = new Instance('PointLight');
	l.Color = hex(color);
	l.Range = range;
	l.Brightness = brightness;
	l.Shadows = false;
	l.Parent = p;
}

/** Words on a part's face. */
export function sign(p: BasePart, text: string, color = '#ffffff', face: Enum.NormalId = Enum.NormalId.Front, back?: string): TextLabel {
	const g = new Instance('SurfaceGui');
	g.Face = face;
	g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
	g.PixelsPerStud = 40;
	g.LightInfluence = 0;
	g.Parent = p;
	const t = new Instance('TextLabel');
	t.Size = UDim2.fromScale(1, 1);
	t.BackgroundTransparency = back === undefined ? 1 : 0;
	if (back !== undefined) t.BackgroundColor3 = hex(back);
	t.BorderSizePixel = 0;
	t.Text = text;
	t.TextColor3 = hex(color);
	t.Font = Enum.Font.Michroma;
	t.TextScaled = true;
	t.Parent = g;
	return t;
}
