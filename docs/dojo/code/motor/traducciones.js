/**
 * Programas equivalentes en Python, Go, Rust y C++ que cuentan pares con FIN
 * en orden de primera aparición. ≤ 25 líneas, legibles e idiomáticos.
 * Cada línea usa `{ partes: [{ txt, enlace?, hueco? }] }` para iluminar
 * operaciones equivalentes entre lenguajes.
 */

export const LENGUAJES_DESTINO = ['go', 'rust', 'cpp'];

export const NOTA_LENGUAJE = {
  go: 'nota.go.slices',
  rust: 'nota.rust.propiedad',
  cpp: 'nota.cpp.vector',
};

export const PYTHON_BASE = [
  { partes: [{ txt: 'def contar(palabra):', enlace: 'fn' }] },
  { partes: [{ txt: '    letras = list(palabra) + ["FIN"]', enlace: 'fin' }] },
  { partes: [{ txt: '    tabla = {}', enlace: 'tabla' }] },
  { partes: [{ txt: '    for i in range(len(letras) - 1):', enlace: 'bucle' }] },
  { partes: [{ txt: '        de, a = letras[i], letras[i + 1]', enlace: 'par' }] },
  { partes: [{ txt: '        if de not in tabla:', enlace: 'init' }] },
  { partes: [{ txt: '            tabla[de] = {}', enlace: 'init' }] },
  { partes: [{ txt: '        tabla[de][a] = tabla[de].get(a, 0) + 1', enlace: 'sumar' }] },
  { partes: [{ txt: '    return tabla', enlace: 'ret' }] },
];

