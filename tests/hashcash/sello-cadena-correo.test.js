import test from 'node:test';
import assert from 'node:assert/strict';
import {
  verificarSello,
  acunarSello,
  minarTanda,
  crearPrefijoSello,
  parsearSello,
} from '../../docs/academy/math/cryptography/hashcash/nucleo/sello.js';
import {
  objetivoDesdeBits,
  objetivoContinuo,
  crearCadena,
  validarCadena,
  reminarDesde,
} from '../../docs/academy/math/cryptography/hashcash/nucleo/cadena.js';
import { tablaCasosCorreo } from '../../docs/academy/math/cryptography/hashcash/nucleo/correo.js';

test('el sello real de la nota verifica y cambiar cualquier carácter lo invalida', () => {
  const selloNota = '1:20:261227:k@ejemplo.test::NcWu5vm3uHdwOlLX:E1Zq';
  const v = verificarSello(selloNota, { recursoEsperado: 'k@ejemplo.test', bitsMinimos: 20 });
  assert.equal(v.valido, true);
  assert.equal(v.motivo, 'ok');
  assert.equal(v.ceros, 20);
  assert.equal(v.hex, '00000ef2aedee888582a7934d40f95858472b1fb');
  assert.equal(v.bits.length, 160);
  assert.equal(v.bits.slice(0, 20).every((x) => x === 0), true);
  assert.equal(v.bits[20], 1);

  // Acepta también prefijo X-Hashcash:
  assert.equal(verificarSello(`X-Hashcash: ${selloNota}`).valido, true);

  // Cambiar un solo carácter en cualquier posición invalida el sello
  for (let i = 0; i < selloNota.length; i++) {
    const orig = selloNota[i];
    const nuevo = orig === 'a' ? 'b' : orig === ':' ? ';' : 'a';
    const mutado = selloNota.slice(0, i) + nuevo + selloNota.slice(i + 1);
    const vm = verificarSello(mutado, { recursoEsperado: 'k@ejemplo.test', bitsMinimos: 20 });
    assert.equal(vm.valido, false, `Mutar posición ${i} ('${orig}'->'${nuevo}') debió invalidar el sello`);
  }
});

test('acunarSello y minarTanda acuñan sellos reales verificables', () => {
  for (const bits of [4, 8, 12]) {
    const r = acunarSello({ recurso: 'prueba@ejemplo.test', bits, fecha: '261227', azar: 'TestAzar1234' });
    assert.ok(r, `Debe acuñar con ${bits} bits`);
    const v = verificarSello(r.sello, { recursoEsperado: 'prueba@ejemplo.test', bitsMinimos: bits });
    assert.equal(v.valido, true);
    assert.ok(v.ceros >= bits);
    const p = parsearSello(r.sello);
    assert.equal(p.ver, '1');
    assert.equal(p.bits, bits);
    assert.equal(p.recurso, 'prueba@ejemplo.test');
  }

  // Minar por tandas acotadas llega al mismo resultado real
  const prefijo = crearPrefijoSello({ bits: 10, recurso: 'tanda@ejemplo.test', fecha: '261227', azar: 'TandaFija001' });
  let desde = 0;
  let hallado = null;
  for (let paso = 0; paso < 40; paso++) {
    const t = minarTanda({ prefijo, bits: 10, desde, limite: 512 });
    desde = t.siguienteInicio;
    if (t.encontrado) {
      hallado = t;
      break;
    }
    assert.ok(t.muestra && t.muestra.bits.length === 160);
  }
  assert.ok(hallado, 'Debe hallar sello de 10 bits en tandas');
  assert.equal(verificarSello(hallado.sello, { recursoEsperado: 'tanda@ejemplo.test', bitsMinimos: 10 }).valido, true);
});

test('cadena de 5 bloques con doble SHA-256: alterar k invalida desde k en adelante y reminar la repara', () => {
  const target = objetivoDesdeBits(8);
  const { bloques } = crearCadena([
    'Ana -> Bruno: 10',
    'Bruno -> Carla: 4',
    'Carla -> Diego: 2',
    'Diego -> Elena: 1',
    'Elena -> Ana: 0.5',
  ], target);

  assert.equal(bloques.length, 5);
  const v0 = validarCadena(bloques, target);
  assert.equal(v0.valida, true);
  assert.equal(v0.resultados.every((r) => r.valido), true);

  // Alterar bloque k=2 sin reminar
  const alterada = bloques.map((b) => ({ ...b }));
  alterada[2].datos = 'Carla -> Malory: 999';
  const v1 = validarCadena(alterada, target);
  assert.equal(v1.valida, false);
  assert.equal(v1.resultados[0].valido, true);
  assert.equal(v1.resultados[1].valido, true);
  assert.equal(v1.resultados[2].valido, false);
  assert.equal(v1.resultados[3].valido, false);
  assert.equal(v1.resultados[4].valido, false);

  // Reminar desde k=2 repara toda la cadena
  const { bloques: reparada, intentosTotales } = reminarDesde(alterada, 2, target);
  assert.ok(intentosTotales >= 3);
  const v2 = validarCadena(reparada, target);
  assert.equal(v2.valida, true);
  assert.equal(v2.resultados.every((r) => r.valido), true);

  // Objetivo numérico continuo cae estrictamente entre dos potencias enteras de 2
  const t12 = objetivoDesdeBits(12);
  const t125 = objetivoContinuo(12.5);
  const t13 = objetivoDesdeBits(13);
  assert.ok(t13 < t125 && t125 < t12, 'target continuo debe estar entre 13 y 12 bits');
});

test('correo: tabla completa de casos x puertas coincide con la nota (SPF, DKIM y DMARC)', () => {
  const tabla = Object.fromEntries(tablaCasosCorreo().map((r) => [r.id, r]));

  assert.deepEqual(
    { spf: tabla.legitimo.spf, dkim: tabla.legitimo.dkim, dmarc: tabla.legitimo.dmarc, esEngano: tabla.legitimo.esEngano },
    { spf: true, dkim: true, dmarc: true, esEngano: false },
  );
  // Reenviado: SPF falla, DKIM sobrevive si no se altera el contenido, DMARC pasa por DKIM alineado
  assert.deepEqual(
    { spf: tabla.reenviado.spf, dkim: tabla.reenviado.dkim, dmarc: tabla.reenviado.dmarc, esEngano: tabla.reenviado.esEngano },
    { spf: false, dkim: true, dmarc: true, esEngano: false },
  );
  // Alterado: DKIM se rompe al modificar contenido
  assert.deepEqual(
    { spf: tabla.alterado.spf, dkim: tabla.alterado.dkim, dmarc: tabla.alterado.dmarc, esEngano: tabla.alterado.esEngano },
    { spf: false, dkim: false, dmarc: false, esEngano: true },
  );
  // Dominio parecido: pasa las tres puertas y sigue siendo engaño
  assert.deepEqual(
    { spf: tabla.parecido.spf, dkim: tabla.parecido.dkim, dmarc: tabla.parecido.dmarc, esEngano: tabla.parecido.esEngano },
    { spf: true, dkim: true, dmarc: true, esEngano: true },
  );
});
