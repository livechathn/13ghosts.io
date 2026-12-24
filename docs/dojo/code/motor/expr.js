/**
 * Compila una expresión escrita en Go, Rust, C++, Python o Java a una función de JS.
 * Comprueba los tipos como lo haría cada compilador: Go y Rust no mezclan
 * enteros con flotantes; Java ensancha int a double pero no mezcla boolean;
 * C++ y Python convierten. No usa eval.
 * Tipos: 'int' | 'float' | 'bool' | 'vec' (arreglo de flotantes) y, en Go,
 * constantes sin tipo 'cint' | 'cfloat'.
 */

export class ErrorExpr extends Error {
  constructor(clave, datos = {}, pos = 0) {
    super(clave);
    this.clave = clave;
    this.datos = datos;
    this.pos = pos;
  }
}
const falla = (clave, datos, pos) => { throw new ErrorExpr(clave, datos, pos); };

const LEX = /\s*(?:((?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)(_?f64|f|F|d|D)?|(static_cast\s*<\s*\w+\s*>|[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*)|(\|\||&&|==|!=|<=|>=|[-+*/%()[\],.<>!]))/y;

const LEX_PY = /\s*(?:((?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)()|([A-Za-z_]\w*)|(\*\*|\/\/|==|!=|<=|>=|[-+*/%()[\],.<>]))/y;

function lexico(src, LEX) {
  const t = [];
  const fin = src.trimEnd().length;
  let p = 0;
  while (p < fin) {
    LEX.lastIndex = p;
    const m = LEX.exec(src);
    if (!m) falla('simbolo', { s: src.slice(p).trim()[0] }, p + src.slice(p).search(/\S/));
    const pos = m.index + m[0].length - m[0].trimStart().length;
    p = LEX.lastIndex;
    if (m[1] !== undefined) {
      if (/^[A-Za-z_]/.test(src.slice(p))) falla('numero', { s: m[0].trim() + src.slice(p).match(/^\w+/)[0] }, pos);
      t.push({ k: 'num', v: m[1], suf: m[2] || '', pos });
    } else if (m[3] !== undefined) t.push({ k: 'id', v: m[3].replace(/\s+/g, ''), pos });
    else t.push({ k: 'op', v: m[4], pos });
  }
  t.push({ k: 'fin', v: '', pos: fin });
  return t;
}

const F1 = { sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, abs: Math.abs };
const F2 = { pow: Math.pow, max: Math.max, min: Math.min };
/** En Rust, max y min ignoran un NaN. */
const sinNaN = (fn) => (a, b) => (Number.isNaN(a) ? b : Number.isNaN(b) ? a : fn(a, b));
const RUST2 = { max: sinNaN(F2.max), min: sinNaN(F2.min) };
const FUNCIONES = {
  go: { 'math.Sqrt': F1.sqrt, 'math.Exp': F1.exp, 'math.Log': F1.ln, 'math.Abs': F1.abs, 'math.Pow': F2.pow, 'math.Max': F2.max, 'math.Min': F2.min },
  rust: { 'f64::sqrt': F1.sqrt, 'f64::exp': F1.exp, 'f64::ln': F1.ln, 'f64::abs': F1.abs, 'f64::powf': F2.pow, 'f64::max': RUST2.max, 'f64::min': RUST2.min },
  get python() { return PY; },
  cpp: { sqrt: F1.sqrt, exp: F1.exp, log: F1.ln, abs: F1.abs, fabs: F1.abs, pow: F2.pow, max: F2.max, min: F2.min },
  java: { 'Math.sqrt': F1.sqrt, 'Math.exp': F1.exp, 'Math.log': F1.ln, 'Math.pow': F2.pow },
};
/** Sobrecargas numéricas de java.lang.Math: devuelven int si todos los argumentos son int. */
const aIntJava = (x) => (Number.isNaN(x) ? 0 : Math.max(-(2 ** 31), Math.min(2 ** 31 - 1, Math.trunc(x))));
const SIN_VARIABLES = new Proxy({}, { get() { throw new Error('variable'); } });
const JAVA_NUM = { 'Math.abs': F1.abs, 'Math.max': F2.max, 'Math.min': F2.min };
/** Donde los demás dan inf o NaN, Python se detiene con una excepción. */
const PY = {
  'math.sqrt': (x) => (x < 0 ? falla('dominio', { f: 'math.sqrt', x }) : Math.sqrt(x)),
  'math.exp': (x) => { const r = Math.exp(x); return r === Infinity && x !== Infinity ? falla('exceso', { f: 'math.exp', x }) : r; },
  'math.log': (x) => (x <= 0 ? falla('dominio', { f: 'math.log', x }) : Math.log(x)),
  'math.fabs': F1.abs,
  'math.pow': (x, y) => potenciaPy(x, y),
};
/** Conservan el tipo: abs(int) es int. */
const PY_NUM = { abs: F1.abs, max: F2.max, min: F2.min };
function potenciaPy(x, y) {
  if (x === 0 && y < 0) falla('ceroPy');
  const r = x ** y;
  if (Number.isNaN(r) && !Number.isNaN(x) && !Number.isNaN(y)) falla('dominio', { f: '**', x });
  return r === Infinity && Number.isFinite(x) && Number.isFinite(y) ? falla('exceso', { f: '**', x }) : r;
}
/** Como CPython: el cociente sale del resto, así 4 // 0.4 es 9. */
function divmodPy(x, y) {
  let m = x % y;
  let d = (x - m) / y;
  if (m && (y < 0) !== (m < 0)) { m += y; d -= 1; }
  const c = Math.floor(d);
  return [d - c > 0.5 ? c + 1 : c, m];
}
/** max y sum son funciones de Python: allí las variables se llaman top y total. */
const ALIAS = { max: 'top', sum: 'total' };
export const nombreVar = (lang, v) => (lang === 'python' && Object.hasOwn(ALIAS, v) ? ALIAS[v] : v);
const METODOS_RUST = { sqrt: F1.sqrt, exp: F1.exp, ln: F1.ln, abs: F1.abs, powf: F2.pow, ...RUST2 };
const CASTS = {
  go: { float64: 'float', int: 'int' },
  rust: { f64: 'float', usize: 'int' },
  python: { float: 'float', int: 'int' },
  cpp: { double: 'float', int: 'int', 'static_cast<double>': 'float', 'static_cast<int>': 'int' },
  java: { double: 'float', int: 'int' },
};
export const NOMBRES = {
  go: { int: 'int', float: 'float64', bool: 'bool', vec: '[]float64', cint: 'const', cfloat: 'const' },
  rust: { int: 'usize', float: 'f64', bool: 'bool', vec: '&[f64]' },
  cpp: { int: 'int', float: 'double', bool: 'bool', vec: 'vector<double>' },
  python: { int: 'int', float: 'float', bool: 'bool', vec: 'list[float]' },
  java: { int: 'int', float: 'double', bool: 'boolean', vec: 'double[]' },
};

/** Busca sin heredar nombres de Object.prototype (constructor, toString…). */
const de = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);

const esInt = (t) => t === 'int' || t === 'cint';
const esNum = (t) => esInt(t) || t === 'float' || t === 'cfloat';

/**
 * @param {string} src expresión
 * @param {'go'|'rust'|'cpp'|'python'|'java'} lang
 * @param {Record<string,string>} vars nombre → tipo
 * @param {string} espera tipo del resultado
 * @returns {(env: object) => any}
 */
export function compilar(src, lang, vars, espera) {
  if (!src.trim()) falla('vacio', {}, 0);
  if (src.length > 200) falla('larga', {}, 0);
  const t = lexico(src, lang === 'python' ? LEX_PY : LEX);
  // En Go, C++ y Java, -- y ++ son otro operador; en Rust y Python, dos signos seguidos.
  if (lang !== 'rust' && lang !== 'python') {
    const k = t.findIndex((x, n) => n && (x.v === '-' || x.v === '+') && t[n - 1].v === x.v && t[n - 1].pos === x.pos - 1);
    if (k > 0) falla('inesperado', { s: t[k].v + t[k].v }, t[k - 1].pos);
  }
  let i = 0;
  const enPy = lang === 'python';
  const flojo = enPy || lang === 'cpp'; // convierte entre números sin pedirlo
  const N = (x) => NOMBRES[lang][x];
  const es = (v) => t[i].k === 'op' && t[i].v === v;
  const come = (v) => (es(v) ? (i++, true) : false);
  const exige = (v) => { if (!come(v)) falla(t[i].k === 'fin' ? 'falta' : 'esperaba', { s: v, visto: t[i].v }, t[i].pos); };

  function aFloat(e, pos) {
    if (e.t === 'float') return e;
    if (e.t === 'cint' || e.t === 'cfloat') return { t: 'float', f: e.f };
    if (lang === 'java' && e.t === 'int') return { t: 'float', f: e.f };
    if (flojo && (e.t === 'int' || e.t === 'bool')) { const f = e.f; return { t: 'float', f: (v) => Number(f(v)) }; }
    return falla('argumento', { quiere: N('float'), tiene: N(e.t) }, pos);
  }

  function unir(a, b, op, pos) {
    if (!esNum(a.t) || !esNum(b.t)) {
      if (flojo && a.t !== 'vec' && b.t !== 'vec') {
        return unir(a.t === 'bool' ? { t: 'int', f: (v) => Number(a.f(v)) } : a, b.t === 'bool' ? { t: 'int', f: (v) => Number(b.f(v)) } : b, op, pos);
      }
      falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
    }
    if (a.t === b.t) return a.t;
    if (lang === 'go') {
      if (a.t[0] === 'c' && b.t[0] === 'c') return 'cfloat';
      const c = a.t[0] === 'c' ? a : b.t[0] === 'c' ? b : null;
      if (c) {
        const otro = c === a ? b.t : a.t;
        if (otro === 'int' && c.t === 'cfloat' && !Number.isInteger(c.f({}))) falla('truncada', { n: c.f({}) }, pos);
        return otro;
      }
    }
    if (flojo || lang === 'java') return 'float';
    return falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
  }

  function binaria(op, a, b, pos) {
    const e = operar(op, a, b, pos);
    if (!esInt(e.t)) return e;
    const { f } = e;
    return { t: e.t, f: (v) => exacto(f(v), pos) };
  }
  function operar(op, a, b, pos) {
    const f = a.f;
    const g = b.f;
    if (op === '&&' || op === '||') {
      if (lang !== 'cpp' && (a.t !== 'bool' || b.t !== 'bool')) falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
      return { t: 'bool', f: op === '&&' ? (v) => Boolean(f(v)) && Boolean(g(v)) : (v) => Boolean(f(v)) || Boolean(g(v)) };
    }
    if ((op === '==' || op === '!=') && a.t === 'bool' && b.t === 'bool') return { t: 'bool', f: op === '==' ? (v) => f(v) === g(v) : (v) => f(v) !== g(v) };
    const tipo = unir(a, b, op, pos);
    if (enPy && ['/', '//', '%', '**'].includes(op)) {
      const nz = (v) => g(v) || falla('ceroPy', {}, pos);
      if (op === '/') return { t: 'float', f: (v) => f(v) / nz(v) };
      if (op === '//') return { t: tipo, f: (v) => divmodPy(f(v), nz(v))[0] };
      if (op === '%') return { t: tipo, f: (v) => divmodPy(f(v), nz(v))[1] };
      const pot = (v) => potenciaPy(Number(f(v)), Number(g(v)));
      if (!esInt(tipo)) return { t: tipo, f: pot };
      // int ** int es int, salvo con exponente negativo: entonces es float, aunque valga 1.0.
      let y = null;
      try { y = Number(g(SIN_VARIABLES)); } catch { /* depende de variables: se decide al ejecutar */ }
      if (y !== null) return { t: y < 0 ? 'float' : 'int', f: pot };
      return { t: 'int', f: (v) => (Number(g(v)) < 0 ? falla('expNegativo', {}, pos) : pot(v)) };
    }
    switch (op) {
      case '<': return { t: 'bool', f: (v) => f(v) < g(v) };
      case '>': return { t: 'bool', f: (v) => f(v) > g(v) };
      case '<=': return { t: 'bool', f: (v) => f(v) <= g(v) };
      case '>=': return { t: 'bool', f: (v) => f(v) >= g(v) };
      case '==': return { t: 'bool', f: (v) => Number(f(v)) === Number(g(v)) };
      case '!=': return { t: 'bool', f: (v) => Number(f(v)) !== Number(g(v)) };
      case '+': return { t: tipo, f: (v) => f(v) + g(v) };
      case '*': return { t: tipo, f: (v) => f(v) * g(v) };
      case '-':
        if (lang === 'rust' && tipo === 'int') return { t: tipo, f: (v) => { const r = f(v) - g(v); return r < 0 ? falla('desborde', {}, pos) : r; } };
        return { t: tipo, f: (v) => f(v) - g(v) };
      case '/':
        if (esInt(tipo)) return { t: tipo, f: (v) => { const d = g(v); return d === 0 ? falla(lang === 'java' ? 'ceroJava' : 'cero', {}, pos) : Math.trunc(f(v) / d); } };
        return { t: tipo, f: (v) => f(v) / g(v) };
      default:
        if (!esInt(tipo) && lang !== 'rust' && lang !== 'java') falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
        return { t: tipo, f: (v) => { const d = g(v); return d === 0 && esInt(tipo) ? falla(lang === 'java' ? 'ceroJava' : 'cero', {}, pos) : f(v) % d; } };
    }
  }

  /** Python: a if c else b · or · and · not · comparaciones encadenadas · aritmética. */
  const verdad = (e, pos) => (e.t === 'vec' ? falla('mezcla', { op: 'bool', a: N('vec'), b: N('bool') }, pos) : e);
  const palabra = (s) => (t[i].k === 'id' && t[i].v === s ? (i++, true) : false);
  /** Un bool mezclado con números cuenta como 0 o 1. */
  const comun = (a, b, f) => {
    if (a.t === b.t) return { t: a.t, f };
    return { t: a.t === 'float' || b.t === 'float' ? 'float' : 'int', f: (v) => Number(f(v)) };
  };
  function condicionalPy() {
    const a = logicaPy(0);
    const { pos } = t[i];
    if (!palabra('if')) return a;
    const c = verdad(logicaPy(0), pos);
    if (!palabra('else')) falla(t[i].k === 'fin' ? 'falta' : 'esperaba', { s: 'else', visto: t[i].v }, t[i].pos);
    const b = condicionalPy();
    if (a.t !== b.t && (a.t === 'vec' || b.t === 'vec')) falla('mezcla', { op: 'if', a: N(a.t), b: N(b.t) }, pos);
    return comun(a, b, (v) => (c.f(v) ? a.f(v) : b.f(v)));
  }
  function logicaPy(n) {
    if (n === 2) {
      const { pos } = t[i];
      if (!palabra('not')) return compararPy();
      const e = verdad(logicaPy(2), pos);
      return { t: 'bool', f: (v) => !e.f(v) };
    }
    let a = logicaPy(n + 1);
    for (;;) {
      const { pos } = t[i];
      if (!palabra(n ? 'and' : 'or')) return a;
      const [l, r] = [verdad(a, pos), verdad(logicaPy(n + 1), pos)];
      a = comun(l, r, n ? (v) => l.f(v) && r.f(v) : (v) => l.f(v) || r.f(v));
    }
  }
  function compararPy() {
    let a = nivel(3);
    const partes = [];
    while (t[i].k === 'op' && NIVELES[2].includes(t[i].v)) {
      const { v: op, pos } = t[i++];
      const b = nivel(3);
      partes.push(binaria(op, a, b, pos).f);
      a = b;
    }
    return partes.length ? { t: 'bool', f: (v) => partes.every((p) => p(v)) } : a;
  }
  function potenciaTokPy() {
    const a = sufijos(primario());
    const { pos } = t[i];
    return come('**') ? binaria('**', a, unario(), pos) : a;
  }
  const entera = () => (enPy ? condicionalPy() : nivel(0));

  const NIVELES = [['||'], ['&&'], ['==', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%', '//']];
  function nivel(n) {
    if (n === NIVELES.length) return lang === 'rust' ? conAs() : unario();
    let a = nivel(n + 1);
    while (t[i].k === 'op' && NIVELES[n].includes(t[i].v)) {
      const { v: op, pos } = t[i++];
      a = binaria(op, a, nivel(n + 1), pos);
    }
    return a;
  }

  function convertir(e, a, pos) {
    if (!esNum(e.t) && !(flojo && e.t === 'bool')) falla('conversion', { a: N(a), de: N(e.t) }, pos);
    const f = e.f;
    if (lang === 'go' && a === 'int' && e.t === 'cfloat' && !Number.isInteger(f({}))) falla('truncada', { n: f({}) }, pos);
    if (a !== 'int' || esInt(e.t)) return { t: a, f: (v) => Number(f(v)) };
    return { t: 'int', f: (v) => {
      const x = f(v);
      if (lang === 'java') return aIntJava(x);
      if (lang === 'rust') return Number.isNaN(x) ? 0 : exacto(Math.max(0, Math.trunc(x)), pos);
      if (enPy && !Number.isFinite(x)) falla('dominio', { f: 'int', x }, pos);
      return exacto(Math.trunc(x), pos);
    } };
  }

  function conAs() {
    let e = unario();
    while (t[i].k === 'id' && t[i].v === 'as') {
      const { pos } = t[i++];
      const a = de(CASTS.rust, t[i].v);
      if (!a) falla('tipo', { s: t[i].v || '…' }, t[i].pos);
      i++;
      if (es('.')) falla('parentesisAs', {}, t[i].pos);
      e = convertir(e, a, pos);
    }
    return e;
  }

  function unario() {
    const { pos } = t[i];
    if (come('-')) {
      const e = unario();
      if (enPy && e.t === 'bool') return { t: 'int', f: (v) => -Number(e.f(v)) };
      if (!esNum(e.t)) falla('unario', { op: '-', a: N(e.t) }, pos);
      if (lang === 'rust' && e.t === 'int') falla('unario', { op: '-', a: 'usize' }, pos);
      const f = e.f;
      return { t: e.t, f: (v) => -f(v) };
    }
    if (come('!')) {
      const e = unario();
      if (e.t !== 'bool' && lang !== 'cpp') falla('unario', { op: '!', a: N(e.t) }, pos);
      const f = e.f;
      return { t: 'bool', f: (v) => !f(v) };
    }
    if ((lang === 'cpp' || lang === 'java') && es('(') && t[i + 1].k === 'id' && de(CASTS[lang], t[i + 1].v) && !de(vars, t[i + 1].v) && t[i + 2].v === ')') {
      const a = de(CASTS[lang], t[i + 1].v);
      i += 3;
      return convertir(unario(), a, pos);
    }
    if (lang === 'java' && come('+')) {
      const e = unario();
      if (!esNum(e.t)) falla('unario', { op: '+', a: N(e.t) }, pos);
      return e;
    }
    if (enPy) return come('+') ? unario() : potenciaTokPy();
    return sufijos(primario());
  }

  function argumentos() {
    exige('(');
    const a = [];
    if (!es(')')) do { const { pos } = t[i]; a.push({ ...entera(), pos }); } while (come(','));
    exige(')');
    return a;
  }

  function llamar(nombre, fn, args, pos) {
    if (args.length !== fn.length) falla('aridad', { f: nombre, n: fn.length, m: args.length }, pos);
    const [a, b] = args.map((x) => aFloat(x, x.pos).f);
    return { t: 'float', f: fn.length === 1 ? (v) => fn(a(v)) : (v) => fn(a(v), b(v)) };
  }

  function sufijos(e) {
    for (;;) {
      const { pos } = t[i];
      if (come('[')) {
        if (e.t !== 'vec') falla('noIndexable', { a: N(e.t) }, pos);
        let k = entera();
        if (enPy && k.t === 'bool') { const b = k.f; k = { t: 'int', f: (v) => Number(b(v)) }; }
        exige(']');
        if (!esInt(k.t)) falla('indiceTipo', { a: N(k.t) }, pos);
        const f = e.f;
        const g = k.f;
        e = { t: 'float', f: (v) => { const a = f(v); let n = g(v); if (enPy && !Number.isInteger(n)) falla('indiceTipo', { a: 'float' }, pos); if (enPy && n < 0 && n >= -a.length) n += a.length; return n >= 0 && n < a.length ? a[n] : falla(lang === 'java' ? 'rangoJava' : enPy ? 'rangoPy' : 'rango', { i: n, n: a.length }, pos); } };
      } else if (come('.')) {
        const m = t[i++];
        if (lang !== 'rust' || m.k !== 'id') falla('metodo', { f: m.v || '.', a: N(e.t) }, pos);
        const fn = de(METODOS_RUST, m.v);
        if (!fn || e.t !== 'float') falla(m.v === 'log' ? 'logRust' : 'metodo', { f: m.v, a: N(e.t) }, m.pos);
        e = llamar(m.v, fn, [{ ...e, pos: m.pos }, ...argumentos()], m.pos);
      } else return e;
    }
  }

  /** «.Exp» tras math o Math; sin nombre, la expresión está incompleta. */
  function miembro() {
    if (!come('.')) return '';
    if (t[i].k !== 'id') falla(t[i].k === 'fin' ? 'incompleta' : 'inesperado', { s: t[i].v }, t[i].pos);
    return `.${t[i++].v}`;
  }

  /** Enteros fuera de lo que la lección calcula con exactitud: se dice, no se aproxima. */
  const TOPE = lang === 'java' || lang === 'cpp' ? 2 ** 31 - 1 : Number.MAX_SAFE_INTEGER;
  const exacto = (x, pos) => (Math.abs(x) <= TOPE ? x : falla('enteroGrande', { n: TOPE }, pos));

  function primario() {
    const k = t[i++];
    if (k.k === 'num') {
      const real = /[.eE]/.test(k.v) || k.suf !== '';
      if (enPy && /^0\d/.test(k.v) && !real) falla('numero', { s: k.v }, k.pos);
      if (!real && /^0\d/.test(k.v) && lang !== 'rust' && !enPy) falla('octal', { s: k.v }, k.pos);
      if (/^[fF]$/.test(k.suf) && (lang === 'java' || lang === 'cpp')) falla('float32', { s: k.v + k.suf }, k.pos);
      if (!real) exacto(Number(k.v), k.pos);
      if (k.suf) {
        const ok = (lang === 'rust' && /f64/.test(k.suf))
          || (lang === 'java' && /^[dD]$/.test(k.suf));
        if (!ok) falla('numero', { s: k.v + k.suf }, k.pos);
      }
      const n = Number(k.v);
      return { t: lang === 'go' ? (real ? 'cfloat' : 'cint') : real ? 'float' : 'int', f: () => n };
    }
    if (k.v === '(' && k.k === 'op') { const e = entera(); exige(')'); return e; }
    if (k.k === 'id') {
      let n = k.v;
      if (enPy) {
        if (['and', 'or', 'not', 'if', 'else'].includes(n)) falla('inesperado', { s: n }, k.pos);
        const real = Object.keys(vars).find((x) => nombreVar(lang, x) === n);
        if (real && !es('(')) return { t: vars[real], f: (v) => v[real] };
        if (n === 'math') n += miembro();
        if (es('(') && de(PY_NUM, n)) {
          const a = argumentos();
          if (n === 'abs' ? a.length !== 1 : a.length < 2) falla('aridad', { f: n, n: n === 'abs' ? 1 : 2, m: a.length }, k.pos);
          const ent = a.every((e) => e.t !== 'float');
          const fs = a.map((e) => aFloat(e, e.pos).f);
          return { t: ent ? 'int' : 'float', f: (v) => PY_NUM[n](...fs.map((q) => q(v))) };
        }
      }
      if (!enPy && de(vars, n) && !es('(')) return { t: vars[n], f: (v) => v[n] };
      if (lang === 'go' && n === 'math') n += miembro();
      if (lang === 'java' && n === 'Math') n += miembro();
      if (lang === 'cpp') n = n.replace(/^std::/, '');
      if (es('(')) {
        if (de(CASTS[lang], n) && lang !== 'rust' && lang !== 'java') {
          const a = argumentos();
          if (a.length !== 1) falla('aridad', { f: n, n: 1, m: a.length }, k.pos);
          return convertir(a[0], CASTS[lang][n], k.pos);
        }
        if (lang === 'java' && de(JAVA_NUM, n)) {
          const a = argumentos();
          const fn = JAVA_NUM[n];
          if (a.length !== fn.length) falla('aridad', { f: n, n: fn.length, m: a.length }, k.pos);
          const ent = a.every((x) => esInt(x.t));
          const fs = a.map((x) => aFloat(x, x.pos).f);
          return { t: ent ? 'int' : 'float', f: fn.length === 1 ? (v) => fn(fs[0](v)) : (v) => fn(fs[0](v), fs[1](v)) };
        }
        const fn = de(FUNCIONES[lang], n);
        if (fn) return llamar(n, fn, argumentos(), k.pos);
        falla('funcion', { f: n }, k.pos);
      }
      falla('desconocida', { s: n }, k.pos);
    }
    return falla(k.k === 'fin' ? 'incompleta' : 'inesperado', { s: k.v }, k.pos);
  }

  const e = entera();
  if (t[i].k !== 'fin') falla('sobra', { s: t[i].v }, t[i].pos);
  if (e.t === espera) return e.f;
  if (espera === 'float' && e.t[0] === 'c') return e.f;
  if (espera === 'int' && e.t === 'cint') return e.f;
  if (lang === 'java' && espera === 'float' && e.t === 'int') return e.f;
  if (enPy && espera === 'int' && e.t === 'float') falla('resultado', { quiere: 'int', tiene: 'float' }, 0);
  if (flojo && e.t !== 'vec') {
    const f = e.f;
    if (espera === 'bool') return (v) => Boolean(f(v));
    return espera === 'int' ? (v) => Math.trunc(Number(f(v))) : (v) => Number(f(v));
  }
  return falla('resultado', { quiere: N(espera), tiene: N(e.t) }, 0);
}
