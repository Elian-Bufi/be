/**
 * La banda de Nutrición, dibujada: cada día que registró, la media de cada semana y el objetivo que regía.
 * - **Un punto lleno** es un día con todas sus cantidades; **uno hueco**, un subtotal: falta algo, y no entra en la media.
 * - **La raya gruesa** es la media de la semana, con cuatro días o más. Lo que va de ella al objetivo se sombrea: es una distancia, no
 *   una nota. Con menos días no hay raya, y se ve el lugar vacío.
 * - **Al pie,** el piso de cada día: lleno si registró algo y punteado si no.
 * - De lejos los días no se distinguen, y va cada semana.
 */
import { memo } from 'react';
import { bordeDe, deLejos, elMasLibre, enX, enY, sinPisarse, type Alto, type Caja } from './escala';
import { altoDelRiel, LineaConHuecos, type Lienzo } from './marco-del-dibujo';
import type { Rango } from './mirada';
import { estadoDelDia, objetivosEn, valorDe, type LoComido, type Medida, type SemanaComida } from './nutricion';

export interface UnaMedida {
  readonly medida: Medida;
  readonly lo: LoComido;
  readonly semanas: readonly SemanaComida[];
}
/** Lo que se deja abajo para el piso de los días. */
export const ALTO_DEL_PISO = 0.9;
export const lugarDeLosValores = (l: Lienzo): readonly [number, number] => [altoDelRiel(l.letra) + l.letra * 0.9, l.alto - l.letra * (ALTO_DEL_PISO + 0.6)];
/** Todo lo que se dibuja con esa altura. */
export function valoresQueSeVen(medidas: readonly UnaMedida[], rango: Rango, conDias: boolean): number[] {
  return medidas.flatMap(({ lo, semanas }) => [
    ...semanas.flatMap((s) => s.valor ?? []),
    ...objetivosEn(lo, rango).map((o) => o.valor),
    ...(conDias ? lo.puntos.filter((p) => p.date >= rango.desde && p.date <= rango.hasta && estadoDelDia(p) === 'entero').map((p) => p.value!) : []),
  ]);
}

export const DibujoDeNutricion = memo(function DibujoDeNutricion({ lienzo, medidas, alto }: { lienzo: Lienzo; medidas: readonly UnaMedida[]; alto: Alto }) {
  const { eje, letra } = lienzo;
  const varias = medidas.length > 1;
  // El número de la guía va donde no hay puntos: después de hoy, si ese lugar está. Donde pasa el objetivo, o está escrito, no se rotula.
  const alFinal = eje.fin > eje.hasta;
  const enQueY = (m: number): number => enY(alto, m) + (alFinal ? letra * 0.34 : -letra * 0.3);
  const objetivos = medidas.flatMap(({ lo }) => objetivosEn(lo, { desde: eje.desde, hasta: eje.fin }).map((o) => enY(alto, o.valor)));
  const escrito = alFinal && !varias ? dondeVaElObjetivo(lienzo, alto, medidas[0]!) : null;
  const tachada = (m: number): boolean => objetivos.some((y) => Math.abs(enQueY(m) - letra * 0.32 - y) < letra * 0.6) || (escrito !== null && enQueY(m) > escrito.desde - letra && enQueY(m) < escrito.hasta + letra);
  return (
    <>
      {alto.marcas
        .filter((_, i, todas) => todas.length < 4 || i % 2 === 1)
        .map((m) => (
          <g key={m}>
            <line className="be-banda__guia" x1={0} x2={eje.ancho} y1={enY(alto, m)} y2={enY(alto, m)} />
            {tachada(m) ? null : (
              <text className="be-banda__letra" x={alFinal ? eje.ancho - 2 : 1} y={enQueY(m)} textAnchor={alFinal ? 'end' : 'start'}>
                {valorDe(medidas[0]?.medida ?? 'kcal', m)}
              </text>
            )}
          </g>
        ))}
      {medidas.map((m) => (varias ? <VariasSemanas key={m.medida} lienzo={lienzo} alto={alto} una={m} /> : <UnaSola key={m.medida} lienzo={lienzo} alto={alto} una={m} />))}
      {varias ? null : <Rotulos lienzo={lienzo} alto={alto} una={medidas[0]!} />}
      {medidas[0] ? <Piso lienzo={lienzo} lo={medidas[0].lo} /> : null}
    </>
  );
});