const PLANTILLAS = {
  go: {
    indice: {
      lineas: [
        { partes: [{ txt: 'func contar(palabra string) []Fila {', enlace: 'fn' }] },
        { partes: [{ txt: '    letras := append(strings.Split(palabra, ""), "FIN")', enlace: 'fin' }] },
        { partes: [{ txt: '    tabla := []Fila{}', enlace: 'tabla' }] },
        { partes: [{ txt: '    for i := 0; i < len(letras)-1; i++ {', enlace: 'bucle' }] },
        {
          partes: [
            { txt: '        de, a := letras[i], letras[', enlace: 'par' },
            { hueco: 'go-idx', enlace: 'par' },
            { txt: ']', enlace: 'par' },
          ],
        },
        { partes: [{ txt: '        tabla = sumarPar(tabla, de, a)', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    return tabla', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'go-idx',
        correcta: 'i + 1',
        opciones: ['i + 1', 'i', 'i - 1', 'len(letras)'],
        explicacion: {
          i: 'err.idx.mismo',
          'i - 1': 'err.idx.anterior',
          'len(letras)': 'err.idx.fuera',
        },
      },
    },
    linea: {
      lineas: [
        { partes: [{ txt: 'func contar(palabra string) []Fila {', enlace: 'fn' }] },
        { partes: [{ txt: '    letras := append(strings.Split(palabra, ""), "FIN")', enlace: 'fin' }] },
        { partes: [{ txt: '    tabla := []Fila{}', enlace: 'tabla' }] },
        { partes: [{ txt: '    for i := 0; i < len(letras)-1; i++ {', enlace: 'bucle' }] },
        { partes: [{ txt: '        de, a := letras[i], letras[i+1]', enlace: 'par' }] },
        { partes: [{ txt: '        ', enlace: 'sumar' }, { hueco: 'go-lin', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    return tabla', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'go-lin',
        correcta: 'tabla = sumarPar(tabla, de, a)',
        opciones: [
          'tabla = sumarPar(tabla, de, a)',
          'tabla = sumarPar(tabla, a, de)',
          'tabla = sumarPar(tabla, de, de)',
          'return tabla',
        ],
        explicacion: {
          'tabla = sumarPar(tabla, a, de)': 'err.lin.invertido',
          'tabla = sumarPar(tabla, de, de)': 'err.lin.repetido',
          'return tabla': 'err.lin.corte',
        },
      },
    },
    orden: {
      lineas: [
        { partes: [{ txt: 'func contar(palabra string) []Fila {', enlace: 'fn' }] },
        { partes: [{ txt: '    letras := append(strings.Split(palabra, ""), "FIN")', enlace: 'fin' }] },
        { partes: [{ txt: '    tabla := []Fila{}', enlace: 'tabla' }] },
        { partes: [{ txt: '    ', enlace: 'bucle' }, { hueco: 'go-ord', enlace: 'bucle' }] },
        { partes: [{ txt: '        de, a := letras[i], letras[i+1]', enlace: 'par' }] },
        { partes: [{ txt: '        tabla = sumarPar(tabla, de, a)', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    return tabla', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'go-ord',
        correcta: 'for i := 0; i < len(letras)-1; i++ {',
        opciones: [
          'for i := 0; i < len(letras)-1; i++ {',
          'for i := 0; i < len(letras); i++ {',
          'for i := 1; i < len(letras)-1; i++ {',
        ],
        explicacion: {
          'for i := 0; i < len(letras); i++ {': 'err.ord.fuera',
          'for i := 1; i < len(letras)-1; i++ {': 'err.ord.faltaPrimera',
        },
      },
    },
  },
  rust: {
    indice: {
      lineas: [
        { partes: [{ txt: 'fn contar(palabra: &str) -> Vec<Fila> {', enlace: 'fn' }] },
        { partes: [{ txt: '    let mut letras: Vec<String> = palabra.chars().map(|c| c.to_string()).collect();', enlace: 'fin' }] },
        { partes: [{ txt: '    letras.push("FIN".to_string());', enlace: 'fin' }] },
        { partes: [{ txt: '    let mut tabla: Vec<Fila> = Vec::new();', enlace: 'tabla' }] },
        { partes: [{ txt: '    for i in 0..letras.len() - 1 {', enlace: 'bucle' }] },
        {
          partes: [
            { txt: '        let (de, a) = (&letras[i], &letras[', enlace: 'par' },
            { hueco: 'rs-idx', enlace: 'par' },
            { txt: ']);', enlace: 'par' },
          ],
        },
        { partes: [{ txt: '        sumar_par(&mut tabla, de, a);', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    tabla', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'rs-idx',
        correcta: 'i + 1',
        opciones: ['i + 1', 'i', 'i - 1', 'letras.len()'],
        explicacion: {
          i: 'err.idx.mismo',
          'i - 1': 'err.idx.anterior',
          'letras.len()': 'err.idx.fuera',
        },
      },
    },
    linea: {
      lineas: [
        { partes: [{ txt: 'fn contar(palabra: &str) -> Vec<Fila> {', enlace: 'fn' }] },
        { partes: [{ txt: '    let mut letras: Vec<String> = palabra.chars().map(|c| c.to_string()).collect();', enlace: 'fin' }] },
        { partes: [{ txt: '    letras.push("FIN".to_string());', enlace: 'fin' }] },
        { partes: [{ txt: '    let mut tabla: Vec<Fila> = Vec::new();', enlace: 'tabla' }] },
        { partes: [{ txt: '    for i in 0..letras.len() - 1 {', enlace: 'bucle' }] },
        { partes: [{ txt: '        let (de, a) = (&letras[i], &letras[i + 1]);', enlace: 'par' }] },
        { partes: [{ txt: '        ', enlace: 'sumar' }, { hueco: 'rs-lin', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    tabla', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'rs-lin',
        correcta: 'sumar_par(&mut tabla, de, a);',
        opciones: [
          'sumar_par(&mut tabla, de, a);',
          'sumar_par(&mut tabla, a, de);',
          'sumar_par(&mut tabla, de, de);',
          'return tabla;',
        ],
        explicacion: {
          'sumar_par(&mut tabla, a, de);': 'err.lin.invertido',
          'sumar_par(&mut tabla, de, de);': 'err.lin.repetido',
          'return tabla;': 'err.lin.corte',
        },
      },
    },
    orden: {
      lineas: [
        { partes: [{ txt: 'fn contar(palabra: &str) -> Vec<Fila> {', enlace: 'fn' }] },
        { partes: [{ txt: '    let mut letras: Vec<String> = palabra.chars().map(|c| c.to_string()).collect();', enlace: 'fin' }] },
        { partes: [{ txt: '    letras.push("FIN".to_string());', enlace: 'fin' }] },
        { partes: [{ txt: '    let mut tabla: Vec<Fila> = Vec::new();', enlace: 'tabla' }] },
        { partes: [{ txt: '    ', enlace: 'bucle' }, { hueco: 'rs-ord', enlace: 'bucle' }] },
        { partes: [{ txt: '        let (de, a) = (&letras[i], &letras[i + 1]);', enlace: 'par' }] },
        { partes: [{ txt: '        sumar_par(&mut tabla, de, a);', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    tabla', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'rs-ord',
        correcta: 'for i in 0..letras.len() - 1 {',
        opciones: [
          'for i in 0..letras.len() - 1 {',
          'for i in 0..letras.len() {',
          'for i in 1..letras.len() - 1 {',
        ],
        explicacion: {
          'for i in 0..letras.len() {': 'err.ord.fuera',
          'for i in 1..letras.len() - 1 {': 'err.ord.faltaPrimera',
        },
      },
    },
  },
  cpp: {
    indice: {
      lineas: [
        { partes: [{ txt: 'std::vector<Fila> contar(const std::string& palabra) {', enlace: 'fn' }] },
        { partes: [{ txt: '    std::vector<std::string> letras;', enlace: 'fin' }] },
        { partes: [{ txt: '    for (char c : palabra) letras.push_back(std::string(1, c));', enlace: 'fin' }] },
        { partes: [{ txt: '    letras.push_back("FIN");', enlace: 'fin' }] },
        { partes: [{ txt: '    std::vector<Fila> tabla;', enlace: 'tabla' }] },
        { partes: [{ txt: '    for (size_t i = 0; i + 1 < letras.size(); ++i) {', enlace: 'bucle' }] },
        {
          partes: [
            { txt: '        sumar_par(tabla, letras[i], letras[', enlace: 'par' },
            { hueco: 'cpp-idx', enlace: 'par' },
            { txt: ']);', enlace: 'par' },
          ],
        },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    return tabla;', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'cpp-idx',
        correcta: 'i + 1',
        opciones: ['i + 1', 'i', 'i - 1', 'letras.size()'],
        explicacion: {
          i: 'err.idx.mismo',
          'i - 1': 'err.idx.anterior',
          'letras.size()': 'err.idx.fuera',
        },
      },
    },
    linea: {
      lineas: [
        { partes: [{ txt: 'std::vector<Fila> contar(const std::string& palabra) {', enlace: 'fn' }] },
        { partes: [{ txt: '    std::vector<std::string> letras;', enlace: 'fin' }] },
        { partes: [{ txt: '    for (char c : palabra) letras.push_back(std::string(1, c));', enlace: 'fin' }] },
        { partes: [{ txt: '    letras.push_back("FIN");', enlace: 'fin' }] },
        { partes: [{ txt: '    std::vector<Fila> tabla;', enlace: 'tabla' }] },
        { partes: [{ txt: '    for (size_t i = 0; i + 1 < letras.size(); ++i) {', enlace: 'bucle' }] },
        { partes: [{ txt: '        ', enlace: 'sumar' }, { hueco: 'cpp-lin', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    return tabla;', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'cpp-lin',
        correcta: 'sumar_par(tabla, letras[i], letras[i + 1]);',
        opciones: [
          'sumar_par(tabla, letras[i], letras[i + 1]);',
          'sumar_par(tabla, letras[i + 1], letras[i]);',
          'sumar_par(tabla, letras[i], letras[i]);',
          'return tabla;',
        ],
        explicacion: {
          'sumar_par(tabla, letras[i + 1], letras[i]);': 'err.lin.invertido',
          'sumar_par(tabla, letras[i], letras[i]);': 'err.lin.repetido',
          'return tabla;': 'err.lin.corte',
        },
      },
    },
    orden: {
      lineas: [
        { partes: [{ txt: 'std::vector<Fila> contar(const std::string& palabra) {', enlace: 'fn' }] },
        { partes: [{ txt: '    std::vector<std::string> letras;', enlace: 'fin' }] },
        { partes: [{ txt: '    for (char c : palabra) letras.push_back(std::string(1, c));', enlace: 'fin' }] },
        { partes: [{ txt: '    letras.push_back("FIN");', enlace: 'fin' }] },
        { partes: [{ txt: '    std::vector<Fila> tabla;', enlace: 'tabla' }] },
        { partes: [{ txt: '    ', enlace: 'bucle' }, { hueco: 'cpp-ord', enlace: 'bucle' }] },
        { partes: [{ txt: '        sumar_par(tabla, letras[i], letras[i + 1]);', enlace: 'sumar' }] },
        { partes: [{ txt: '    }', enlace: 'bucle' }] },
        { partes: [{ txt: '    return tabla;', enlace: 'ret' }] },
        { partes: [{ txt: '}', enlace: 'fn' }] },
      ],
      hueco: {
        id: 'cpp-ord',
        correcta: 'for (size_t i = 0; i + 1 < letras.size(); ++i) {',
        opciones: [
          'for (size_t i = 0; i + 1 < letras.size(); ++i) {',
          'for (size_t i = 0; i < letras.size(); ++i) {',
          'for (size_t i = 1; i + 1 < letras.size(); ++i) {',
        ],
        explicacion: {
          'for (size_t i = 0; i < letras.size(); ++i) {': 'err.ord.fuera',
          'for (size_t i = 1; i + 1 < letras.size(); ++i) {': 'err.ord.faltaPrimera',
        },
      },
    },
  },
};

export function nivelPorPuesto(puesto) {
  if (puesto === 7) return 'indice';
  if (puesto === 8) return 'linea';
  return 'orden';
}

export function plantillaCodigo(lenguaje, nivel = 'indice') {
  const lang = PLANTILLAS[lenguaje] ? lenguaje : 'go';
  const pack = PLANTILLAS[lang][nivel] || PLANTILLAS[lang].indice;
  return pack;
}

export function huecoPrincipal(lenguaje, nivel = 'indice') {
  return plantillaCodigo(lenguaje, nivel).hueco;
}

export function armar(lenguaje, elecciones = {}, nivel = 'indice') {
  const pack = plantillaCodigo(lenguaje, nivel);
  return pack.lineas
    .map((linea) =>
      linea.partes
        .map((p) => {
          if (p.hueco) {
            return elecciones[p.hueco] ?? pack.hueco.correcta;
          }
          return p.txt || '';
        })
        .join(''),
    )
    .join('\n');
}
