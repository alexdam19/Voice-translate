import { Players } from '@rbxts/services';
import { hex } from '../shared/play/make';

/** The look of every screen: dark glass, cyan edges, amber for what matters, square corners and a pixel face. */
export const C = { bg: '#0a0f14', panel: '#101820', edge: '#2a6f7f', cyan: '#40d0e8', amber: '#ffab40', red: '#ff5252', green: '#69f0ae', text: '#d8e6ea', dim: '#7f939b' };
export const F = { title: Enum.Font.Arcade, body: Enum.Font.Code };

export const root = new Instance('ScreenGui');
root.Name = 'Ironcrawl';
root.ResetOnSpawn = false;
root.IgnoreGuiInset = true;
root.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
root.Parent = Players.LocalPlayer.WaitForChild('PlayerGui');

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