function Objetivos({ lienzo: { eje }, alto, lo }: { lienzo: Lienzo; alto: Alto; lo: LoComido }) {
  return objetivosEn(lo, { desde: eje.desde, hasta: eje.fin }).map((o) => <line key={o.desde} className="be-banda__objetivo" x1={bordeDe(eje, o.desde)} x2={bordeDe(eje, o.hasta) + (o.hasta === eje.fin ? eje.dia : 0)} y1={enY(alto, o.valor)} y2={enY(alto, o.valor)} />);
}

/** Cada día en su lugar. Un subtotal puede quedar muy abajo: se marca en el borde y no corre la altura de los demás. */
const radioDe = ({ eje, letra }: Lienzo): number => Math.min(letra * 0.21, eje.dia * 0.42);
function diasEnSuLugar(lienzo: Lienzo, alto: Alto, lo: LoComido) {
  const { eje } = lienzo;
  const r = radioDe(lienzo);
  return deLejos(eje) ? [] : lo.puntos.filter((p) => p.date >= eje.desde && p.date <= eje.hasta && p.value !== null).map((p) => ({ dia: p.date, estado: estadoDelDia(p), x: enX(eje, p.date), y: Math.min(alto.abajo + r, Math.max(alto.arriba - r, enY(alto, p.value!))), r }));
}

function UnaSola({ lienzo, alto, una: { medida, lo, semanas } }: { lienzo: Lienzo; alto: Alto; una: UnaMedida }) {
  const { eje } = lienzo;
  const objetivos = objetivosEn(lo, eje);
  return (
    <g data-tono={medida}>
      {semanas.map((s) => {
        if (s.valor === null) return null;
        const [x1, x2, y] = [bordeDe(eje, s.desde) + 1, bordeDe(eje, s.hasta) + eje.dia - 1, enY(alto, s.valor)];
        const objetivo = objetivos.filter((o) => o.desde <= s.hasta && o.hasta >= s.desde).at(-1);
        return (
          <g key={s.desde}>
            {objetivo ? <rect className="be-banda__distancia" x={x1} width={Math.max(0, x2 - x1)} y={Math.min(y, enY(alto, objetivo.valor))} height={Math.abs(y - enY(alto, objetivo.valor))} /> : null}
            <line className="be-banda__media" x1={x1} x2={x2} y1={y} y2={y} />
          </g>
        );
      })}
      <Objetivos lienzo={lienzo} alto={alto} lo={lo} />
      {diasEnSuLugar(lienzo, alto, lo).map((p) => (
        <circle key={p.dia} className="be-banda__dia" data-estado={p.estado} cx={p.x} cy={p.y} r={p.r} />
      ))}
    </g>
  );
}

function VariasSemanas({ lienzo, alto, una: { medida, lo, semanas } }: { lienzo: Lienzo; alto: Alto; una: UnaMedida }) {
  const { eje, letra } = lienzo;
  const puntos = semanas.map((s) => (s.valor === null ? null : { x: (bordeDe(eje, s.desde) + bordeDe(eje, s.hasta) + eje.dia) / 2, y: enY(alto, s.valor) }));
  return (
    <g data-tono={medida}>
      <Objetivos lienzo={lienzo} alto={alto} lo={lo} />
      <LineaConHuecos puntos={puntos} className="be-banda__linea" />
      {puntos.map((p, i) => (p ? <circle key={semanas[i].desde} className="be-banda__punto" cx={p.x} cy={p.y} r={letra * (deLejos(eje) ? 0.16 : 0.26)} /> : null))}
    </g>
  );
}

const abajoDe = (y: number, letra: number): number => y + letra * 1.25;
const arribaDe = (y: number, letra: number): number => y - letra * 0.45;
/** El objetivo que regía al final de lo que se ve. Uno que terminó antes no se escribe: parecería el de ahora. */
const elDelFinal = (lo: LoComido, { desde, fin }: Lienzo['eje']) => objetivosEn(lo, { desde, hasta: fin }).filter((o) => o.hasta === fin).at(-1);

