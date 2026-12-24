import { Players, Workspace } from '@rbxts/services';
import { hex } from '../shared/play/make';

/** The look of every screen: dark glass, cyan edges, amber for what matters, square corners and a pixel face. */
export const C = { bg: '#0a0f14', panel: '#101820', edge: '#2a6f7f', cyan: '#40d0e8', amber: '#ffab40', red: '#ff5252', green: '#69f0ae', text: '#d8e6ea', dim: '#7f939b' };
export const F = { title: Enum.Font.Arcade, body: Enum.Font.Code };

const screen = new Instance('ScreenGui');
screen.Name = 'Ironcrawl';
screen.ResetOnSpawn = false;
screen.IgnoreGuiInset = true;
screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
screen.Parent = Players.LocalPlayer.WaitForChild('PlayerGui');
/** Everything is laid out for at least 1150 x 560; a smaller screen (a phone) gets it all shrunk to fit, a bigger one grown. */
export const root = new Instance('Frame');
root.BackgroundTransparency = 1;
root.BorderSizePixel = 0;
root.Parent = screen;
const zoom = new Instance('UIScale');
zoom.Parent = root;
/** The room there is, in the units things are laid out in. */
export const room = (): Vector2 => {
	const v = Workspace.CurrentCamera ? Workspace.CurrentCamera.ViewportSize : new Vector2(1280, 720);
	return new Vector2(v.X / zoom.Scale, v.Y / zoom.Scale);
};
{
	const cam = Workspace.CurrentCamera!;
	const fit = (): void => {
		const v = cam.ViewportSize, up = math.min(v.X / 1280, v.Y / 720);
		const k = up > 1 ? math.min(2.4, 1 + (up - 1) * 0.75) : math.clamp(math.min(v.X / 1150, v.Y / 560), 0.4, 1);
		zoom.Scale = k;
		root.Size = UDim2.fromScale(1 / k, 1 / k);
	};
	cam.GetPropertyChangedSignal('ViewportSize').Connect(fit);
	fit();
}

export function box(parent: Instance | undefined, pos: UDim2, size: UDim2, color = C.panel, see = 0): Frame {
	const f = new Instance('Frame');
	f.Position = pos;
	f.Size = size;
	f.BackgroundColor3 = hex(color);
	f.BackgroundTransparency = see;
	f.BorderSizePixel = 0;
	f.Parent = parent;
	return f;
}
export function edge(f: GuiObject, color = C.edge, w = 2): UIStroke {
	const s = new Instance('UIStroke');
	s.Color = hex(color);
	s.Thickness = w;
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border;
	s.Parent = f;
	return s;
}
function words(t: TextLabel | TextButton, text: string, size: number, color: string, title: boolean): void {
	t.Text = text;
	t.TextSize = size;
	t.TextColor3 = hex(color);
	t.Font = title ? F.title : F.body;
	t.TextXAlignment = Enum.TextXAlignment.Left;
	t.TextYAlignment = Enum.TextYAlignment.Center;
	t.BorderSizePixel = 0;
}
export function label(parent: Instance, text: string, pos: UDim2, size: UDim2, px = 14, color = C.text, title = false): TextLabel {
	const t = new Instance('TextLabel');
	t.BackgroundTransparency = 1;
	t.Position = pos;
	t.Size = size;
	words(t, text, px, color, title);
	t.Parent = parent;
	return t;
}
export function button(parent: Instance, text: string, pos: UDim2, size: UDim2, go: () => void, color = C.cyan, px = 13): TextButton {
	const t = new Instance('TextButton');
	t.BackgroundColor3 = hex('#16242e');
	t.AutoButtonColor = true;
	t.Position = pos;
	t.Size = size;
	words(t, text, px, color, false);
	t.TextXAlignment = Enum.TextXAlignment.Center;
	t.TextWrapped = true;
	edge(t, color, 1);
	t.Activated.Connect(go);
	t.Parent = parent;
	return t;
}
export interface Bar {
	f: Frame;
	set: (k: number, text?: string) => void;
}
export function bar(parent: Instance, pos: UDim2, size: UDim2, color: string, name: string): Bar {
	const f = box(parent, pos, size, '#05080a', 0.15);
	const fill = box(f, new UDim2(), UDim2.fromScale(1, 1), color);
	const t = label(f, name, UDim2.fromOffset(6, 0), new UDim2(1, -10, 1, 0), 12, '#ffffff');
	t.TextStrokeTransparency = 0.4;
	t.ZIndex = 2;
	return {
		f,
		set: (k, text) => {
			fill.Size = UDim2.fromScale(math.clamp(k, 0, 1), 1);
			t.Text = text ?? name;
		},
	};
}
/** A scrolling column. */
export function scroll(parent: Instance, pos: UDim2, size: UDim2, gap = 6): ScrollingFrame {
	const s = new Instance('ScrollingFrame');
	s.Position = pos;
	s.Size = size;
	s.BackgroundTransparency = 1;
	s.BorderSizePixel = 0;
	s.ScrollBarThickness = 6;
	s.ScrollBarImageColor3 = hex(C.cyan);
	s.CanvasSize = new UDim2();
	s.AutomaticCanvasSize = Enum.AutomaticSize.Y;
	const l = new Instance('UIListLayout');
	l.Padding = new UDim(0, gap);
	l.SortOrder = Enum.SortOrder.LayoutOrder;
	l.Parent = s;
	s.Parent = parent;
	return s;
}
export function clearKids(f: Instance): void {
	for (const k of f.GetChildren()) if (k.IsA('GuiObject')) k.Destroy();
}
export const U = (x: number, y: number): UDim2 => UDim2.fromOffset(x, y);

/** A thin line between two points of a frame (pixels). */
export function stroke(f: Frame, x0: number, y0: number, x1: number, y1: number, w: number): void {
	const dx = x1 - x0, dy = y1 - y0;
	f.AnchorPoint = new Vector2(0.5, 0.5);
	f.Position = U((x0 + x1) / 2, (y0 + y1) / 2);
	f.Size = U(math.sqrt(dx * dx + dy * dy) + w * 0.5, w);
	f.Rotation = math.deg(math.atan2(dy, dx));
}
