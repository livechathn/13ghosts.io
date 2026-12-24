/**
 * Las ocho operaciones que escribe la persona. En `codigo`, «» es el hueco.
 * `casos()` da entornos deterministas; `trampas` reconoce errores conocidos
 * por su comportamiento, no por su texto.
 */
import { compilar } from './expr.js';
import { crearRng } from '../../comun/azar.js';
import { OPS, adelante, atras, crearModelo, ejemplo, gradVacio } from './modelo.js';

const vec = (n, f) => Array.from({ length: n }, (_, i) => f(i));

export const NUCLEOS = [
  {
    id: 'indice',
    vars: { i: 'int', p: 'int', j: 'int', n: 'int', k: 'int', m: 'int' },
    tipo: 'int',
    codigo: {
      go: `func matmul(c, a, b []float64, n, k, m int) {
	for i := 0; i < n; i++ {
		for p := 0; p < k; p++ {
			for j := 0; j < m; j++ {
				c[i*m+j] += a[i*k+p] * b[«»]
			}
		}
	}
}`,
      rust: `fn matmul(c: &mut [f64], a: &[f64], b: &[f64], n: usize, k: usize, m: usize) {
    for i in 0..n {
        for p in 0..k {
            for j in 0..m {
                c[i * m + j] += a[i * k + p] * b[«»];
            }
        }
    }
}`,
      cpp: `void matmul(vector<double>& c, const vector<double>& a,
            const vector<double>& b, int n, int k, int m) {
    for (int i = 0; i < n; i++)
        for (int p = 0; p < k; p++)
            for (int j = 0; j < m; j++)
                c[i * m + j] += a[i * k + p] * b[«»];
}`,
      python: `def matmul(c, a, b, n, k, m):
    for i in range(n):
        for p in range(k):
            for j in range(m):
                c[i*m + j] += a[i*k + p] * b[«»]`,
      java: `static void matmul(double[] c, double[] a, double[] b, int n, int k, int m) {
    for (int i = 0; i < n; i++)
        for (int p = 0; p < k; p++)
            for (int j = 0; j < m; j++)
                c[i * m + j] += a[i * k + p] * b[«»];
}`,
    },
    solucion: { go: 'p*m+j', rust: 'p * m + j', cpp: 'p * m + j', python: 'p*m + j', java: 'p * m + j' },
    ref: (v) => v.p * v.m + v.j,
    casos: () => [[0, 0, 0, 2, 3, 5], [1, 2, 3, 2, 3, 5], [0, 1, 0, 1, 2, 4], [2, 0, 4, 3, 1, 7], [1, 3, 2, 2, 6, 3]].map(([i, p, j, n, k, m]) => ({ i, p, j, n, k, m })),
    trampas: [
      ['columna', (v) => v.j * v.k + v.p],
      ['anchoK', (v) => v.p * v.k + v.j],
      ['filaI', (v) => v.i * v.m + v.j],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: {},
    aOp: (f) => (i, p, j, n, k, m) => f({ i, p, j, n, k, m }),
  },
  {
    id: 'escala',
    vars: { dot: 'float', d: 'int', i: 'int', j: 'int', n: 'int' },
    tipo: 'float',
    codigo: {
      go: `func scores(s, q, key []float64, n, d int) {
	for i := 0; i < n; i++ {
		for j := 0; j < n; j++ {
			dot := 0.0
			for c := 0; c < d; c++ {
				dot += q[i*d+c] * key[j*d+c]
			}
			s[i*n+j] = «»
		}
	}
}`,
      rust: `fn scores(s: &mut [f64], q: &[f64], key: &[f64], n: usize, d: usize) {
    for i in 0..n {
        for j in 0..n {
            let mut dot: f64 = 0.0;
            for c in 0..d {
                dot += q[i * d + c] * key[j * d + c];
            }
            s[i * n + j] = «»;
        }
    }
}`,
      cpp: `void scores(vector<double>& s, const vector<double>& q,
            const vector<double>& key, int n, int d) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++) {
            double dot = 0;
            for (int c = 0; c < d; c++)
                dot += q[i * d + c] * key[j * d + c];
            s[i * n + j] = «»;
        }
}`,
      python: `def scores(s, q, key, n, d):
    for i in range(n):
        for j in range(n):
            dot = 0.0
            for c in range(d):
                dot += q[i*d + c] * key[j*d + c]
            s[i*n + j] = «»`,
      java: `static void scores(double[] s, double[] q, double[] key, int n, int d) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++) {
            double dot = 0;
            for (int c = 0; c < d; c++) dot += q[i * d + c] * key[j * d + c];
            s[i * n + j] = «»;
        }
}`,
    },
    solucion: { go: 'dot / math.Sqrt(float64(d))', rust: 'dot / (d as f64).sqrt()', cpp: 'dot / std::sqrt(d)', python: 'dot / math.sqrt(d)', java: 'dot / Math.sqrt(d)' },
    ref: (v) => v.dot / Math.sqrt(v.d),
    casos: () => [[6, 4], [-3.5, 24], [0, 16], [120.25, 64], [1, 1], [2, 9]].map(([dot, d], x) => ({ dot, d, i: x % 3, j: (x * 2) % 5, n: 5 + x })),
    trampas: [
      ['entreD', (v) => v.dot / v.d],
      ['porRaiz', (v) => v.dot * Math.sqrt(v.d)],
      ['sinEscala', (v) => v.dot],
      ['raizTodo', (v) => Math.sqrt(v.dot / v.d)],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: { entreD: 'aprendizaje', porRaiz: 'aprendizaje', sinEscala: 'aprendizaje' },
    aOp: (f) => (dot, d, i, j, n) => f({ dot, d, i, j, n }),
  },
  {
    id: 'oculta',
    vars: { i: 'int', j: 'int', n: 'int' },
    tipo: 'bool',
    codigo: {
      go: `func causal(s []float64, n int) {
	for i := 0; i < n; i++ {
		for j := 0; j < n; j++ {
			if «» {
				s[i*n+j] = math.Inf(-1)
			}
		}
	}
}`,
      rust: `fn causal(s: &mut [f64], n: usize) {
    for i in 0..n {
        for j in 0..n {
            if «» {
                s[i * n + j] = f64::NEG_INFINITY;
            }
        }
    }
}`,
      cpp: `void causal(vector<double>& s, int n) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            if («»)
                s[i * n + j] = -INFINITY;
}`,
      python: `def causal(s, n):
    for i in range(n):
        for j in range(n):
            if «»:
                s[i*n + j] = -math.inf`,
      java: `static void causal(double[] s, int n) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            if («») s[i * n + j] = Double.NEGATIVE_INFINITY;
}`,
    },
    solucion: { go: 'j > i', rust: 'j > i', cpp: 'j > i', python: 'j > i', java: 'j > i' },
    ref: (v) => v.j > v.i,
    casos: () => [4, 1, 2, 5, 16].flatMap((n) => vec(n * n, (x) => ({ i: Math.floor(x / n), j: x % n, n }))),
    trampas: [
      ['diagonal', (v) => v.j >= v.i],
      ['pasado', (v) => v.i > v.j],
      ['pasadoDiag', (v) => v.i >= v.j],
      ['filtraUno', (v) => v.j > v.i + 1],
      ['soloVecino', (v) => v.j === v.i + 1],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: { diagonal: 'aprendizaje', pasado: 'aprendizaje', pasadoDiag: 'aprendizaje', soloVecino: 'aprendizaje', filtraUno: 'aprendizaje' },
    aOp: (f) => (i, j, n) => f({ i, j, n }),
  },
  {
    id: 'peso',
    vars: { x: 'vec', j: 'int', max: 'float' },
    tipo: 'float',
    codigo: {
      go: `func softmax(p, x []float64) {
	max, sum := slices.Max(x), 0.0
	for j := range x {
		p[j] = «»
		sum += p[j]
	}
	for j := range p {
		p[j] /= sum
	}
}`,
      rust: `fn softmax(p: &mut [f64], x: &[f64]) {
    let max = x.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
    let mut sum = 0.0;
    for j in 0..x.len() {
        p[j] = «»;
        sum += p[j];
    }
    for v in p.iter_mut() {
        *v /= sum;
    }
}`,
      cpp: `void softmax(vector<double>& p, const vector<double>& x) {
    double max = *std::max_element(x.begin(), x.end()), sum = 0;
    for (int j = 0; j < (int)x.size(); j++) {
        p[j] = «»;
        sum += p[j];
    }
    for (double& v : p) v /= sum;
}`,
      python: `def softmax(p, x):
    top, total = max(x), 0.0
    for j in range(len(x)):
        p[j] = «»
        total += p[j]
    for j in range(len(p)):
        p[j] /= total`,
      java: `static void softmax(double[] p, double[] x) {
    double max = x[0];
    for (int j = 1; j < x.length; j++) if (x[j] > max) max = x[j];
    double sum = 0;
    for (int j = 0; j < x.length; j++) {
        p[j] = «»;
        sum += p[j];
    }
    for (int j = 0; j < p.length; j++) p[j] /= sum;
}`,
    },
    solucion: { go: 'math.Exp(x[j] - max)', rust: '(x[j] - max).exp()', cpp: 'std::exp(x[j] - max)', python: 'math.exp(x[j] - top)', java: 'Math.exp(x[j] - max)' },
    ref: (v) => Math.exp(v.x[v.j] - v.max),
    // Se compara la fila ya normalizada: cualquier constante común es válida si no desborda.
    casos: () => [[1, 2, 3], [0, 0, 0, 0], [-1.5, 0.25, 4], [1000, 1001, 999], [-900, -905, -901]].map((x) => ({ x, max: Math.max(...x) })),
    evaluar: (f, v) => {
      const w = v.x.map((_, j) => f({ ...v, j }));
      const s = w.reduce((a, b) => a + b, 0);
      return w.map((a) => a / s);
    },
    trampas: [
      ['sinMax', (v) => Math.exp(v.x[v.j])],
      ['alReves', (v) => Math.exp(v.max - v.x[v.j])],
      ['sinExp', (v) => v.x[v.j] - v.max],
      ['entreMax', (v) => Math.exp(v.x[v.j] / v.max)],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: {},
    aOp: (f) => (x, j, max) => f({ x, j, max }),
  },
  {
    id: 'mezcla',
    vars: { a: 'vec', v: 'vec', i: 'int', j: 'int', c: 'int', n: 'int', d: 'int' },
    tipo: 'float',
    codigo: {
      go: `// a: pesos n×n de softmax · v: valores n×d
func mix(z, a, v []float64, n, d int) {
	for i := 0; i < n; i++ {
		for j := 0; j < n; j++ {
			for c := 0; c < d; c++ {
				z[i*d+c] += «»
			}
		}
	}
}`,
      rust: `// a: pesos n×n de softmax · v: valores n×d
fn mix(z: &mut [f64], a: &[f64], v: &[f64], n: usize, d: usize) {
    for i in 0..n {
        for j in 0..n {
            for c in 0..d {
                z[i * d + c] += «»;
            }
        }
    }
}`,
      cpp: `// a: pesos n×n de softmax · v: valores n×d
void mix(vector<double>& z, const vector<double>& a,
         const vector<double>& v, int n, int d) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            for (int c = 0; c < d; c++)
                z[i * d + c] += «»;
}`,
      python: `# a: pesos n×n de softmax · v: valores n×d
def mix(z, a, v, n, d):
    for i in range(n):
        for j in range(n):
            for c in range(d):
                z[i*d + c] += «»`,
      java: `// a: pesos n×n de softmax · v: valores n×d
static void mix(double[] z, double[] a, double[] v, int n, int d) {
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            for (int c = 0; c < d; c++)
                z[i * d + c] += «»;
}`,
    },
    solucion: { go: 'a[i*n+j] * v[j*d+c]', rust: 'a[i * n + j] * v[j * d + c]', cpp: 'a[i * n + j] * v[j * d + c]', python: 'a[i*n + j] * v[j*d + c]', java: 'a[i * n + j] * v[j * d + c]' },
    ref: (e) => e.a[e.i * e.n + e.j] * e.v[e.j * e.d + e.c],
    casos: () => [[2, 3], [3, 2], [4, 4]].flatMap(([n, d]) => {
      const a = vec(n * n, (x) => (x * 7 % 11) / 10);
      const v = vec(n * d, (x) => (x * 5 % 13) - 6);
      return vec(n * n * d, (x) => ({ a, v, n, d, i: Math.floor(x / (n * d)), j: Math.floor(x / d) % n, c: x % d }));
    }),
    trampas: [
      ['transpuesta', (e) => e.a[e.j * e.n + e.i] * e.v[e.j * e.d + e.c]],
      ['soloPropio', (e) => e.a[e.i * e.n + e.j] * e.v[e.i * e.d + e.c]],
      ['suma', (e) => e.a[e.i * e.n + e.j] + e.v[e.j * e.d + e.c]],
    ],
    comparables: {},
    aOp: (f) => (a, v, i, j, c, n, d) => f({ a, v, i, j, c, n, d }),
  },
  {
    id: 'perdida',
    vars: { p: 'vec', y: 'int' },
    tipo: 'float',
    codigo: {
      go: `// p: probabilidades de una posición · y: símbolo correcto
func nll(p []float64, y int) float64 {
	return «»
}`,
      rust: `// p: probabilidades de una posición · y: símbolo correcto
fn nll(p: &[f64], y: usize) -> f64 {
    «»
}`,
      cpp: `// p: probabilidades de una posición · y: símbolo correcto
double nll(const vector<double>& p, int y) {
    return «»;
}`,
      python: `# p: probabilidades de una posición · y: símbolo correcto
def nll(p, y):
    return «»`,
      java: `// p: probabilidades de una posición · y: símbolo correcto
static double nll(double[] p, int y) {
    return «»;
}`,
    },
    solucion: { go: '-math.Log(p[y])', rust: '-p[y].ln()', cpp: '-std::log(p[y])', python: '-math.log(p[y])', java: '-Math.log(p[y])' },
    ref: (v) => -Math.log(v.p[v.y]),
    casos: () => [[[0.1, 0.2, 0.7], 2], [[0.1, 0.2, 0.7], 0], [[0.25, 0.25, 0.25, 0.25], 1], [[1e-9, 1 - 1e-9], 0], [[1, 0], 0], [[0, 1], 0]].map(([p, y]) => ({ p, y })),
    trampas: [
      ['sinSigno', (v) => Math.log(v.p[v.y])],
      ['lineal', (v) => 1 - v.p[v.y]],
      ['sinLog', (v) => -v.p[v.y]],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: { sinSigno: 'metrica', lineal: 'metrica', sinLog: 'metrica' },
    aOp: (f) => (p, y) => f({ p, y }),
  },
  {
    id: 'delta',
    vars: { p: 'vec', j: 'int', y: 'int', t: 'float' },
    tipo: 'float',
    codigo: {
      go: `// loss = -log(softmax(z)[y]) · dz[j] = ∂loss/∂z[j]
func delta(dz, p []float64, y int) {
	for j := range p {
		t := 0.0
		if j == y {
			t = 1.0
		}
		dz[j] = «»
	}
}`,
      rust: `// loss = -ln(softmax(z)[y]) · dz[j] = ∂loss/∂z[j]
fn delta(dz: &mut [f64], p: &[f64], y: usize) {
    for j in 0..p.len() {
        let t: f64 = if j == y { 1.0 } else { 0.0 };
        dz[j] = «»;
    }
}`,
      cpp: `// loss = -log(softmax(z)[y]) · dz[j] = ∂loss/∂z[j]
void delta(vector<double>& dz, const vector<double>& p, int y) {
    for (int j = 0; j < (int)p.size(); j++) {
        double t = j == y ? 1.0 : 0.0;
        dz[j] = «»;
    }
}`,
      python: `# loss = -log(softmax(z)[y]) · dz[j] = ∂loss/∂z[j]
def delta(dz, p, y):
    for j in range(len(p)):
        t = 1.0 if j == y else 0.0
        dz[j] = «»`,
      java: `// loss = -log(softmax(z)[y]) · dz[j] = ∂loss/∂z[j]
static void delta(double[] dz, double[] p, int y) {
    for (int j = 0; j < p.length; j++) {
        double t = (j == y) ? 1.0 : 0.0;
        dz[j] = «»;
    }
}`,
    },
    solucion: { go: 'p[j] - t', rust: 'p[j] - t', cpp: 'p[j] - t', python: 'p[j] - t', java: 'p[j] - t' },
    ref: (v) => v.p[v.j] - v.t,
    casos: () => [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].map((j) => ({ p: [0.1, 0.2, 0.3, 0.4], j, y, t: j === y ? 1 : 0 }))),
    trampas: [
      ['signo', (v) => v.t - v.p[v.j]],
      ['soloCorrecta', (v) => -v.t / v.p[v.j]],
      ['mse', (v) => 2 * (v.p[v.j] - v.t)],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: { signo: 'aprendizaje', mse: 'aprendizaje' },
    aOp: (f) => (p, j, t, y) => f({ p, j, y, t }),
  },
  {
    id: 'paso',
    vars: { w: 'vec', g: 'vec', i: 'int', lr: 'float' },
    tipo: 'float',
    codigo: {
      go: `func step(w, g []float64, lr float64) {
	for i := range w {
		w[i] = «»
	}
}`,
      rust: `fn step(w: &mut [f64], g: &[f64], lr: f64) {
    for i in 0..w.len() {
        w[i] = «»;
    }
}`,
      cpp: `void step(vector<double>& w, const vector<double>& g, double lr) {
    for (int i = 0; i < (int)w.size(); i++)
        w[i] = «»;
}`,
      python: `def step(w, g, lr):
    for i in range(len(w)):
        w[i] = «»`,
      java: `static void step(double[] w, double[] g, double lr) {
    for (int i = 0; i < w.length; i++)
        w[i] = «»;
}`,
    },
    solucion: { go: 'w[i] - lr*g[i]', rust: 'w[i] - lr * g[i]', cpp: 'w[i] - lr * g[i]', python: 'w[i] - lr*g[i]', java: 'w[i] - lr * g[i]' },
    ref: (v) => v.w[v.i] - v.lr * v.g[v.i],
    casos: () => [0, 1, 2].flatMap((i) => [0.5, 0.01].map((lr) => ({ w: [1, -2, 0.5], g: [0.3, -0.4, 0], i, lr }))),
    trampas: [
      ['sube', (v) => v.w[v.i] + v.lr * v.g[v.i]],
      ['sinLr', (v) => v.w[v.i] - v.g[v.i]],
      ['soloPaso', (v) => v.lr * v.g[v.i]],
      ['soloPasoNeg', (v) => -v.lr * v.g[v.i]],
    ],
    // Trampas con gradiente coherente: se pueden entrenar y comparar.
    comparables: { sube: 'aprendizaje', sinLr: 'aprendizaje', soloPaso: 'aprendizaje', soloPasoNeg: 'aprendizaje' },
    aOp: (f) => (w, g, i, lr) => f({ w, g, i, lr }),
  },
];

export const porId = (id) => NUCLEOS.find((n) => n.id === id);

const igual = (a, b) => (Array.isArray(a)
  ? a.length === b.length && a.every((x, i) => igual(x, b[i]))
  : a === b || Object.is(a, b) || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))));

/**
 * Compila y prueba una respuesta.
 * @returns {{ok:true, op:Function, casos:number} | {ok:false, error?:object, contra?:object, trampa?:string}}
 */
export function probar(nucleo, lang, src) {
  let f;
  try {
    f = compilar(src, lang, nucleo.vars, nucleo.tipo);
  } catch (e) {
    if (!e.clave) throw e;
    return { ok: false, error: { clave: e.clave, datos: e.datos, pos: e.pos } };
  }
  const ev = nucleo.evaluar || ((fn, v) => fn(v));
  const casos = nucleo.casos();
  for (const v of casos) {
    const esperado = ev(nucleo.ref, v);
    let obtenido;
    try {
      obtenido = ev(f, v);
    } catch (e) {
      if (!e.clave) throw e;
      // −ln 0: los demás dan infinito y Python lanza ValueError. Es la misma respuesta.
      if (lang === 'python' && nucleo.id === 'perdida' && esperado === Infinity && e.clave === 'dominio' && e.datos.f === 'math.log' && e.datos.x === 0) continue;
      return { ok: false, error: { clave: e.clave, datos: e.datos, pos: e.pos }, contra: { v, esperado }, op: nucleo.aOp(f) };
    }
    if (!igual(esperado, obtenido)) {
      const trampa = nucleo.trampas.find(([, g]) => casos.every((c) => { try { return igual(ev(g, c), ev(f, c)); } catch { return false; } }));
      return { ok: false, contra: { v, esperado, obtenido }, trampa: trampa?.[0], op: nucleo.aOp(f) };
    }
  }
  const op = nucleo.aOp(f);
  if (!coincideReal(nucleo.id, op)) return { ok: false, real: true, op };
  return { ok: true, op, casos: casos.length };
}

/** Segunda red: la operación adaptada, dentro del modelo, con nombres de varias longitudes. */
let base = null;
function pasada(ops) {
  const m = base.m;
  const g = gradVacio();
  let perdida = 0;
  const logits = [];
  for (const { ids, metas } of base.ejemplos) {
    logits.push(...adelante(m, ids, ops).logits);
    perdida += atras(m, g, ids, metas, 0.1, ops);
  }
  const g1 = [...g.E, ...g.O, ...g.Q];
  const w = [...m.E, ...m.O, ...m.Q];
  return [perdida, ...logits, ...g1, ...w.map((_, i) => ops.paso(w, g1, i, 0.3))];
}
function coincideReal(id, op) {
  if (!base) {
    base = { m: crearModelo(crearRng(29)), ejemplos: ['tela', 'comayagua', 'la ceiba'].map(ejemplo) };
    base.ref = pasada(OPS);
  }
  try {
    return igual(base.ref, pasada({ ...OPS, [id]: op }));
  } catch (e) {
    if (!e.clave) throw e;
    return false;
  }
}

/** Reto final: el mismo programa con un error que deja ver un símbolo del futuro. */
export const DEPURAR = {
  funciones: ['escala', 'oculta', 'peso', 'mezcla'],
  error: { id: 'oculta', go: 'j > i+1', rust: 'j > i + 1', cpp: 'j > i + 1', python: 'j > i + 1', java: 'j > i + 1' },
};

/** Archivo completo y compilable con las ocho funciones y sus comprobaciones. */
export function archivo(lang, expr) {
  const f = NUCLEOS.map((n) => n.codigo[lang].replace('«»', expr[n.id] || n.solucion[lang])).join('\n\n');
  if (lang === 'go') {
    return `package main

import (
	"fmt"
	"math"
	"slices"
)

${f}

func main() {
	c := make([]float64, 4)
	matmul(c, []float64{1, 2, 3, 4, 5, 6}, []float64{1, 0, 0, 1, 1, 1}, 2, 3, 2)
	fmt.Printf("%.6f\\n", c)
	s := make([]float64, 4)
	scores(s, c, c, 2, 2)
	causal(s, 2)
	fmt.Printf("%.6f\\n", s)
	p, dz := make([]float64, 2), make([]float64, 2)
	softmax(p, s[2:])
	z := make([]float64, 2)
	mix(z, []float64{1, 0, p[0], p[1]}, []float64{2, 5}, 2, 1)
	fmt.Printf("%.6f\\n", z)
	delta(dz, p, 0)
	fmt.Printf("%.6f %.6f\\n", nll(p, 0), dz)
	step(c, []float64{1, 1, 1, 1}, 0.5)
	fmt.Printf("%.6f\\n", c)
}
`;
  }
  if (lang === 'python') {
    return `import math

${f}

def show(v):
    print(" ".join(f"{x:.6f}" for x in v))


if __name__ == "__main__":
    c, s = [0.0] * 4, [0.0] * 4
    matmul(c, [1, 2, 3, 4, 5, 6], [1, 0, 0, 1, 1, 1], 2, 3, 2)
    show(c)
    scores(s, c, c, 2, 2)
    causal(s, 2)
    show(s)
    p, dz, z = [0.0] * 2, [0.0] * 2, [0.0] * 2
    softmax(p, s[2:])
    mix(z, [1, 0, p[0], p[1]], [2, 5], 2, 1)
    show(z)
    delta(dz, p, 0)
    show([nll(p, 0), *dz])
    step(c, [1, 1, 1, 1], 0.5)
    show(c)
`;
  }
  if (lang === 'java') {
    const cuerpo = f.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n');
    return `import java.util.Locale;

public class Transformer {
${cuerpo}

    static void show(double... v) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < v.length; i++) {
            if (i > 0) sb.append(' ');
            double x = v[i];
            if (Double.isNaN(x)) sb.append("NaN");
            else if (x == Double.POSITIVE_INFINITY) sb.append("inf");
            else if (x == Double.NEGATIVE_INFINITY) sb.append("-inf");
            else sb.append(String.format(Locale.US, "%.6f", x));
        }
        System.out.println(sb);
    }

    public static void main(String[] args) {
        double[] c = new double[4], s = new double[4];
        matmul(c, new double[]{1, 2, 3, 4, 5, 6}, new double[]{1, 0, 0, 1, 1, 1}, 2, 3, 2);
        show(c);
        scores(s, c, c, 2, 2);
        causal(s, 2);
        show(s);
        double[] p = new double[2], dz = new double[2], z = new double[2];
        softmax(p, new double[]{s[2], s[3]});
        mix(z, new double[]{1, 0, p[0], p[1]}, new double[]{2, 5}, 2, 1);
        show(z);
        delta(dz, p, 0);
        show(nll(p, 0), dz[0], dz[1]);
        step(c, new double[]{1, 1, 1, 1}, 0.5);
        show(c);
    }
}
`;
  }
  if (lang === 'rust') {
    return `${f}

fn main() {
    let mut c = vec![0.0; 4];
    matmul(&mut c, &[1.0, 2.0, 3.0, 4.0, 5.0, 6.0], &[1.0, 0.0, 0.0, 1.0, 1.0, 1.0], 2, 3, 2);
    println!("{:.6?}", c);
    let mut s = vec![0.0; 4];
    scores(&mut s, &c, &c, 2, 2);
    causal(&mut s, 2);
    println!("{:.6?}", s);
    let (mut p, mut dz) = (vec![0.0; 2], vec![0.0; 2]);
    softmax(&mut p, &s[2..]);
    let mut z = vec![0.0; 2];
    mix(&mut z, &[1.0, 0.0, p[0], p[1]], &[2.0, 5.0], 2, 1);
    println!("{:.6?}", z);
    delta(&mut dz, &p, 0);
    println!("{:.6} {:.6?}", nll(&p, 0), dz);
    step(&mut c, &[1.0; 4], 0.5);
    println!("{:.6?}", c);
}
`;
  }
  return `#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
using std::vector;

${f}

void show(const vector<double>& v) {
    for (double x : v) std::printf("%.6f ", x);
    std::puts("");
}

int main() {
    vector<double> c(4), s(4), p(2), dz(2);
    matmul(c, {1, 2, 3, 4, 5, 6}, {1, 0, 0, 1, 1, 1}, 2, 3, 2);
    show(c);
    scores(s, c, c, 2, 2);
    causal(s, 2);
    show(s);
    softmax(p, {s[2], s[3]});
    vector<double> z(2);
    mix(z, {1, 0, p[0], p[1]}, {2, 5}, 2, 1);
    show(z);
    delta(dz, p, 0);
    std::printf("%.6f ", nll(p, 0));
    show(dz);
    step(c, {1, 1, 1, 1}, 0.5);
    show(c);
}
`;
}
