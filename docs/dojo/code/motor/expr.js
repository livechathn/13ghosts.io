/**
 * Compila una expresión escrita en Go, Rust o C++ a una función de JS.
 * Comprueba los tipos como lo haría cada compilador: Go y Rust no mezclan
 * enteros con flotantes; C++ convierte. No usa eval.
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

const LEX = /\s*(?:((?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)(_?f64|f|F)?|(static_cast\s*<\s*\w+\s*>|[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*)|(\|\||&&|==|!=|<=|>=|[-+*/%()[\],.<>!]))/y;

function lexico(src) {
  const t = [];
  LEX.lastIndex = 0;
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
const FUNCIONES = {
  go: { 'math.Sqrt': F1.sqrt, 'math.Exp': F1.exp, 'math.Log': F1.ln, 'math.Abs': F1.abs, 'math.Pow': F2.pow, 'math.Max': F2.max, 'math.Min': F2.min },
  rust: { 'f64::sqrt': F1.sqrt, 'f64::exp': F1.exp, 'f64::ln': F1.ln, 'f64::abs': F1.abs, 'f64::powf': F2.pow, 'f64::max': F2.max, 'f64::min': F2.min },
  cpp: { sqrt: F1.sqrt, exp: F1.exp, log: F1.ln, abs: F1.abs, fabs: F1.abs, pow: F2.pow, max: F2.max, min: F2.min },
};
const METODOS_RUST = { sqrt: F1.sqrt, exp: F1.exp, ln: F1.ln, abs: F1.abs, powf: F2.pow, max: F2.max, min: F2.min };
const CASTS = {
  go: { float64: 'float', int: 'int' },
  rust: { f64: 'float', usize: 'int' },
  cpp: { double: 'float', int: 'int', 'static_cast<double>': 'float', 'static_cast<int>': 'int' },
};
export const NOMBRES = {
  go: { int: 'int', float: 'float64', bool: 'bool', vec: '[]float64', cint: 'const', cfloat: 'const' },
  rust: { int: 'usize', float: 'f64', bool: 'bool', vec: '&[f64]' },
  cpp: { int: 'int', float: 'double', bool: 'bool', vec: 'vector<double>' },
};

/** Busca sin heredar nombres de Object.prototype (constructor, toString…). */
const de = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);

const esInt = (t) => t === 'int' || t === 'cint';
const esNum = (t) => esInt(t) || t === 'float' || t === 'cfloat';

/**
 * @param {string} src expresión
 * @param {'go'|'rust'|'cpp'} lang
 * @param {Record<string,string>} vars nombre → tipo
 * @param {string} espera tipo del resultado
 * @returns {(env: object) => any}
 */