/** Después de hoy no hay datos: si entra, el objetivo se escribe ahí, en dos renglones y arriba de su línea, que abajo va la escala. */
function dondeVaElObjetivo({ eje, letra, hoy }: Lienzo, alto: Alto, { lo }: UnaMedida): { readonly desde: number; readonly hasta: number } | null {
  const objetivo = elDelFinal(lo, eje);
  if (!objetivo || eje.fin <= hoy || eje.ancho - enX(eje, hoy) <= letra * 5) return null;
  const y = enY(alto, objetivo.valor);
  const encima = arribaDe(y, letra) - letra * 1.1;
  const desde = encima - letra * 0.8 > altoDelRiel(letra) + letra * 0.85 || abajoDe(y, letra) + letra * 1.1 > alto.abajo ? encima : abajoDe(y, letra);
  return { desde, hasta: desde + letra * 1.1 };
}
/** Un número encima de otro no se lee: pesa más que todos los puntos y las rayas juntos. */
const TAPA_UN_NUMERO = 1000;
/** Donde el número de la última media tapa menos: pegado a su raya, afuera, al costado o del otro lado. */
function dondeVaLaMedia(lienzo: Lienzo, alto: Alto, { lo, semanas }: UnaMedida, ultima: SemanaComida, numero: string, abajo: boolean, delObjetivo: { readonly y: number; readonly letras: number } | null) {
  const { eje, letra, hoy } = lienzo;
  const y = enY(alto, ultima.valor!);
  const [x1, x2] = [bordeDe(eje, ultima.desde), bordeDe(eje, ultima.hasta) + eje.dia];
  const ancho = numero.length * letra * 0.6;
  const en = (x: number, yy: number, ancla: 'start' | 'middle' | 'end') => {
    const inicio = ancla === 'start' ? x : ancla === 'end' ? x - ancho : x - ancho / 2;
    return { x, y: yy, ancla, x1: inicio, x2: inicio + ancho, y1: yy - letra * 0.85, y2: yy + letra * 0.15 };
  };
  const [afuera, adentro] = abajo ? [abajoDe(y, letra), arribaDe(y, letra)] : [arribaDe(y, letra), abajoDe(y, letra)];
  const medio = Math.min(eje.ancho - ancho / 2 - 1, Math.max(ancho / 2 + 1, (x1 + x2) / 2));
  const lugares = [
    en(medio, afuera, 'middle'),
    en(x2 + letra * 0.75, y + letra * 0.35, 'start'),
    en(x1, afuera, 'start'),
    en(x2, afuera, 'end'),
    en(medio, adentro, 'middle'),
    en(x1 - letra * 0.4, y + letra * 0.35, 'end'),
  ].filter((l) => l.x1 >= 0 && l.x2 <= eje.ancho && l.y1 >= altoDelRiel(letra) && l.y2 <= alto.abajo + letra * 0.6);
  const raya = (a: number, b: number, yy: number, pesa: number): { caja: Caja; pesa: number } => ({ caja: { x1: a, x2: b, y1: yy - 1.5, y2: yy + 1.5 }, pesa });
  const escrito = dondeVaElObjetivo(lienzo, alto, { medida: 'kcal', lo, semanas });
  const ocupado = [
    ...diasEnSuLugar(lienzo, alto, lo).map((p) => ({ caja: { x1: p.x - p.r, x2: p.x + p.r, y1: p.y - p.r, y2: p.y + p.r }, pesa: 1 })),
    ...semanas.flatMap((s) => (s.valor === null ? [] : [raya(bordeDe(eje, s.desde), bordeDe(eje, s.hasta) + eje.dia, enY(alto, s.valor), 2)])),
    ...objetivosEn(lo, { desde: eje.desde, hasta: eje.fin }).map((o) => raya(bordeDe(eje, o.desde), bordeDe(eje, o.hasta) + eje.dia, enY(alto, o.valor), 2)),
    ...(eje.fin > hoy ? [{ caja: { x1: enX(eje, hoy) - 1, x2: enX(eje, hoy) + 1, y1: 0, y2: lienzo.alto }, pesa: 3 }] : []),
    ...(escrito ? [{ caja: { x1: enX(eje, hoy), x2: eje.ancho, y1: escrito.desde - letra, y2: escrito.hasta }, pesa: TAPA_UN_NUMERO }] : []),
    // En un solo renglón, el objetivo va pegado a la derecha: el número de la media no lo tapa.
    ...(delObjetivo ? [{ caja: { x1: eje.ancho - 2 - delObjetivo.letras * letra * 0.62, x2: eje.ancho, y1: delObjetivo.y - letra * 0.85, y2: delObjetivo.y + letra * 0.2 }, pesa: TAPA_UN_NUMERO }] : []),
  ];
  return elMasLibre(lugares, ocupado) ?? en(medio, Math.min(afuera, alto.abajo + letra * 0.4), 'middle');
}

