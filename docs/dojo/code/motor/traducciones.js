/**
 * Un mismo programa de conteo de pares con FIN en Python, Go, Rust y C++.
 * Cada lenguaje tiene <= 25 líneas, es compilable/ejecutable y expone huecos
 * en tres niveles (indice, linea, orden) con enlaces compartidos entre los cuatro.
 * Módulo puro ESM sin DOM.
 */

export const LENGUAJES = ['python', 'go', 'rust', 'cpp'];

export const TRADUCCIONES = {
  python: {
    id: 'python',
    nombre: 'Python',
    extension: 'py',
    comentarioClave: null,
    foco: { desde: 6, hasta: 11 },
    huecos: {
      indice: {
        nivel: 'indice',
        correcta: 'i + 1',
        opciones: ['i + 1', 'i', 'i - 1', 'i + 2'],
        explicaciones: {
          'i': 'trad.err.indice.mismo',
          'i - 1': 'trad.err.indice.anterior',
          'i + 2': 'trad.err.indice.salto',
        },
      },
      linea: {
        nivel: 'linea',
        correcta: 'tabla[de][sig] = tabla[de].get(sig, 0) + 1',
        opciones: [
          'tabla[de][sig] = tabla[de].get(sig, 0) + 1',
          'tabla[de][sig] = 1',
          'tabla[sig][de] = tabla[sig].get(de, 0) + 1',
          'tabla[de][sig] = tabla[de].get(sig, 1) + 1',
        ],
        explicaciones: {
          'tabla[de][sig] = 1': 'trad.err.linea.sobrescribe',
          'tabla[sig][de] = tabla[sig].get(de, 0) + 1': 'trad.err.linea.invertido',
          'tabla[de][sig] = tabla[de].get(sig, 1) + 1': 'trad.err.linea.baseUno',
        },
      },
      orden: {
        nivel: 'orden',
        correcta: 'for i in range(len(letras) - 1):',
        opciones: [
          'for i in range(len(letras) - 1):',
          'for i in range(len(letras)):',
          'for i in range(1, len(letras) - 1):',
          'for i in range(len(letras) - 2):',
        ],
        explicaciones: {
          'for i in range(len(letras)):': 'trad.err.orden.desborde',
          'for i in range(1, len(letras) - 1):': 'trad.err.orden.saltaInicio',
          'for i in range(len(letras) - 2):': 'trad.err.orden.sinFin',
        },
      },
    },
    lineas: [
      { partes: [{ txt: 'import sys' }] },
      { partes: [{ txt: '' }] },
      { partes: [{ txt: 'def contar(palabra):' }] },
      { partes: [{ txt: '    letras = list(palabra) + ["FIN"]', enlace: 'preparar' }] },
      { partes: [{ txt: '    tabla = {}', enlace: 'tabla' }] },
      { partes: [{ txt: '    ' }, { txt: 'for i in range(len(letras) - 1):', enlace: 'bucle', hueco: 'orden' }] },
      { partes: [{ txt: '        de = letras[i]', enlace: 'actual' }] },
      { partes: [{ txt: '        sig = letras[', enlace: 'siguiente' }, { txt: 'i + 1', enlace: 'siguiente', hueco: 'indice' }, { txt: ']', enlace: 'siguiente' }] },
      { partes: [{ txt: '        if de not in tabla:', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '            tabla[de] = {}', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '        ' }, { txt: 'tabla[de][sig] = tabla[de].get(sig, 0) + 1', enlace: 'sumar', hueco: 'linea' }] },
      { partes: [{ txt: '    return tabla' }] },
      { partes: [{ txt: '' }] },
      { partes: [{ txt: 't = contar(sys.argv[1])' }] },
      { partes: [{ txt: 'for de, fila in t.items():', enlace: 'imprimir' }] },
      { partes: [{ txt: '    pares = " ".join(f"{k}={v}" for k, v in fila.items())', enlace: 'imprimir' }] },
      { partes: [{ txt: '    print(f"{de}: {pares}")', enlace: 'imprimir' }] },
    ],
  },

  go: {
    id: 'go',
    nombre: 'Go',
    extension: 'go',
    comentarioClave: 'trad.nota.go.slices',
    foco: { desde: 8, hasta: 17 },
    huecos: {
      indice: {
        nivel: 'indice',
        correcta: 'i+1',
        opciones: ['i+1', 'i', 'i-1', 'i+2'],
        explicaciones: {
          'i': 'trad.err.indice.mismo',
          'i-1': 'trad.err.indice.anterior',
          'i+2': 'trad.err.indice.salto',
        },
      },
      linea: {
        nivel: 'linea',
        correcta: 'tabla[de][sig]++',
        opciones: [
          'tabla[de][sig]++',
          'tabla[de][sig] = 1',
          'tabla[de][sig] += 2',
          'tabla[sig][de]++',
        ],
        explicaciones: {
          'tabla[de][sig] = 1': 'trad.err.linea.sobrescribe',
          'tabla[de][sig] += 2': 'trad.err.linea.doble',
          'tabla[sig][de]++': 'trad.err.linea.invertido',
        },
      },
      orden: {
        nivel: 'orden',
        correcta: 'for i := 0; i < len(letras)-1; i++ {',
        opciones: [
          'for i := 0; i < len(letras)-1; i++ {',
          'for i := 0; i < len(letras); i++ {',
          'for i := 1; i < len(letras)-1; i++ {',
          'for i := 0; i < len(letras)-2; i++ {',
        ],
        explicaciones: {
          'for i := 0; i < len(letras); i++ {': 'trad.err.orden.desborde',
          'for i := 1; i < len(letras)-1; i++ {': 'trad.err.orden.saltaInicio',
          'for i := 0; i < len(letras)-2; i++ {': 'trad.err.orden.sinFin',
        },
      },
    },
    lineas: [
      { partes: [{ txt: 'package main' }] },
      { partes: [{ txt: 'import ("fmt"; "os"; "strings")' }] },
      { partes: [{ txt: 'func main() {' }] },
      { partes: [{ txt: '    letras := append(strings.Split(os.Args[1], ""), "FIN")', enlace: 'preparar' }] },
      { partes: [{ txt: '    orden := []string{}', enlace: 'tabla' }] },
      { partes: [{ txt: '    tabla := map[string]map[string]int{}', enlace: 'tabla' }] },
      { partes: [{ txt: '    subOrden := map[string][]string{}', enlace: 'tabla' }] },
      { partes: [{ txt: '    ' }, { txt: 'for i := 0; i < len(letras)-1; i++ {', enlace: 'bucle', hueco: 'orden' }] },
      { partes: [{ txt: '        de := letras[i]', enlace: 'actual' }] },
      { partes: [{ txt: '        sig := letras[', enlace: 'siguiente' }, { txt: 'i+1', enlace: 'siguiente', hueco: 'indice' }, { txt: ']', enlace: 'siguiente' }] },
      { partes: [{ txt: '        if tabla[de] == nil {', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '            orden = append(orden, de)', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '            tabla[de] = map[string]int{}', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '        }' }] },
      { partes: [{ txt: '        if tabla[de][sig] == 0 { subOrden[de] = append(subOrden[de], sig) }' }] },
      { partes: [{ txt: '        ' }, { txt: 'tabla[de][sig]++', enlace: 'sumar', hueco: 'linea' }] },
      { partes: [{ txt: '    }' }] },
      { partes: [{ txt: '    for _, de := range orden {', enlace: 'imprimir' }] },
      { partes: [{ txt: '        var ps []string', enlace: 'imprimir' }] },
      { partes: [{ txt: '        for _, k := range subOrden[de] {', enlace: 'imprimir' }] },
      { partes: [{ txt: '            ps = append(ps, fmt.Sprintf("%s=%d", k, tabla[de][k]))', enlace: 'imprimir' }] },
      { partes: [{ txt: '        }' }] },
      { partes: [{ txt: '        fmt.Printf("%s: %s\\n", de, strings.Join(ps, " "))', enlace: 'imprimir' }] },
      { partes: [{ txt: '    }' }] },
      { partes: [{ txt: '}' }] },
    ],
  },

  rust: {
    id: 'rust',
    nombre: 'Rust',
    extension: 'rs',
    comentarioClave: 'trad.nota.rust.propiedad',
    foco: { desde: 7, hasta: 19 },
    huecos: {
      indice: {
        nivel: 'indice',
        correcta: 'i + 1',
        opciones: ['i + 1', 'i', 'i - 1', 'i + 2'],
        explicaciones: {
          'i': 'trad.err.indice.mismo',
          'i - 1': 'trad.err.indice.anterior',
          'i + 2': 'trad.err.indice.salto',
        },
      },
      linea: {
        nivel: 'linea',
        correcta: '*n += 1;',
        opciones: ['*n += 1;', '*n = 1;', '*n += 2;', 'n += 1;'],
        explicaciones: {
          '*n = 1;': 'trad.err.linea.sobrescribe',
          '*n += 2;': 'trad.err.linea.doble',
          'n += 1;': 'trad.err.linea.rustDesref',
        },
      },
      orden: {
        nivel: 'orden',
        correcta: 'for i in 0..letras.len() - 1 {',
        opciones: [
          'for i in 0..letras.len() - 1 {',
          'for i in 0..letras.len() {',
          'for i in 1..letras.len() - 1 {',
          'for i in 0..letras.len() - 2 {',
        ],
        explicaciones: {
          'for i in 0..letras.len() {': 'trad.err.orden.desborde',
          'for i in 1..letras.len() - 1 {': 'trad.err.orden.saltaInicio',
          'for i in 0..letras.len() - 2 {': 'trad.err.orden.sinFin',
        },
      },
    },
    lineas: [
      { partes: [{ txt: 'use std::env;' }] },
      { partes: [{ txt: 'fn main() {' }] },
      { partes: [{ txt: '    let palabra = env::args().nth(1).unwrap();' }] },
      { partes: [{ txt: '    let mut letras: Vec<String> = palabra.chars().map(|c| c.to_string()).collect();', enlace: 'preparar' }] },
      { partes: [{ txt: '    letras.push("FIN".to_string());', enlace: 'preparar' }] },
      { partes: [{ txt: '    let mut tabla: Vec<(String, Vec<(String, usize)>)> = Vec::new();', enlace: 'tabla' }] },
      { partes: [{ txt: '    ' }, { txt: 'for i in 0..letras.len() - 1 {', enlace: 'bucle', hueco: 'orden' }] },
      { partes: [{ txt: '        let de = &letras[i];', enlace: 'actual' }] },
      { partes: [{ txt: '        let sig = &letras[', enlace: 'siguiente' }, { txt: 'i + 1', enlace: 'siguiente', hueco: 'indice' }, { txt: '];', enlace: 'siguiente' }] },
      { partes: [{ txt: '        let fila = match tabla.iter_mut().find(|(k, _)| k == de) {', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '            Some((_, f)) => f,', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '            None => { tabla.push((de.clone(), Vec::new())); &mut tabla.last_mut().unwrap().1 }', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '        };' }] },
      { partes: [{ txt: '        if let Some((_, n)) = fila.iter_mut().find(|(k, _)| k == sig) {' }] },
      { partes: [{ txt: '            ' }, { txt: '*n += 1;', enlace: 'sumar', hueco: 'linea' }] },
      { partes: [{ txt: '        } else {' }] },
      { partes: [{ txt: '            fila.push((sig.clone(), 1));' }] },
      { partes: [{ txt: '        }' }] },
      { partes: [{ txt: '    }' }] },
      { partes: [{ txt: '    for (de, fila) in &tabla {', enlace: 'imprimir' }] },
      { partes: [{ txt: '        let ps: Vec<String> = fila.iter().map(|(k, v)| format!("{k}={v}")).collect();', enlace: 'imprimir' }] },
      { partes: [{ txt: '        println!("{de}: {}", ps.join(" "));', enlace: 'imprimir' }] },
      { partes: [{ txt: '    }' }] },
      { partes: [{ txt: '}' }] },
    ],
  },

  cpp: {
    id: 'cpp',
    nombre: 'C++',
    extension: 'cpp',
    comentarioClave: 'trad.nota.cpp.vector',
    foco: { desde: 10, hasta: 21 },
    huecos: {
      indice: {
        nivel: 'indice',
        correcta: 'i + 1',
        opciones: ['i + 1', 'i', 'i - 1', 'i + 2'],
        explicaciones: {
          'i': 'trad.err.indice.mismo',
          'i - 1': 'trad.err.indice.anterior',
          'i + 2': 'trad.err.indice.salto',
        },
      },
      linea: {
        nivel: 'linea',
        correcta: 'else fila[j].second++;',
        opciones: [
          'else fila[j].second++;',
          'else fila[j].second = 1;',
          'else fila[j].second += 2;',
          'else fila[j].first++;',
        ],
        explicaciones: {
          'else fila[j].second = 1;': 'trad.err.linea.sobrescribe',
          'else fila[j].second += 2;': 'trad.err.linea.doble',
          'else fila[j].first++;': 'trad.err.linea.cppTipo',
        },
      },
      orden: {
        nivel: 'orden',
        correcta: 'for (size_t i = 0; i + 1 < letras.size(); i++) {',
        opciones: [
          'for (size_t i = 0; i + 1 < letras.size(); i++) {',
          'for (size_t i = 0; i < letras.size(); i++) {',
          'for (size_t i = 1; i + 1 < letras.size(); i++) {',
          'for (size_t i = 0; i + 2 < letras.size(); i++) {',
        ],
        explicaciones: {
          'for (size_t i = 0; i < letras.size(); i++) {': 'trad.err.orden.desborde',
          'for (size_t i = 1; i + 1 < letras.size(); i++) {': 'trad.err.orden.saltaInicio',
          'for (size_t i = 0; i + 2 < letras.size(); i++) {': 'trad.err.orden.sinFin',
        },
      },
    },
    lineas: [
      { partes: [{ txt: '#include <iostream>' }] },
      { partes: [{ txt: '#include <string>' }] },
      { partes: [{ txt: '#include <vector>' }] },
      { partes: [{ txt: 'using namespace std;' }] },
      { partes: [{ txt: 'int main(int argc, char** argv) {' }] },
      { partes: [{ txt: '    vector<string> letras;', enlace: 'preparar' }] },
      { partes: [{ txt: '    for (char c : string(argv[1])) letras.push_back(string(1, c));', enlace: 'preparar' }] },
      { partes: [{ txt: '    letras.push_back("FIN");', enlace: 'preparar' }] },
      { partes: [{ txt: '    vector<pair<string, vector<pair<string, int>>>> tabla;', enlace: 'tabla' }] },
      { partes: [{ txt: '    ' }, { txt: 'for (size_t i = 0; i + 1 < letras.size(); i++) {', enlace: 'bucle', hueco: 'orden' }] },
      { partes: [{ txt: '        string de = letras.at(i);', enlace: 'actual' }] },
      { partes: [{ txt: '        string sig = letras.at(', enlace: 'siguiente' }, { txt: 'i + 1', enlace: 'siguiente', hueco: 'indice' }, { txt: ');', enlace: 'siguiente' }] },
      { partes: [{ txt: '        size_t f = 0;', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '        while (f < tabla.size() && tabla[f].first != de) f++;', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '        if (f == tabla.size()) tabla.push_back({de, {}});', enlace: 'nueva_fila' }] },
      { partes: [{ txt: '        auto& fila = tabla[f].second;' }] },
      { partes: [{ txt: '        size_t j = 0;' }] },
      { partes: [{ txt: '        while (j < fila.size() && fila[j].first != sig) j++;' }] },
      { partes: [{ txt: '        if (j == fila.size()) fila.push_back({sig, 1});' }] },
      { partes: [{ txt: '        ' }, { txt: 'else fila[j].second++;', enlace: 'sumar', hueco: 'linea' }] },
      { partes: [{ txt: '    }' }] },
      { partes: [{ txt: '    for (auto& [de, fila] : tabla) {', enlace: 'imprimir' }] },
      { partes: [{ txt: '        cout << de << ":"; for (auto& [k, v] : fila) cout << " " << k << "=" << v; cout << "\\n";', enlace: 'imprimir' }] },
      { partes: [{ txt: '    }' }] },
      { partes: [{ txt: '}' }] },
    ],
  },
};

