// Los números del anexo A del documento 24 (Análisis de viabilidad), con el mismo modelo del plan de 90 días.
// Uso: node numeros-del-anexo-a.mjs   (imprime el JSON de salida-del-anexo-a.json)
// Modelo de números del plan de 90 días (ronda 4). Todo en pesos de diciembre de 2026, constantes.
// Cambios frente a la ronda 3: la marca se paga en diciembre (fase 0); el seguro entra como reserva estimada
// de 20.000 $ por mes desde febrero (condición del primer cobro) y suma al costo fijo; escenarios con su propio arranque.
const TC = 1625, DOL = 1.51, DOL_HI = 1.56, IVA = 1.21;
const r = Math.round;
const usd = (u, f = DOL) => r(u * TC * f);
const abogado = 1500000 * IVA;            // 1.815.000
const contador = r(96000 * IVA);          // 116.160
const mono = 49527, iibb = 30025, seguro = 20000;
const serv = usd(42.5), servIVA = r(42.5 * TC * IVA), servHi = usd(42.5, DOL_HI);
const herr = usd(120);
const play = usd(25);
const marca = 149600, dnda = 25000, dominio = 8500, respaldo = 30000, anuncios = 150000;
const mpPct = 0.054 * IVA;
const atender = usd(0.5), atenderIVA = r(0.5 * TC * IVA), atenderHi = usd(0.5, DOL_HI);
const fijo = contador + mono + iibb + serv + seguro;
const deja = p => r(p - p * mpPct - atender);
const d40 = deja(40000), d35 = deja(35000), d70 = deja(70000);
const out = {};
out.base = {abogado, contador, serv, herr, play, atender, fijo, d40, d35, d70, mp40: r(40000 * mpPct), fijoSinSeguro: fijo - seguro};
const eq = (f, d) => `${Math.ceil(f / d)} (${(f / d).toFixed(1).replace('.', ',')})`;
out.equilibrio = {
  base: [fijo, d40, eq(fijo, d40)],
  iibb3: [fijo - iibb, d40 - 1200, eq(fijo - iibb, d40 - 1200)],
  contMono: [fijo - contador + 96000, d40, eq(fijo - contador + 96000, d40)],
  soloIVA: [contador + mono + iibb + servIVA + seguro, r(40000 - 40000 * mpPct - atenderIVA), eq(contador + mono + iibb + servIVA + seguro, r(40000 - 40000 * mpPct - atenderIVA))],
  dol56: [contador + mono + iibb + servHi + seguro, r(40000 - 40000 * mpPct - atenderHi), eq(contador + mono + iibb + servHi + seguro, r(40000 - 40000 * mpPct - atenderHi))],
  yaMono: [fijo - mono - iibb, d40, eq(fijo - mono - iibb, d40)],
  dosBloques: [fijo, d40, Math.ceil(fijo / d40)],
  dosAreas: [fijo, d70, eq(fijo, d70)],
  fundador: [fijo, d35, eq(fijo, d35)],
  conHerr: [fijo + herr, d40, eq(fijo + herr, d40)],
  herrMitad: [fijo + r(herr / 2), d40, eq(fijo + r(herr / 2), d40)],
};
// SAS: misma vara. Precio con IVA incluido; MP sin IVA (crédito fiscal); costo de atender como hoy; IIBB 3 % sobre el neto.
const netoIVA = r(40000 / 1.21), mpSinIVA = r(40000 * 0.054), iibbSAS = r(netoIVA * 0.03);
out.sas = {netoIVA, mpSinIVA, iibbSAS, deja: netoIVA - mpSinIVA - atender - iibbSAS, menosPct: (1 - (netoIVA - mpSinIVA - atender - iibbSAS) / d40) * 100};
// 6 pagando el día 90: 3 fundadores y 3 a lista
const seis = 3 * d35 + 3 * d40;
out.seis = {seis, cobertura: seis / fijo * 100, falta: fijo - seis,
  dosAreas: (3 * d35 + d40 + 2 * d70) / fijo * 100, dosBloques: (3 * d35 + d40 + 4 * d40) / fijo * 100};
