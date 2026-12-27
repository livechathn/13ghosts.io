/**
 * Modelo didáctico de autenticación del correo: SPF (RFC 7208), DKIM (RFC 6376) y DMARC (RFC 9989 / 7489).
 * Puro, sin DOM. Representa un modelo educativo, no correo real.
 */

export const CASOS_CORREO = Object.freeze([
  Object.freeze({
    id: 'legitimo',
    fromDominio: 'banco.ejemplo.test',
    mailFromDominio: 'banco.ejemplo.test',
    ipAutorizada: true,
    dkimDominio: 'banco.ejemplo.test',
    firmaValida: true,
    contenidoIntacto: true,
    esEngano: false,
  }),
  Object.freeze({
    id: 'reenviado',
    fromDominio: 'banco.ejemplo.test',
    mailFromDominio: 'banco.ejemplo.test',
    ipAutorizada: false, // La IP del servidor que reenvía no figura en el SPF del banco
    dkimDominio: 'banco.ejemplo.test',
    firmaValida: true,
    contenidoIntacto: true, // Si no cambia el cuerpo ni las cabeceras firmadas, DKIM sobrevive
    esEngano: false,
  }),
  Object.freeze({
    id: 'alterado',
    fromDominio: 'banco.ejemplo.test',
    mailFromDominio: 'rele.ejemplo.test',
    ipAutorizada: false,
    dkimDominio: 'banco.ejemplo.test',
    firmaValida: true,
    contenidoIntacto: false, // Se modificó el enlace en el cuerpo: la firma DKIM se rompe
    esEngano: true,
  }),
  Object.freeze({
    id: 'parecido',
    fromDominio: 'banc0.ejemplo.test', // Dominio parecido (cero en vez de «o»)
    mailFromDominio: 'banc0.ejemplo.test',
    ipAutorizada: true, // El atacante controla el DNS de banc0.ejemplo.test
    dkimDominio: 'banc0.ejemplo.test',
    firmaValida: true,
    contenidoIntacto: true,
    esEngano: true, // Pasa las tres puertas y sigue siendo engaño
  }),
]);

export function evaluarCorreo(caso) {
  const spf = Boolean(caso.ipAutorizada);
  const dkim = Boolean(caso.firmaValida && caso.contenidoIntacto);
  const spfAlineado = spf && caso.mailFromDominio === caso.fromDominio;
  const dkimAlineado = dkim && caso.dkimDominio === caso.fromDominio;
  const dmarc = spfAlineado || dkimAlineado;

  return {
    id: caso.id,
    spf,
    dkim,
    dmarc,
    spfAlineado,
    dkimAlineado,
    esEngano: Boolean(caso.esEngano),
  };
}

export function tablaCasosCorreo() {
  return CASOS_CORREO.map(evaluarCorreo);
}