/**
 * Arma el texto completo del programa para un lenguaje, sustituyendo los huecos indicados.
 * @param {'python' | 'go' | 'rust' | 'cpp'} lenguaje
 * @param {Record<string, string>} [elecciones]
 * @returns {string}
 */
export function armar(lenguaje, elecciones = {}) {
  const tr = TRADUCCIONES[lenguaje];
  if (!tr) throw new Error(`Lenguaje desconocido: ${lenguaje}`);

  return tr.lineas
    .map((linea) =>
      linea.partes
        .map((p) => {
          if (p.hueco && Object.prototype.hasOwnProperty.call(elecciones, p.hueco)) {
            return elecciones[p.hueco];
          }
          return p.txt;
        })
        .join(''),
    )
    .join('\n') + '\n';
}

/**
 * Formatea una tabla de contar() en el mismo formato que imprimen los cuatro programas.
 * @param {Record<string, Record<string, number>>} tabla
 * @param {string} [finChar]
 * @returns {string}
 */
export function formatearTabla(tabla, finChar = '\u0003') {
  const filas = [];
  for (const [de, fila] of Object.entries(tabla)) {
    const pares = Object.entries(fila)
      .map(([k, v]) => `${k === finChar ? 'FIN' : k}=${v}`)
      .join(' ');
    filas.push(`${de}: ${pares}`);
  }
  return filas.join('\n') + '\n';
}

