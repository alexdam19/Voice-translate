/**
 * Converts the browser game's simulation (../src/game and ../src/shared) into TypeScript roblox-ts can compile, in
 * src/shared/sim. The browser game stays the one source: change it there and run this again.
 *
 *   node tools/port.mjs           the game
 *   node tools/port.mjs --tests   the game and its tests (into src/shared/tests)
 *
 * It works from the type checker, not from text, because the same code means different things on different types
 * (`x.length` on a string, an array and a Float32Array). What it changes:
 *
 *  - what roblox-ts refuses: `null`, getters, `typeof`, regular expressions, `for in`, `==`;
 *  - what Roblox hasn't got: `.length`, splice, slice, Object.keys, Math.hypot... (see src/shared/compat/js.ts);
 *  - what compiles but means something else in Luau: `%` and `>>` on negative numbers, `| 0`, Math.round, sort;
 *  - typed arrays, which become buffers;
 *  - circular imports, which `require` can't do: enough of them become links (src/shared/compat/link.ts).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { PATCHES, SKIP, SKIP_TESTS } from './patches.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROBLOX = path.resolve(HERE, '..');
const ROOT = path.resolve(ROBLOX, '..');
const SRC = path.join(ROOT, 'src');
const TESTS = path.join(ROOT, 'tests');
const SIM = path.join(ROBLOX, 'src/shared/sim');
const OUT_TESTS = path.join(ROBLOX, 'src/shared/tests');
const withTests = process.argv.includes('--tests');

const problems = [];

/* ---------------------------------------------------------------- */
/* The program                                                       */
/* ---------------------------------------------------------------- */

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []));
const rel = (f) => path.relative(SRC, f).split(path.sep).join('/');

function patched(file, text) {
  for (const [find, put] of PATCHES[rel(file)] ?? []) {
    const n = text.split(find).length - 1;
    if (n !== 1) problems.push(`${rel(file)}: a patch matches ${n} times (it has to be once): ${String(find).slice(0, 70)}`);
    text = text.replace(find, () => put);
  }
  return text;
}

const options = {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], strict: true, noEmit: true, skipLibCheck: true,
};
const host = ts.createCompilerHost(options);
const readFile = host.readFile.bind(host);
const texts = new Map();
host.readFile = (f) => {
  if (!f.startsWith(SRC)) return readFile(f);
  if (!texts.has(f)) texts.set(f, patched(f, readFile(f)));
  return texts.get(f);
};
host.getSourceFile = (f, lang) => {
  const text = host.readFile(f);
  return text === undefined ? undefined : ts.createSourceFile(f, text, lang, true);
};

const gameFiles = walk(path.join(SRC, 'game')).filter((f) => !SKIP.includes(rel(f)));
const testFiles = withTests ? fs.readdirSync(TESTS).filter((f) => f.endsWith('.ts') && !SKIP_TESTS.includes(f)).map((f) => path.join(TESTS, f)) : [];
const program = ts.createProgram([...gameFiles, ...testFiles], options, host);
const checker = program.getTypeChecker();
// The game, everything in src/shared it reaches, and the tests.
const files = program.getSourceFiles().filter((s) => (s.fileName.startsWith(SRC) && !SKIP.includes(rel(s.fileName))) || testFiles.includes(s.fileName));

/* ---------------------------------------------------------------- */
/* Types                                                             */
/* ---------------------------------------------------------------- */

const typeOf = (n) => checker.getTypeAtLocation(n);
const parts = (t) => (t.isUnion() ? t.types : [t]);
const NULLISH = ts.TypeFlags.Null | ts.TypeFlags.Undefined | ts.TypeFlags.Void;
const solid = (t) => parts(checker.getBaseConstraintOfType(t) ?? t).filter((p) => !(p.flags & NULLISH));
const all = (n, f) => {
  const ps = solid(typeOf(n));
  return ps.length > 0 && ps.every(f);
};
const symName = (t) => t.getSymbol()?.getName();
const isArrayT = (t) => checker.isArrayType(t) || checker.isTupleType(t);
const isArray = (n) => all(n, isArrayT);
const isStringT = (t) => !!(t.flags & ts.TypeFlags.StringLike) || (t.isIntersection() && t.types.some(isStringT));
const isString = (n) => all(n, isStringT);
const isMapSet = (n) => all(n, (t) => ['Map', 'Set', 'ReadonlyMap', 'ReadonlySet', 'WeakMap', 'WeakSet'].includes(symName(t)));
const isMap = (n) => all(n, (t) => ['Map', 'ReadonlyMap'].includes(symName(t)));
const isRegex = (n) => all(n, (t) => symName(t) === 'RegExp');
/** Typed arrays: the buffer accessor and bytes per element. */
const TYPED = {
  Uint8Array: ['u8', 1], Int8Array: ['i8', 1], Uint8ClampedArray: ['u8', 1], Uint16Array: ['u16', 2], Int16Array: ['i16', 2],
  Uint32Array: ['u32', 4], Int32Array: ['i32', 4], Float32Array: ['f32', 4], Float64Array: ['f64', 8],
};
const typed = (n) => {
  const ps = solid(typeOf(n));
  return ps.length === 1 ? TYPED[symName(ps[0])] : undefined;
};
const hasStringIndex = (t) => !!checker.getIndexInfoOfType(t, ts.IndexKind.String);