/** El número de la última semana con media y el del objetivo. Los demás se leen pasando. */
function Rotulos({ lienzo, alto, una }: { lienzo: Lienzo; alto: Alto; una: UnaMedida }) {
  const { eje, letra } = lienzo;
  const { medida, lo, semanas } = una;
  const conMedia = semanas.filter((s) => s.valor !== null);
  const ultima = conMedia.at(-1);
  const objetivo = elDelFinal(lo, eje);
  const yObjetivo = objetivo ? enY(alto, objetivo.valor) : null;
  const y = ultima ? enY(alto, ultima.valor!) : null;
  // Cada número va del lado de afuera: el de la media no queda entre su raya y el objetivo.
  const mediaAbajo = y !== null && yObjetivo !== null && y > yObjetivo;
  const enDos = dondeVaElObjetivo(lienzo, alto, una);
  const elObjetivo = objetivo ? `objetivo ${valorDe(medida, objetivo.valor)}` : '';
  const yDelObjetivo = yObjetivo === null ? null : y === null || mediaAbajo ? arribaDe(yObjetivo, letra) : abajoDe(yObjetivo, letra);
  const deLaMedia = ultima ? dondeVaLaMedia(lienzo, alto, una, ultima, valorDe(medida, ultima.valor!), mediaAbajo, yDelObjetivo === null || enDos ? null : { y: yDelObjetivo, letras: elObjetivo.length }) : null;
  return (
    <>
      {yObjetivo === null ? null : enDos ? (
        <text className="be-banda__letra be-banda__letra--fuerte" textAnchor="end">
          <tspan x={eje.ancho - 2} y={enDos.desde}>
            objetivo
          </tspan>
          <tspan x={eje.ancho - 2} y={enDos.hasta}>
            {valorDe(medida, objetivo!.valor)}
          </tspan>
        </text>
      ) : (
        <text className="be-banda__letra be-banda__letra--fuerte" x={eje.ancho - 2} y={yDelObjetivo!} textAnchor="end">
          {elObjetivo}
        </text>
      )}
      {deLaMedia ? (
        <text className="be-banda__numero" x={deLaMedia.x} y={deLaMedia.y} textAnchor={deLaMedia.ancla}>
          {valorDe(medida, ultima!.valor!)}
        </text>
      ) : null}
    </>
  );
}

function Piso({ lienzo: { eje, alto, letra, hoy }, lo }: { lienzo: Lienzo; lo: LoComido }) {
  const y = alto - letra * 0.5;
  const dias = lo.puntos.filter((p) => p.date >= eje.desde && p.date <= eje.hasta).map((p) => p.date);
  // Los días seguidos van en un solo trazo.
  const tramos: { de: string; a: string }[] = [];
  for (const d of dias) {
    const ultimo = tramos.at(-1);
    if (ultimo && Math.round(bordeDe(eje, d) - bordeDe(eje, ultimo.a) - eje.dia) === 0) ultimo.a = d;
    else tramos.push({ de: d, a: d });
  }
  const fin = eje.hasta >= hoy ? hoy : eje.hasta;
  return (
    <>
      <line className="be-banda__piso" x1={0} x2={bordeDe(eje, fin) + eje.dia} y1={y} y2={y} />
      {tramos.map((t) => (
        <line key={t.de} className="be-banda__piso be-banda__piso--con" x1={bordeDe(eje, t.de) + 0.5} x2={bordeDe(eje, t.a) + eje.dia - 0.5} y1={y} y2={y} />
      ))}
    </>
  );
}

/** El día en que está el cursor, marcado en cada línea. */
export function CursorDeNutricion({ lienzo, medidas, alto, dia }: { lienzo: Lienzo; medidas: readonly UnaMedida[]; alto: Alto; dia: string }) {
  const { eje, letra } = lienzo;
  const x = enX(eje, dia);
  const hay = medidas.flatMap(({ medida, lo }) => {
    const p = lo.porDia.get(dia);
    return p && p.value !== null ? [{ medida, valor: p.value, y: Math.min(alto.abajo, Math.max(alto.arriba, enY(alto, p.value))) }] : [];
  });
  const lugares = sinPisarse(
    hay.map((h) => h.y),
    letra * 1.2,
    alto.arriba,
    alto.abajo,
  );
  const aLaIzquierda = x > eje.ancho * 0.72;
  return (
    <g>
      {hay.map((h, i) => (
        <g key={h.medida} data-tono={h.medida}>
          <circle className="be-banda__aca" cx={x} cy={h.y} r={letra * 0.36} />
          <text className="be-banda__numero" x={aLaIzquierda ? x - letra * 0.75 : x + letra * 0.75} y={lugares[i] + letra * 0.35} textAnchor={aLaIzquierda ? 'end' : 'start'}>
            {valorDe(h.medida, h.valor)}
          </text>
        </g>
      ))}
    </g>
  );
}