// Vida de un bloque con 3 % de bajas
out.vidaBloque = r(d40 / 0.03);
// Caja de los 90 días
const cob = {
  piso: {feb: 0, mar: 3 * 35000 + 40000},
  meta: {feb: 3 * 35000 + 40000, mar: 3 * 35000 + 2 * 40000},
  techo: {feb: 3 * 35000 + 40000, mar: 3 * 35000 + 4 * 40000},
};
const mesesDe = c => [
  {mes: '2026-12', gasto: abogado / 2 + contador + respaldo + dominio + marca, cobro: 0},
  {mes: '2027-01', gasto: serv + herr + abogado / 2 + contador + mono + iibb + play + dnda, cobro: 0},
  {mes: '2027-02', gasto: serv + herr + contador + mono + iibb + seguro + 50000 + r(c.feb * mpPct), cobro: c.feb},
  {mes: '2027-03', gasto: serv + herr + contador + mono + iibb + seguro + 100000 + r(c.mar * mpPct), cobro: c.mar},
];
const caja = {};
for (const k of ['piso', 'meta', 'techo']) {
  const m = mesesDe(cob[k]);
  const g = m.reduce((s, x) => s + x.gasto, 0), c = m.reduce((s, x) => s + x.cobro, 0);
  caja[k] = {meses: m, gasto: g, cobro: c, financiar: g - c};
}
out.caja = Object.fromEntries(Object.entries(caja).map(([k, v]) => [k, {gasto: v.gasto, cobro: v.cobro, financiar: v.financiar, meses: v.meses.map(x => `${x.mes} g=${x.gasto} c=${x.cobro}`)}]));
const mpMeta = r(cob.meta.feb * mpPct) + r(cob.meta.mar * mpPct);
const f0 = {abogado: abogado / 2, contador, respaldo, dominio, marca, servidores: serv, herramientas: herr};
const f1 = {abogado: abogado / 2, contador, monoIibb: mono + iibb, play, dnda};
const f2 = {contador: 2 * contador, monoIibb: 2 * (mono + iibb), servidores: 2 * serv, herramientas: 2 * herr, seguro: 2 * seguro, anuncios, mp: mpMeta};
const sum = o => Object.values(o).reduce((s, v) => s + v, 0);
const g0 = sum(f0), g1 = sum(f1), g2 = sum(f2), total = g0 + g1 + g2, ingreso = 330000;
out.fases = {g0, g1, g2, g2sinAnuncios: g2 - anuncios, total, totalSinAnuncios: total - anuncios, ingreso, financiar: total - ingreso,
  acum0: g0, acum1: g0 + g1, acum2: total - ingreso, f2debitos: {contador: 2 * contador, monoIibb: 2 * (mono + iibb), serv: 2 * serv, herr: 2 * herr, seguro: 2 * seguro, mp: mpMeta}};
out.austero = {gasto: total - 3 * herr - anuncios, financiar: total - 3 * herr - anuncios - ingreso, herr3: 3 * herr};
const partes = {abogado, herramientas: 3 * herr, contador: 4 * contador, servidores: 3 * serv, monoIibb: 3 * (mono + iibb),
  unaVez: marca + play + dnda + dominio + respaldo, anuncios, seguro: 2 * seguro, mp: mpMeta};
out.partes = partes;
out.pct = {abogadoGasto: abogado / total * 100, abogadoFinanciar: abogado / (total - ingreso) * 100, herrGasto: 3 * herr / total * 100};
out.unaVez = {total: abogado + marca + play + dnda + dominio + respaldo, abogadoPct: abogado / (abogado + marca + play + dnda + dominio + respaldo) * 100};
out.mensualLegal = contador + mono + iibb;
out.mesDuranteHerr = fijo + herr;
// Dólares: lo que se ahorra si el resumen se paga con dólares propios (queda el IVA, sale la percepción del 30 %)
const enDolares = 3 * serv + 3 * herr + play + anuncios;
out.dolares = {debitado: enDolares, percepcion: r(enDolares / 1.51 * 0.30), percepcionSinAnuncios: r((enDolares - anuncios) / 1.51 * 0.30)};
// Mercado Pago según el plazo, sobre los 330.000 de los 90 días y por bloque
out.mp = {a35: r(330000 * 0.0149 * IVA), plan: r(330000 * mpPct), instante: r(330000 * 0.0699 * IVA),
  bloque35: r(40000 * 0.0149 * IVA), bloquePlan: r(40000 * mpPct), bloqueInst: r(40000 * 0.0699 * IVA), debCred: r(40000 * 0.006)};