/* ---------------------------------------------------------------- */
/* Circular imports                                                  */
/* ---------------------------------------------------------------- */

const isTypePos = (id) => {
  for (let n = id.parent; n; n = n.parent) {
    if (ts.isTypeNode(n) && !ts.isExpressionWithTypeArguments(n)) return true;
    if (ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return true;
    if (ts.isStatement(n) || ts.isExpression(n)) return false;
  }
  return false;
};
/** Does this run while the module loads (not inside a function that's called later)? */
const isEager = (node) => {
  for (let n = node; n.parent; n = n.parent) {
    const p = n.parent;
    if (ts.isFunctionLike(p) && !(ts.isParenthesizedExpression(p.parent) && ts.isCallExpression(p.parent.parent) && p.parent.parent.expression === p.parent)) return false;
    if (ts.isPropertyDeclaration(p) && !ts.getModifiers(p)?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword)) return false;
  }
  return true;
};

const target = (sf, spec) => {
  const r = ts.resolveModuleName(spec, sf.fileName, options, host).resolvedModule;
  return r && program.getSourceFile(r.resolvedFileName);
};

/** file -> { local name -> { from, name } } for imports used as values, and the edges between files. */
const imports = new Map();
const edges = [];
for (const sf of files) {
  const names = new Map();
  const deps = new Map();
  imports.set(sf, names);
  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) && st.moduleSpecifier && !st.isTypeOnly) {
      const to = target(sf, st.moduleSpecifier.text);
      if (to) deps.set(to, true);
    }
    if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly) continue;
    const to = target(sf, st.moduleSpecifier.text);
    const nb = st.importClause.namedBindings;
    if (!to || !nb || !ts.isNamedImports(nb)) continue;
    for (const e of nb.elements) if (!e.isTypeOnly) names.set(e.name.text, { to, name: (e.propertyName ?? e.name).text, used: false, symbol: checker.getSymbolAtLocation(e.name) });
  }
  const visit = (n) => {
    if (ts.isImportDeclaration(n)) return;
    if (ts.isIdentifier(n) && names.has(n.text) && !isTypePos(n)) {
      const im = names.get(n.text);
      const sym = ts.isShorthandPropertyAssignment(n.parent) ? checker.getShorthandAssignmentValueSymbol(n.parent) : checker.getSymbolAtLocation(n);
      if (sym === im.symbol) {
        im.used = true;
        deps.set(im.to, (deps.get(im.to) ?? false) || isEager(n));
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  for (const [to, eager] of deps) if (files.includes(to) && to !== sf) edges.push({ from: sf, to, eager });
}
/** Keeps every import it can without closing a circle, the ones needed at load time first. The rest are links. */
const kept = new Map(files.map((f) => [f, new Set()]));
const reaches = (a, b, seen = new Set()) => a === b || [...kept.get(a)].some((n) => !seen.has(n) && (seen.add(n), reaches(n, b, seen)));
const linked = new Map(files.map((f) => [f, new Set()]));
for (const e of [...edges].sort((a, b) => Number(b.eager) - Number(a.eager))) {
  if (!reaches(e.to, e.from)) kept.get(e.from).add(e.to);
  else {
    linked.get(e.from).add(e.to);
    if (e.eager) problems.push(`${rel(e.from.fileName)} needs ${rel(e.to.fileName)} while loading, in a circle`);
  }
}

/* ---------------------------------------------------------------- */
/* Converting                                                        */
/* ---------------------------------------------------------------- */

const MATH = { abs: 1, ceil: 1, floor: 1, sqrt: 1, sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1, atan2: 1, exp: 1, log: 1, log10: 1, sign: 1, min: 1, max: 1, pow: 1, tanh: 1, sinh: 1, cosh: 1 };
const MATH_COMPAT = { random: 1, round: 1, trunc: 1, imul: 1 };
const MATH_CONST = { PI: 'math.pi', SQRT2: 'math.sqrt(2)', E: 'math.exp(1)', LN2: 'math.log(2)' };
const ARRAY_OK = new Set(['push', 'pop', 'shift', 'unshift', 'map', 'filter', 'find', 'findIndex', 'some', 'every', 'includes', 'indexOf', 'forEach', 'reduce', 'join']);
const PREDICATE = new Set(['filter', 'some', 'every', 'find', 'findIndex']);
const ARRAY_COMPAT = { flatMap: 'flatMap', slice: 'slice', splice: 'splice', sort: 'sort', reverse: 'reverse', fill: 'fill' };
const STRING_COMPAT = { slice: 'strSlice', includes: 'strHas', startsWith: 'startsWith', endsWith: 'endsWith', trim: 'trim' };
const STRING_OK = { toLowerCase: 'lower', toUpperCase: 'upper', split: 'split', repeat: 'rep' };
/** Names a local can't have in Luau. */
const LUAU = new Set(['pairs', 'ipairs', 'pcall', 'unpack', 'setmetatable', 'getmetatable', 'rawget', 'rawset', 'rawequal', 'rawlen', 'require', 'tostring', 'tonumber', 'typeof', 'assert', 'utf8', 'bit32', 'coroutine', 'os', 'debug', 'self', 'next', 'type', 'table', 'string', 'math', 'error', 'print', 'select', 'script', 'game', 'workspace', 'task', 'buffer', 'end', 'repeat', 'until', 'local', 'nil', 'not', 'and', 'or', 'then', 'elseif']);
const SHIFTS = ts.SyntaxKind.GreaterThanGreaterThanToken;

function convert(sf) {
  const src = sf.text;
  const isTest = testFiles.includes(sf.fileName);
  const uses = new Set(); // compat names to import
  const links = new Map(); // file -> local name
  const names = imports.get(sf);
  const at = (n) => {
    const p = sf.getLineAndCharacterOfPosition(n.getStart(sf));
    return `${path.relative(ROOT, sf.fileName)}:${p.line + 1}`;
  };
  const bad = (n, why) => void problems.push(`${at(n)}: ${why}: ${n.getText(sf).slice(0, 80).replace(/\s+/g, ' ')}`);
  const js = (name) => {
    uses.add(name);
    return name;
  };
  const linkName = (to) => {
    if (!links.has(to)) links.set(to, `${path.basename(to.fileName, '.ts')}_`);
    return links.get(to);
  };

  /** The node's own text, with its children converted. */
  function plain(n) {
    let out = '';
    let p = n.getStart(sf);
    ts.forEachChild(n, (c) => {
      const s = c.getStart(sf);
      if (s < p) return; // JSDoc and the like
      out += src.slice(p, s) + emit(c);
      p = c.end;
    });
    return out + src.slice(p, n.end);
  }
  const simple = (n) => ts.isIdentifier(n) || ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isCallExpression(n) || ts.isParenthesizedExpression(n) || n.kind === ts.SyntaxKind.ThisKeyword;
  const wrap = (n) => (simple(n) ? emit(n) : `(${emit(n)})`);
  const args = (n) => n.arguments.map(emit).join(', ');
  const spreadOnly = (n) => n.arguments.length === 1 && ts.isSpreadElement(n.arguments[0]);
  /** f(receiver, ...args), minding `receiver?.method()`. */
  function helper(n, name, extra = args(n)) {
    const r = n.expression.expression;
    const call = (x) => `${js(name)}(${x}${extra ? `, ${extra}` : ''})`;
    if (!n.expression.questionDotToken) return call(emit(r));
    if (!ts.isIdentifier(r) && !ts.isPropertyAccessExpression(r)) bad(n, 'optional call on something that is worked out twice');
    return `(${emit(r)} === undefined ? undefined : ${call(emit(r))})`;
  }
  /** Where an element of a typed array is: bytes from the start. */
  const offset = (i, size) => {
    if (size === 1) return emit(i);
    if (ts.isNumericLiteral(i)) return String(Number(i.text) * size);
    return `${ts.isBinaryExpression(i) || ts.isConditionalExpression(i) ? `(${emit(i)})` : emit(i)} * ${size}`;
  };

  function binary(n) {
    const K = ts.SyntaxKind;
    const op = n.operatorToken.kind;
    const L = n.left, R = n.right;
    if (op === K.EqualsEqualsToken) return `${emit(L)} === ${emit(R)}`;
    if (op === K.ExclamationEqualsToken) return `${emit(L)} !== ${emit(R)}`;
    // `list[i] ?? 0`: off the end is undefined in JS, an error in a buffer.
    const over = op === K.QuestionQuestionToken && ts.isElementAccessExpression(L) && typed(L.expression);
    if (over) {
      const i = emit(L.argumentExpression);
      return `(${i} >= 0 && (${i}) * ${over[1]} < buffer.len(${emit(L.expression)}) ? ${emit(L)} : ${emit(R)})`;
    }
    if (op === K.InKeyword) return `(${emit(R)} as never as Record<string, unknown>)[${emit(L)}] !== undefined`;
    // Luau's `%` takes the sign of the divisor; fmod takes the dividend's, as JS does.
    if (op === K.PercentToken) return `math.fmod(${emit(L)}, ${emit(R)})`;
    if (op === K.PercentEqualsToken) return `${emit(L)} = math.fmod(${emit(L)}, ${emit(R)})`;
    // bit32 is unsigned: a shift right of a negative has to be a floor division.
    if (op === SHIFTS) {
      if (ts.isNumericLiteral(R)) return `${wrap(L)}.idiv(${2 ** Number(R.text)})`;
      return `${wrap(L)}.idiv(2 ** ${wrap(R)})`;
    }
    if (op === K.BarToken && ts.isNumericLiteral(R) && R.text === '0') return `${js('i32')}(${emit(L)})`;
    if (op === K.EqualsToken && L.getText(sf) === 'Math.random') return `${js('setRandom')}(${emit(R)})`;
    if (op === K.TildeToken) bad(n, 'signed bitwise not');
    const assigns = op >= K.FirstAssignment && op <= K.LastAssignment;
    if (assigns && ts.isPropertyAccessExpression(L) && L.name.text === 'length' && isArray(L.expression)) return `${js('truncate')}(${emit(L.expression)}, ${emit(R)})`;
    const ta = assigns && ts.isElementAccessExpression(L) && typed(L.expression);
    if (ta) {
      const [k, size] = ta;
      const a = emit(L.expression), i = offset(L.argumentExpression, size);
      if (!statementLike(n)) bad(n, 'a typed array write used as a value');
      if (op === K.EqualsToken) return `buffer.write${k}(${a}, ${i}, ${emit(R)})`;
      const sym = n.operatorToken.getText(sf).slice(0, -1);
      return `buffer.write${k}(${a}, ${i}, buffer.read${k}(${a}, ${i}) ${sym} ${wrap(R)})`;
    }
    return plain(n);
  }
  const statementLike = (n) => {
    const p = n.parent;
    return ts.isExpressionStatement(p) || (ts.isForStatement(p) && p.condition !== n) || (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.CommaToken && statementLike(p));
  };

  /** Array callbacks have to answer true or false: Luau's `if x == true` isn't JS's truthiness. */
  function predicate(f) {
    if (ts.isIdentifier(f) && f.text === 'Boolean') return '(v) => !!v';
    if (!ts.isArrowFunction(f)) return emit(f);
    const loose = (e) => !parts(typeOf(e)).every((t) => t.flags & (ts.TypeFlags.BooleanLike | ts.TypeFlags.Undefined));
    if (!ts.isBlock(f.body)) {
      if (!loose(f.body)) return emit(f);
      return `${src.slice(f.getStart(sf), f.parameters.pos)}${f.parameters.map(emit).join(', ')}${src.slice(f.parameters.end, f.type ? f.type.getStart(sf) : f.equalsGreaterThanToken.getStart(sf))}${f.type ? `${emit(f.type)} ` : ''}=> !!(${emit(f.body)})`;
    }
    const visit = (n) => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isReturnStatement(n) && n.expression && loose(n.expression)) bad(n, 'a test that returns something other than true or false');
      ts.forEachChild(n, visit);
    };
    visit(f.body);
    return emit(f);
  }

  function call(n) {
    const f = n.expression;
    if (ts.isIdentifier(f)) {
      if (f.text === 'String') return `tostring(${args(n)})`;
      if (f.text === 'Number') return `${js('num')}(${args(n)})`;
      if (f.text === 'Boolean') return `!!(${args(n)})`;
      if (['parseFloat', 'setTimeout'].includes(f.text)) return `${js(f.text)}(${args(n)})`;
      if (['toBase64', 'fromBase64'].includes(f.text)) return `${js(f.text)}(${args(n)})`;
      return plain(n);
    }
    if (!ts.isPropertyAccessExpression(f)) return plain(n);
    const r = f.expression, m = f.name.text;
    if (m === 'mockImplementation' && r.getText(sf) === "vi.spyOn(Math, 'random')") return `spyRandom(${args(n)})`;
    const q = f.questionDotToken ? '?.' : '.';
    if (ts.isIdentifier(r)) {
      if (r.text === 'JSON') {
        const x = n.arguments[0];
        if (m === 'parse' && ts.isCallExpression(x) && x.expression.getText(sf) === 'JSON.stringify') return `${js('viaJson')}(${args(x)})`;
        bad(n, 'JSON');
      }
      if (r.text === 'Math') {
        if (spreadOnly(n) && (m === 'max' || m === 'min')) return `${js(m === 'max' ? 'maxOf' : 'minOf')}(${emit(n.arguments[0].expression)})`;
        if (m === 'hypot') return `${js('hypot')}(${args(n)})`;
        if (MATH_COMPAT[m]) return `${js(m)}(${args(n)})`;
        if (MATH[m]) return `math.${m}(${args(n)})`;
        bad(n, 'Math');
      }
      if (r.text === 'Object') {
        // `x ?? {}`: the helpers take undefined.
        const a0 = n.arguments[0] && unparen(n.arguments[0]);
        if (['keys', 'values', 'entries'].includes(m) && ts.isBinaryExpression(a0) && a0.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken && a0.right.getText(sf) === '{}') return `${js(m)}(${emit(a0.left)})`;
        if (['keys', 'values', 'entries', 'fromEntries', 'assign'].includes(m)) return `${js(m)}(${args(n)})`;
        if (m === 'freeze') return args(n);
        bad(n, 'Object');
      }
      if (r.text === 'Number') {
        if (m === 'isNaN') return `(${emit(n.arguments[0])} !== ${emit(n.arguments[0])})`;
        if (m === 'isInteger') return `(${wrap(n.arguments[0])} % 1 === 0)`;
        if (m === 'isFinite') return `${js('isFinite')}(${args(n)})`;
        bad(n, 'Number');
      }
      if (r.text === 'Date' && m === 'now') return `${js('dateNow')}()`;
      if (r.text === 'performance' && m === 'now') return '(os.clock() * 1000)';
      if (r.text === 'console') return `print(${args(n)})`;
      if (r.text === 'Array') {
        if (m === 'isArray') return `typeIs(${args(n)}, 'table')`;
        if (m === 'from') {
          const o = n.arguments[0];
          const len = ts.isObjectLiteralExpression(o) && o.properties.length === 1 && o.properties[0].name?.getText(sf) === 'length' && o.properties[0];
          if (len && n.arguments[1]) return `${js('times')}(${emit(len.initializer)}, ${emit(n.arguments[1])})`;
          const ta = typed(o);
          if (ta && !n.arguments[1]) return `${js('bufferList')}(${emit(o)}, '${ta[0]}', ${ta[1]})`;
          if (!len) return n.arguments[1] ? `[...${wrap(o)}].map(${emit(n.arguments[1])})` : `[...${wrap(o)}]`;
        }
        bad(n, 'Array');
      }
    }
    // Regular expressions, from either side.
    if (isRegex(r)) return plain(n);
    if (isString(r)) {
      if (n.arguments[0] && isRegex(n.arguments[0])) {
        if (m === 'replace') return `${emit(n.arguments[0])}.replace(${emit(r)}, ${emit(n.arguments[1])})`;
        if (m === 'match') return `${emit(n.arguments[0])}.exec(${emit(r)})`;
        bad(n, 'a regular expression in a string method');
      }
      if (m === 'replace') return helper(n, 'strReplace');
      if (m === 'toString') return emit(r);
      if (m === 'charCodeAt') return `(${wrap(r)}.byte(${n.arguments.length ? `(${emit(n.arguments[0])}) + 1` : '1'})[0] as number)`;
      if (m === 'charAt') return `${wrap(r)}.sub((${emit(n.arguments[0])}) + 1, (${emit(n.arguments[0])}) + 1)`;
      if (STRING_COMPAT[m]) return helper(n, STRING_COMPAT[m]);
      if (STRING_OK[m]) return `${wrap(r)}${q}${STRING_OK[m]}(${args(n)})`;
      bad(n, 'a string method');
    }
    const ta = typed(r);
    if (ta) {
      if (m === 'fill') {
        const by = { u8: 'fillU8', i32: 'fillI32', u32: 'fillI32', f64: 'fillF64' }[ta[0]];
        if (!by) bad(n, 'filling this kind of typed array');
        return helper(n, by);
      }
      bad(n, 'a typed array method');
    }
    if (isArray(r)) {
      if (m === 'map' && holey(n) && ts.isNewExpression(n.parent) && n.parent.expression.getText(sf) === 'Set') return `${wrap(r)}.mapFiltered(${args(n)})`;
      // `undefined` in the middle of a Luau array breaks it, so gaps are dropped as it's made.
      if (m === 'filter' && holey(r)) {
        const bare = unparen(r);
        const mapped = ts.isCallExpression(bare) && ts.isPropertyAccessExpression(bare.expression) && bare.expression.name.text === 'map';
        if (mapped && dropsGaps(n.arguments[0])) return `${wrap(bare.expression.expression)}.mapFiltered(${bare.arguments.map(emit).join(', ')})`;
        if (ts.isArrayLiteralExpression(bare) && !bare.elements.some(ts.isSpreadElement)) return `${js('present')}(${bare.elements.map(emit).join(', ')}).filter(${predicate(n.arguments[0])})`;
      }
      if (m === 'fill' && ts.isNewExpression(r) && r.expression.getText(sf) === 'Array') return `${js('filled')}${r.typeArguments ? `<${r.typeArguments.map(emit).join(', ')}>` : ''}(${args(r)}, ${args(n)})`;
      if (m === 'push' && n.arguments.some(ts.isSpreadElement)) {
        if (spreadOnly(n)) return `${js('pushAll')}(${emit(r)}, ${asArray(n.arguments[0].expression)})`;
        return `${js('pushAll')}(${emit(r)}, [${args(n)}])`;
      }
      if (m === 'sort' && !n.arguments.length) return `${wrap(r)}.sort()`;
      if (ARRAY_COMPAT[m]) return helper(n, ARRAY_COMPAT[m]);
      if (PREDICATE.has(m)) return `${wrap(r)}${q}${m}(${predicate(n.arguments[0])})`;
      if (!ARRAY_OK.has(m)) bad(n, 'an array method');
      return plain(n);
    }
    if (isMapSet(r) && ['keys', 'values', 'entries'].includes(m)) {
      if (!isMap(r)) return `[...${wrap(r)}]`;
      return m === 'entries' ? `[...${wrap(r)}]` : helper(n, m === 'keys' ? 'mapKeys' : 'mapValues');
    }
    if (all(r, (t) => t.flags & ts.TypeFlags.NumberLike)) {
      if (m === 'toFixed') return helper(n, 'toFixed');
      if (m === 'toString') return `tostring(${emit(r)})`;
      if (m === 'toLocaleString') return helper(n, 'grouped', '');
      bad(n, 'a number method');
    }
    return plain(n);
  }
  const nullable = (t) => parts(t).some((p) => p.flags & NULLISH);
  const holey = (a) => solid(typeOf(a)).some((t) => checker.isArrayType(t) && checker.getTypeArguments(t).some(nullable));
  const unparen = (e) => (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) ? unparen(e.expression) : e);
  /** Boolean, or (x) => !!x. */
  const dropsGaps = (f) => (ts.isIdentifier(f) && f.text === 'Boolean') || (ts.isArrowFunction(f) && f.parameters.length === 1 && f.body.getText(sf) === `!!${f.parameters[0].name.getText(sf)}`);
  const asArray = (e) => (isArray(e) ? emit(e) : `[...${wrap(e)}]`);

  function property(n) {
    const r = n.expression, m = n.name.text;
    const q = n.questionDotToken ? '?.' : '.';
    if (ts.isIdentifier(r)) {
      if (r.text === 'Math') {
        if (MATH_CONST[m]) return MATH_CONST[m];
        return MATH[m] ? `math.${m}` : js(m);
      }
      if (r.text === 'Number') {
        if (m === 'MAX_SAFE_INTEGER') return '9007199254740991';
        bad(n, 'Number');
      }
    }
    if (m === 'length') {
      const ta = typed(r);
      if (ta) return ta[1] === 1 ? `buffer.len(${emit(r)})` : `(buffer.len(${emit(r)}) / ${ta[1]})`;
      if (isArray(r) || isString(r)) return `${wrap(r)}${q}size()`;
    }
    if (m === 'size' && isMapSet(r)) return `${wrap(r)}${q}size()`;
    const sym = checker.getSymbolAtLocation(n.name);
    if (sym && sym.flags & ts.SymbolFlags.GetAccessor && !sym.declarations?.[0].getSourceFile().isDeclarationFile) return `${plain(n)}()`;
    return plain(n);
  }

  /** The key a property is written under, if it can be known here. */
  const keyText = (p) => {
    if (!p.name || ts.isComputedPropertyName(p.name)) return undefined;
    return ts.isIdentifier(p.name) ? `'${p.name.text}'` : p.name.getText(sf);
  };
  function object(n) {
    const t = checker.getContextualType(n);
    const own = typeOf(n);
    // Records the game may walk with Object.keys: they have an index signature, or are a plain module-level table.
    const decl = n.parent && ts.isVariableDeclaration(n.parent) && ts.isSourceFile(n.parent.parent.parent.parent);
    const record = t && solid(t).some(hasStringIndex);
    if (!n.properties.length) return record ? `${js('tracked')}({})` : '{}';
    if (!(record && decl) && !decl) return plain(n);
    const ks = n.properties.map(keyText);
    if (ks.length < 2 || ks.some((k) => k === undefined) || own.getCallSignatures().length) return plain(n);
    return `${js('ordered')}(${plain(n)}, [${ks.join(', ')}])`;
  }

  const isLocal = (n) => {
    const s = ts.isShorthandPropertyAssignment(n.parent) ? checker.getShorthandAssignmentValueSymbol(n.parent) : checker.getSymbolAtLocation(n);
    return !!s && !!(s.flags & (ts.SymbolFlags.Variable | ts.SymbolFlags.Function)) && s.declarations?.[0].getSourceFile() === sf;
  };
  function identifier(n) {
    const p = n.parent;
    const isName = (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || (ts.isBindingElement(p) && p.propertyName === n) ||
      ((ts.isPropertySignature(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p) || ts.isMethodSignature(p) || ts.isGetAccessor(p) || ts.isParameter(p) || ts.isVariableDeclaration(p) || ts.isFunctionDeclaration(p)) && p.name === n) || ts.isQualifiedName(p);
    const declares = p.name === n && (ts.isParameter(p) || ts.isVariableDeclaration(p) || ts.isFunctionDeclaration(p));
    if (LUAU.has(n.text) && (ts.isImportSpecifier(p) || (names.has(n.text) && !isName && checker.getSymbolAtLocation(n) === names.get(n.text).symbol))) return `${n.text}_`;
    if (isName && !(declares && LUAU.has(n.text) && !isTypePos(n))) return n.text;
    if (LUAU.has(n.text) && isLocal(n)) return ts.isShorthandPropertyAssignment(p) ? `${n.text}: ${n.text}_` : `${n.text}_`;
    if (n.text === 'Infinity') return 'math.huge';
    if (n.text === 'NaN') return '(0 / 0)';
    if (n.text === 'String' && !isTypePos(n)) return 'tostring';
    if (n.text === 'Number' && !isTypePos(n)) return js('num');
    const im = names.get(n.text);
    if (im && linked.get(sf).has(im.to) && !isTypePos(n)) {
      const short = ts.isShorthandPropertyAssignment(p);
      const sym = short ? checker.getShorthandAssignmentValueSymbol(p) : checker.getSymbolAtLocation(n);
      if (sym === im.symbol) return `${short ? `${n.text}: ` : ''}${linkName(im.to)}.${im.name}`;
    }
    return n.text;
  }

  function importOf(n) {
    const spec = n.moduleSpecifier;
    if (spec && spec.text === 'vitest') return plain(n).replace(/\bvi\b/, 'spyRandom').replace(spec.getText(sf), "'./vitest'");
    const to = spec && target(sf, spec.text);
    if (isTest && to) {
      const s = plain(n);
      return s.replace("'../src/", "'../sim/").replace('.test\'', "_test'");
    }
    if (!to || !linked.get(sf).has(to) || !ts.isImportDeclaration(n)) return plain(n);
    // A linked module: its types by name as before, its values through the link.
    const els = n.importClause.namedBindings.elements;
    const types = els.filter((e) => n.importClause.isTypeOnly || e.isTypeOnly || !names.get(e.name.text)?.used || typeAlso(e));
    const out = types.length ? `import type { ${types.map((e) => (e.propertyName ? `${e.propertyName.text} as ${e.name.text}` : e.name.text)).join(', ')} } from ${spec.getText(sf)};` : '';
    return out;
  }
  /** Is an import used as a type as well (a class)? */
  const typeAlso = (e) => {
    let s = checker.getSymbolAtLocation(e.name);
    if (s && s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
    return !!s && !!(s.flags & (ts.SymbolFlags.Class | ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias));
  };

  /**
   * roblox-ts turns a plain counting loop into Luau's `for i = a, b`, and gets two kinds wrong (3.0.0): it drops the
   * sum in `i + 1 < n`, and it reads `list.length` once even if the loop changes the list. `&& true` stops it.
   */
  function needsCheck(n) {
    const v = n.initializer && ts.isVariableDeclarationList(n.initializer) && n.initializer.declarations[0].name.getText(sf);
    const c = n.condition;
    if (!v || !ts.isBinaryExpression(c)) return false;
    for (const side of [c.left, c.right]) if (!ts.isIdentifier(side) && new RegExp(`\\b${v}\\b`).test(side.getText(sf))) return true;
    const lists = [];
    const find = (x) => {
      if (ts.isPropertyAccessExpression(x) && x.name.text === 'length' && isArray(x.expression)) lists.push(x.expression);
      ts.forEachChild(x, find);
    };
    find(c);
    return lists.some((l) => {
      const name = l.getText(sf);
      const shared = !ts.isIdentifier(l);
      let hit = false;
      const look = (x) => {
        if (hit) return;
        if (ts.isCallExpression(x)) {
          const f = x.expression;
          if (ts.isPropertyAccessExpression(f) && f.expression.getText(sf) === name) hit = ['push', 'pop', 'splice', 'shift', 'unshift'].includes(f.name.text);
          else if (x.arguments.some((q) => q.getText(sf) === name)) hit = true;
          // Something reached through an object could be changed by whatever is called.
          else if (shared && !/^(Math|String|Number)\b/.test(f.getText(sf)) && !(ts.isPropertyAccessExpression(f) && (isArray(f.expression) || isString(f.expression) || isMapSet(f.expression)))) hit = true;
        }
        if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.EqualsToken && x.left.getText(sf).startsWith(name)) hit = !ts.isElementAccessExpression(x.left);
        ts.forEachChild(x, look);
      };
      look(n.statement);
      return hit;
    });
  }

  function emit(n) {
    const K = ts.SyntaxKind;
    switch (n.kind) {
      case K.NullKeyword: return 'undefined';
      case K.Identifier: return identifier(n);
      case K.BinaryExpression: return binary(n);
      case K.CallExpression: {
        const s = call(n);
        if (isArray(n) && holey(n) && !/mapFiltered|^present\(/.test(s) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name.text === 'filter')) bad(n, 'an array with gaps');
        return s;
      }
      case K.ArrayLiteralExpression:
        if (n.elements.length > 1 && n.elements.slice(0, -1).some((e) => !ts.isSpreadElement(e) && nullable(typeOf(e))) && !(ts.isPropertyAccessExpression(n.parent) || ts.isParenthesizedExpression(n.parent) || ts.isAsExpression(n.parent))) bad(n, 'an array with gaps');
        return plain(n);
      case K.PropertyAccessExpression: return property(n);
      case K.ObjectLiteralExpression: return object(n);
      case K.ImportDeclaration: case K.ExportDeclaration: return importOf(n);
      case K.PropertyAssignment: {
        // An arrow function where the interface has a method: Luau passes `self` to one and not the other.
        const f = n.initializer;
        if (!ts.isArrowFunction(f) || !ts.isIdentifier(n.name)) return plain(n);
        const t = checker.getContextualType(n.parent);
        const m = t && checker.getPropertyOfType(checker.getNonNullableType(t), n.name.text);
        if (!m || !(m.flags & ts.SymbolFlags.Method)) return plain(n);
        const body = ts.isBlock(f.body) ? emit(f.body) : `{ return ${emit(f.body)}; }`;
        return `${n.name.text}(${f.parameters.map(emit).join(', ')}) ${body}`;
      }
      case K.ShorthandPropertyAssignment: return identifier(n.name);
      case K.ElementAccessExpression: {
        const ta = typed(n.expression);
        if (ta) {
          if (n.questionDotToken) bad(n, 'optional index into a typed array');
          return `buffer.read${ta[0]}(${emit(n.expression)}, ${offset(n.argumentExpression, ta[1])})`;
        }
        if (isString(n.expression)) {
          const i = n.argumentExpression;
          const k = ts.isNumericLiteral(i) ? String(Number(i.text) + 1) : `${wrap(i)} + 1`;
          return `${wrap(n.expression)}.sub(${k}, ${k})`;
        }
        return plain(n);
      }
      case K.PostfixUnaryExpression: case K.PrefixUnaryExpression: {
        const ta = ts.isElementAccessExpression(n.operand) && typed(n.operand.expression);
        if (ta && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken)) {
          if (!statementLike(n)) bad(n, 'a typed array write used as a value');
          const a = emit(n.operand.expression), i = offset(n.operand.argumentExpression, ta[1]);
          return `buffer.write${ta[0]}(${a}, ${i}, buffer.read${ta[0]}(${a}, ${i}) ${n.operator === K.PlusPlusToken ? '+' : '-'} 1)`;
        }
        if (n.operator === K.PlusToken) return `${js('num')}(${emit(n.operand)})`;
        return plain(n);
      }
      case K.SpreadElement: {
        const ta = typed(n.expression);
        return ta ? `...${js('bufferList')}(${emit(n.expression)}, '${ta[0]}', ${ta[1]})` : plain(n);
      }
      case K.TypeOfExpression: bad(n, 'typeof outside a comparison'); return plain(n);
      case K.AsyncKeyword: return isTest ? '' : 'async';
      case K.AwaitExpression: {
        // Tests: `await import('...')`.
        const spec = ts.isCallExpression(n.expression) && n.expression.arguments[0];
        const to = spec && ts.isStringLiteral(spec) && target(sf, spec.text);
        if (!to) bad(n, 'await');
        links.set(to, `${path.basename(to.fileName, '.ts')}_`);
        return links.get(to);
      }
      case K.VoidExpression: return emit(n.expression);
      case K.RegularExpressionLiteral: {
        const [, body, flags] = /^\/(.*)\/(\w*)$/s.exec(n.text);
        return `${js('Rx:')}new Rx(${JSON.stringify(body)}${flags ? `, '${flags}'` : ''})`.replace('Rx:', '');
      }
      case K.NewExpression: {
        const c = n.expression.getText(sf);
        if (c === 'Error') return emit(n.arguments[0]);
        if (TYPED[c]) {
          const a = n.arguments[0];
          if (!(typeOf(a).flags & ts.TypeFlags.NumberLike)) bad(n, 'a typed array made from a list');
          return `buffer.create(${TYPED[c][1] === 1 ? emit(a) : `${wrap(a)} * ${TYPED[c][1]}`})`;
        }
        return plain(n);
      }
      case K.ForStatement: {
        if (!n.condition || !needsCheck(n)) return plain(n);
        const c = n.condition;
        const text = plain(n);
        // Find the converted condition again: it sits between the first two semicolons outside brackets.
        const cond = emit(c);
        const i = text.indexOf(cond, text.indexOf(';'));
        return `${text.slice(0, i)}(${cond}) && true${text.slice(i + cond.length)}`;
      }
      case K.ForInStatement: return `for (${emit(n.initializer)} of ${js('keys')}(${emit(n.expression)})) ${emit(n.statement)}`;
      case K.GetAccessor: return plain(n).replace(/\bget\s+/, '');
      case K.TypeReference: {
        const t = n.typeName.getText(sf);
        if (TYPED[t]) return 'buffer';
        if (t === 'IterableIterator') return `Generator<${n.typeArguments.map(emit).join(', ')}>`;
        return plain(n);
      }
      default: return plain(n);
    }
  }

  // `typeof x === 'number'` as a whole.
  const inner = binary;
  binary = function (n) {
    if (ts.isTypeOfExpression(n.left) && ts.isStringLiteral(n.right)) {
      const eq = /^==/.test(n.operatorToken.getText(sf));
      const x = emit(n.left.expression), t = n.right.text;
      if (t === 'undefined') return `${x} ${eq ? '===' : '!=='} undefined`;
      return `${eq ? '' : '!'}typeIs(${x}, '${t === 'object' ? 'table' : t}')`;
    }
    return inner(n);
  };

  let body = plain(sf);
  if (src.startsWith('/**') && !body.startsWith('/**')) body = src.slice(0, sf.statements[0].getStart(sf)) + body;
  body = body.replace(/^declare function (toBase64|fromBase64|devFlag|storeSave|readSave|dropSave|nativeNoise)\(.*\n/gm, '').replace(/\bnativeNoise\(/g, 'math.noise(');
  const up = isTest ? '../compat' : `${'../'.repeat(rel(sf.fileName).split('/').length)}compat`;
  const head = [];
  const rx = uses.delete('Rx:');
  if (uses.size) head.push(`import { ${[...uses].sort().join(', ')} } from '${up}/js';`);
  if (rx) head.push(`import { Rx } from '${up}/regex';`);
  if (/\b(devFlag|storeSave|readSave|dropSave)\(/.test(body)) head.push(`import { ${['devFlag', 'storeSave', 'readSave', 'dropSave'].filter((f) => body.includes(`${f}(`)).join(', ')} } from '${up}/place';`);
  if (links.size) {
    head.push(`import { link } from '${up}/link';`);
    for (const [to, name] of links) {
      let p = path.relative(path.dirname(sf.fileName), to.fileName).split(path.sep).join('/').replace(/\.ts$/, '').replace(/^\.\.\/src\//, '../sim/');
      if (!p.startsWith('.')) p = `./${p}`;
      head.push(`import type * as ${name}t from '${p}';`);
    }
    for (const [to, name] of links) head.push(`const ${name} = link<typeof ${name}t>('${rel(to.fileName).replace(/\.ts$/, '')}');`);
  }
  // The links have to come after every import.
  const consts = head.filter((h) => h.startsWith('const '));
  const text = `//!native\n//!optimize 2\n// Made from ${path.relative(ROOT, sf.fileName)} by tools/port.mjs. Change it there.\n${head.filter((h) => !h.startsWith('const ')).join('\n')}${head.length ? '\n' : ''}${body}`;
  if (!consts.length) return text;
  const lines = text.split('\n');
  let last = 0;
  let open = false;
  lines.forEach((l, i) => {
    if (/^import /.test(l)) open = true;
    if (open) last = i;
    if (open && /;\s*$/.test(l)) open = false;
  });
  lines.splice(last + 1, 0, ...consts);
  return lines.join('\n');
}

/* ---------------------------------------------------------------- */

for (const d of [SIM, OUT_TESTS, path.join(ROBLOX, 'out')]) fs.rmSync(d, { recursive: true, force: true });
let count = 0;
for (const sf of files) {
  const isTest = testFiles.includes(sf.fileName);
  const out = isTest ? path.join(OUT_TESTS, path.basename(sf.fileName).replace('.test.ts', '_test.ts')) : path.join(SIM, rel(sf.fileName));
  const text = convert(sf);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  count++;
}
if (withTests) fs.copyFileSync(path.join(HERE, 'tests/vitest.ts'), path.join(OUT_TESTS, 'vitest.ts'));
const nLinks = [...linked.values()].reduce((a, s) => a + s.size, 0);
console.log(`port: ${count} files, ${nLinks} of ${edges.length} imports linked to break circles`);
if (problems.length) {
  console.error(`port: ${problems.length} things it can't convert:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
}