export function compilar(src, lang, vars, espera) {
  if (!src.trim()) falla('vacio', {}, 0);
  if (src.length > 200) falla('larga', {}, 0);
  const t = lexico(src);
  let i = 0;
  const N = (x) => NOMBRES[lang][x];
  const es = (v) => t[i].k === 'op' && t[i].v === v;
  const come = (v) => (es(v) ? (i++, true) : false);
  const exige = (v) => { if (!come(v)) falla(t[i].k === 'fin' ? 'falta' : 'esperaba', { s: v, visto: t[i].v }, t[i].pos); };

  function aFloat(e, pos) {
    if (e.t === 'float') return e;
    if (e.t === 'cint' || e.t === 'cfloat') return { t: 'float', f: e.f };
    if (lang === 'cpp' && (e.t === 'int' || e.t === 'bool')) { const f = e.f; return { t: 'float', f: (v) => Number(f(v)) }; }
    return falla('argumento', { quiere: N('float'), tiene: N(e.t) }, pos);
  }

  function unir(a, b, op, pos) {
    if (!esNum(a.t) || !esNum(b.t)) {
      if (lang === 'cpp' && a.t !== 'vec' && b.t !== 'vec') {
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
    if (lang === 'cpp') return 'float';
    return falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
  }

  function binaria(op, a, b, pos) {
    const f = a.f;
    const g = b.f;
    if (op === '&&' || op === '||') {
      if (lang !== 'cpp' && (a.t !== 'bool' || b.t !== 'bool')) falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
      return { t: 'bool', f: op === '&&' ? (v) => Boolean(f(v)) && Boolean(g(v)) : (v) => Boolean(f(v)) || Boolean(g(v)) };
    }
    if ((op === '==' || op === '!=') && a.t === 'bool' && b.t === 'bool') return { t: 'bool', f: op === '==' ? (v) => f(v) === g(v) : (v) => f(v) !== g(v) };
    const tipo = unir(a, b, op, pos);
    switch (op) {
      case '<': return { t: 'bool', f: (v) => f(v) < g(v) };
      case '>': return { t: 'bool', f: (v) => f(v) > g(v) };
      case '<=': return { t: 'bool', f: (v) => f(v) <= g(v) };
      case '>=': return { t: 'bool', f: (v) => f(v) >= g(v) };
      case '==': return { t: 'bool', f: (v) => f(v) === g(v) };
      case '!=': return { t: 'bool', f: (v) => f(v) !== g(v) };
      case '+': return { t: tipo, f: (v) => f(v) + g(v) };
      case '*': return { t: tipo, f: (v) => f(v) * g(v) };
      case '-':
        if (lang === 'rust' && tipo === 'int') return { t: tipo, f: (v) => { const r = f(v) - g(v); return r < 0 ? falla('desborde', {}, pos) : r; } };
        return { t: tipo, f: (v) => f(v) - g(v) };
      case '/':
        if (esInt(tipo)) return { t: tipo, f: (v) => { const d = g(v); return d === 0 ? falla('cero', {}, pos) : Math.trunc(f(v) / d); } };
        return { t: tipo, f: (v) => f(v) / g(v) };
      default:
        if (!esInt(tipo) && lang !== 'rust') falla('mezcla', { op, a: N(a.t), b: N(b.t) }, pos);
        return { t: tipo, f: (v) => { const d = g(v); return d === 0 && esInt(tipo) ? falla('cero', {}, pos) : f(v) % d; } };
    }
  }

  const NIVELES = [['||'], ['&&'], ['==', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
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
    if (!esNum(e.t) && !(lang === 'cpp' && e.t === 'bool')) falla('conversion', { a: N(a), de: N(e.t) }, pos);
    const f = e.f;
    if (a !== 'int' || esInt(e.t)) return { t: a, f: (v) => Number(f(v)) };
    return { t: 'int', f: (v) => (lang === 'rust' ? Math.max(0, Math.trunc(f(v))) : Math.trunc(f(v))) };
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
    if (lang === 'cpp' && es('(') && t[i + 1].k === 'id' && de(CASTS.cpp, t[i + 1].v) && !de(vars, t[i + 1].v) && t[i + 2].v === ')') {
      const a = de(CASTS.cpp, t[i + 1].v);
      i += 3;
      return convertir(unario(), a, pos);
    }
    return sufijos(primario());
  }

  function argumentos() {
    exige('(');
    const a = [];
    if (!es(')')) do { const { pos } = t[i]; a.push({ ...nivel(0), pos }); } while (come(','));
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
        const k = nivel(0);
        exige(']');
        if (!esInt(k.t)) falla('indiceTipo', { a: N(k.t) }, pos);
        const f = e.f;
        const g = k.f;
        e = { t: 'float', f: (v) => { const a = f(v); const n = g(v); return n >= 0 && n < a.length ? a[n] : falla('rango', { i: n, n: a.length }, pos); } };
      } else if (come('.')) {
        const m = t[i++];
        if (lang !== 'rust' || m.k !== 'id') falla('metodo', { f: m.v || '.', a: N(e.t) }, pos);
        const fn = de(METODOS_RUST, m.v);
        if (!fn || e.t !== 'float') falla(m.v === 'log' ? 'logRust' : 'metodo', { f: m.v, a: N(e.t) }, m.pos);
        e = llamar(m.v, fn, [{ ...e, pos: m.pos }, ...argumentos()], m.pos);
      } else return e;
    }
  }

  function primario() {
    const k = t[i++];
    if (k.k === 'num') {
      const real = /[.eE]/.test(k.v) || k.suf !== '';
      if (k.suf && (lang === 'go' || (lang === 'rust') !== /f64/.test(k.suf))) falla('numero', { s: k.v + k.suf }, k.pos);
      const n = Number(k.v);
      return { t: lang === 'go' ? (real ? 'cfloat' : 'cint') : real ? 'float' : 'int', f: () => n };
    }
    if (k.v === '(' && k.k === 'op') { const e = nivel(0); exige(')'); return e; }
    if (k.k === 'id') {
      let n = k.v;
      if (de(vars, n) && !es('(')) return { t: vars[n], f: (v) => v[n] };
      if (lang === 'go' && n === 'math' && es('.')) { i++; n += `.${t[i++].v}`; }
      if (lang === 'cpp') n = n.replace(/^std::/, '');
      if (es('(')) {
        if (de(CASTS[lang], n) && lang !== 'rust') {
          const a = argumentos();
          if (a.length !== 1) falla('aridad', { f: n, n: 1, m: a.length }, k.pos);
          return convertir(a[0], CASTS[lang][n], k.pos);
        }
        const fn = de(FUNCIONES[lang], n);
        if (fn) return llamar(n, fn, argumentos(), k.pos);
        falla('funcion', { f: n }, k.pos);
      }
      falla('desconocida', { s: n }, k.pos);
    }
    return falla(k.k === 'fin' ? 'incompleta' : 'inesperado', { s: k.v }, k.pos);
  }

  const e = nivel(0);
  if (t[i].k !== 'fin') falla('sobra', { s: t[i].v }, t[i].pos);
  if (e.t === espera) return e.f;
  if (espera === 'float' && e.t[0] === 'c') return e.f;
  if (espera === 'int' && e.t === 'cint') return e.f;
  if (lang === 'cpp' && e.t !== 'vec') {
    const f = e.f;
    if (espera === 'bool') return (v) => Boolean(f(v));
    return espera === 'int' ? (v) => Math.trunc(Number(f(v))) : (v) => Number(f(v));
  }
  return falla('resultado', { quiere: N(espera), tiene: N(e.t) }, 0);
}