function lineaDeHueco(tr, huecoId) {
  for (let i = 0; i < tr.lineas.length; i++) {
    if (tr.lineas[i].partes.some((p) => p.hueco === huecoId)) return i + 1;
  }
  return tr.foco.desde;
}

/**
 * Simula sin ejecutar código qué produciría el programa del lenguaje elegido
 * con las elecciones de huecos dadas sobre una palabra.
 * @param {'python' | 'go' | 'rust' | 'cpp'} lenguaje
 * @param {Record<string, string>} elecciones
 * @param {string} palabra
 * @returns {{ tabla: Record<string, Record<string, number>> } | { error: 'indice' | 'compilar', linea: number }}
 */
export function simular(lenguaje, elecciones = {}, palabra = 'banana') {
  const tr = TRADUCCIONES[lenguaje];
  if (!tr) throw new Error(`Lenguaje desconocido: ${lenguaje}`);

  const opIndice = elecciones.indice ?? tr.huecos.indice.correcta;
  const opLinea = elecciones.linea ?? tr.huecos.linea.correcta;
  const opOrden = elecciones.orden ?? tr.huecos.orden.correcta;

  const linIndice = lineaDeHueco(tr, 'indice');
  const linLinea = lineaDeHueco(tr, 'linea');

  // 1) Errores de compilación reales
  if (lenguaje === 'rust' && opLinea === 'n += 1;') {
    return { error: 'compilar', linea: linLinea };
  }
  if (lenguaje === 'cpp' && opLinea === 'else fila[j].first++;') {
    return { error: 'compilar', linea: linLinea };
  }

  // 2) Tokens de la palabra con marcador FIN (\u0003)
  const FIN = '\u0003';
  const letras = [...Array.from(String(palabra ?? '')), FIN];

  // 3) Límites del bucle según opción de orden
  let inicio = 0;
  let fin = letras.length - 1;
  if (opOrden === tr.huecos.orden.opciones[1]) {
    fin = letras.length;
  } else if (opOrden === tr.huecos.orden.opciones[2]) {
    inicio = 1;
  } else if (opOrden === tr.huecos.orden.opciones[3]) {
    fin = Math.max(0, letras.length - 2);
  }

  // 4) Desplazamiento de índice según opción de indice
  let delta = 1;
  const indNorm = opIndice.replace(/\s+/g, '');
  if (indNorm === 'i') delta = 0;
  else if (indNorm === 'i-1') delta = -1;
  else if (indNorm === 'i+2') delta = 2;

  // 5) Modo de conteo según opción de linea
  let modoLinea = 'normal';
  if (opLinea === tr.huecos.linea.opciones[1]) {
    modoLinea = 'sobrescribe';
  } else if (opLinea === tr.huecos.linea.opciones[2]) {
    modoLinea = lenguaje === 'python' ? 'invertido' : 'doble';
  } else if (opLinea === tr.huecos.linea.opciones[3]) {
    modoLinea = lenguaje === 'python' ? 'baseUno' : 'invertido';
  }

  const tabla = {};
  for (let i = inicio; i < fin; i++) {
    if (i < 0 || i >= letras.length) {
      return { error: 'indice', linea: linIndice };
    }
    const de = letras[i];
    let idxSig = i + delta;
    if (lenguaje === 'python') {
      if (idxSig < 0) idxSig = letras.length + idxSig;
      if (idxSig < 0 || idxSig >= letras.length) {
        return { error: 'indice', linea: linIndice };
      }
    } else if (idxSig < 0 || idxSig >= letras.length) {
      return { error: 'indice', linea: linIndice };
    }
    const sig = letras[idxSig];

    if (!Object.prototype.hasOwnProperty.call(tabla, de)) {
      tabla[de] = {};
    }

    if (modoLinea === 'invertido') {
      if (!Object.prototype.hasOwnProperty.call(tabla, sig)) {
        return { error: 'indice', linea: linLinea };
      }
      if (!Object.prototype.hasOwnProperty.call(tabla[sig], de)) {
        tabla[sig][de] = 0;
      }
      tabla[sig][de] += 1;
    } else if (modoLinea === 'sobrescribe') {
      tabla[de][sig] = 1;
    } else if (modoLinea === 'baseUno') {
      const prev = Object.prototype.hasOwnProperty.call(tabla[de], sig) ? tabla[de][sig] : 1;
      tabla[de][sig] = prev + 1;
    } else if (modoLinea === 'doble') {
      if (lenguaje === 'go') {
        if (!Object.prototype.hasOwnProperty.call(tabla[de], sig)) tabla[de][sig] = 0;
        tabla[de][sig] += 2;
      } else {
        // En Rust y C++: primera vez inserta 1; repetidas suman 2
        if (!Object.prototype.hasOwnProperty.call(tabla[de], sig)) {
          tabla[de][sig] = 1;
        } else {
          tabla[de][sig] += 2;
        }
      }
    } else {
      if (!Object.prototype.hasOwnProperty.call(tabla[de], sig)) {
        tabla[de][sig] = 0;
      }
      tabla[de][sig] += 1;
    }
  }

  return { tabla };
}