// Founder Institute solo con percepción (30 %)
out.fi = {conIVA: [usd(349), usd(399)], soloPercepcion: [r(349 * TC * 1.30), r(399 * TC * 1.30)]};
// Proyección desde abril: 2 altas por mes y 3 % de bajas; 3 fundadores a 35.000 hasta julio; sin herramientas ni sueldo.
const proy = {};
const largo = k => { const m = (3 + k - 1) % 12, y = 2027 + Math.floor((3 + k - 1) / 12); return `${['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m]} de ${y}`; };
for (const [name, p0, startKey, extra] of [['piso', 4, 'piso', 0], ['meta', 6, 'meta', 0], ['techo', 8, 'techo', 0], ['mitad', 6, 'meta', r(herr / 2)]]) {
  let p = p0, a = -caja[startKey].financiar, rec = null; const netos = [], ps = [];
  for (let k = 1; k <= 36; k++) {
    p = p * 0.97 + 2;
    const fund = k <= 4 ? 3 : 0;
    const neto = r(fund * d35 + (p - fund) * d40 - fijo - extra);
    a += neto; netos.push(neto); ps.push(+p.toFixed(1));
    if (rec === null && a >= 0) rec = k;
  }
  proy[name] = {arranque: -caja[startKey].financiar, recupera: rec, cuando: rec && largo(rec), netos: netos.slice(0, Math.max(rec || 0, 15) + 1), p12: ps.slice(0, rec || 15), primerPositivo: netos.findIndex(n => n > 0) + 1};
}
out.proy = proy;

// ---------------------------------------------------------------------------------------------------------------
// Extensión para el anexo A del documento 24 (15/12/2026). Todo lo de arriba es copia textual de
// negocio/modelo-de-numeros.mjs (el modelo del plan de 90 días); lo de abajo solo lee sus variables y suma lo que el
// anexo muestra y el plan no imprime: el desglose de la Tabla A1 con sus porcentajes, la comisión de los otros
// precios, la caja acumulada mes a mes de cada escenario y el «antes» del anexo, para la tabla del PR.
const pct = (a, b) => (a / b * 100).toFixed(1).replace('.', ',');
const mp = p => r(p * mpPct);
const anexo = {};
anexo.A1 = Object.fromEntries([40000, 70000, 35000].map(p => [p, {
  precio: p, mercadoPago: mp(p), mercadoPagoPct: pct(mp(p), p), atender, atenderPct: pct(atender, p),
  deja: deja(p), dejaPct: pct(deja(p), p)}]));
anexo.costoFijo = {contador, servidores: serv, monotributo: mono, ingresosBrutos: iibb, seguro, total: fijo,
  servidoresUSD: 42.5, contadorSinIVA: 96000};
anexo.A2 = {unArea: eq(fijo, d40), dosAreas: eq(fijo, d70), fundador: eq(fijo, d35), retiro100mil: (100000 / d40).toFixed(1).replace('.', ',')};
anexo.A2bis = out.equilibrio;
anexo.A3 = {partes, gasto: out.fases.total, cobros: out.fases.ingreso, financiar: out.fases.financiar, austero: out.austero,
  abogadoPctGasto: out.pct.abogadoGasto.toFixed(0), cobrosPorMes: cob.meta};
// La caja acumulada de cada escenario, desde el día 90 (mes 1 = abril de 2027): cuánto falta el mes antes del recupero
// y cuánto sobra el mes del recupero.
anexo.A3bis = {};
for (const [k, v] of Object.entries(proy)) {
  let a = v.arranque; const acum = v.netos.map(n => (a += n));
  anexo.A3bis[k] = {profesionalesAlDia90: {piso: 4, meta: 6, techo: 8, mitad: 6}[k], financiar: -v.arranque,
    primerPositivo: v.primerPositivo, recupera: v.recupera, cuando: v.cuando,
    profesionalesMes1: v.p12[0], faltaElMesAnterior: -acum[v.recupera - 2], sobraElMes: acum[v.recupera - 1]};
}
// La caja para los primeros 6 meses (diciembre de 2026 a mayo de 2027), en el escenario de 6 profesionales a fines de
// marzo: lo que hay que financiar hasta marzo, más el déficit de abril (mayo ya da positivo). El colchón suma tres
// meses de costo fijo por si el piloto se atrasa.
{ const m = proy.meta; const deficitAbril = m.netos[0] < 0 ? -m.netos[0] : 0;
  anexo.caja6 = {financiarHastaMarzo: -m.arranque, netoAbril: m.netos[0], netoMayo: m.netos[1],
    caja: -m.arranque + deficitAbril, colchon3Meses: 3 * fijo, cajaConColchon: -m.arranque + deficitAbril + 3 * fijo}; }
// El anexo A antes de este cambio (main, 15/12): el modelo simple, para la tabla «antes → después» del PR.
anexo.antes = {costoFijo: 214500, deja40: 35828, deja70: 63308, deja35: 31248, equilibrio40: 6, equilibrio70: 4,
  inversion: '3,2 millones', recupero: 'mes 14, desde cero', ingresosBrutos: '3 % por bloque', mercadoPago: '5,4 % sin IVA'};
console.log(JSON.stringify(anexo, null, 1));
