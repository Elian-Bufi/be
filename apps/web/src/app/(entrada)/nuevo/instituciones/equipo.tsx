'use client';

/** Alguien deja el equipo: con quién sigue cada una de sus personas. Cada rayita es una persona con ese profesional: quien va con
 * dos tiene dos. */
import { useState } from 'react';
import { Segmento } from '../../../nuevo/piezas/segmento';
import { useMedida } from '../../../nuevo/piezas/usar-medida';
import { dePila, deQuien, enLista, iniciales, type Area } from './cuentas';
import { ELIGEN, EQUIPO, PERSONAS, SE_VA } from './muestra';

type Paso = 'hoy' | 'termina' | 'eligen';
const PASOS = [
  { valor: 'hoy', texto: 'Hoy' },
  { valor: 'termina', texto: 'Bruno termina' },
  { valor: 'eligen', texto: 'Cada persona elige' },
] as const;
const TONO: Record<Area, string> = { N: 'nutricion', E: 'entrenamiento' };
const SUYAS = deQuien(PERSONAS, SE_VA);
const nombreDe = (id: string) => dePila(EQUIPO.find((p) => p.id === id)?.nombre ?? '');
const NUMERO = ['', 'una', 'dos', 'tres', 'cuatro'];
const CON_DOS = PERSONAS.filter((p) => p.entrena && p.come).length;
/** Más angosto que esto (o con la letra muy grande), los nombres se pisan: va una lista. */
const ENTRA = 310;

interface Rayita {
  readonly clave: string;
  readonly area: Area;
  readonly suelta: boolean;
  /** En qué orden se muda; 0 si no se mueve. */
  readonly turno: number;
}

/** Dónde va cada rayita en cada momento. `nadie`: la que todavía no eligió. */
function reparto(paso: Paso): Record<string, Rayita[]> {
  const L: Record<string, Rayita[]> = { nadie: [] };
  for (const p of EQUIPO) L[p.id] = deQuien(PERSONAS, p.id).map((i) => ({ clave: `${i}-${p.id}`, area: p.area, suelta: false, turno: p.id === SE_VA ? SUYAS.indexOf(i) + 1 : 0 }));
  const suyas = L[SE_VA] ?? [];
  if (paso === 'termina') L[SE_VA] = suyas.map((r) => ({ ...r, suelta: true }));
  if (paso === 'eligen') {
    L[SE_VA] = [];
    suyas.forEach((r, i) => {
      const con = ELIGEN[i] ?? null;
      L[con ?? 'nadie']?.push(con === null ? { ...r, suelta: true } : r);
    });
  }
  return L;
}

const f = (v: number) => v.toFixed(1);

function Rueda({ paso, seMueve }: { paso: Paso; seMueve: boolean }) {
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const w = (ancho * 16) / rem;
  const chica = w < 480;
  const h = chica ? Math.round(w * 1.04) : Math.min(560, Math.max(430, w * 0.8));
  const [cx, cy] = [w / 2, h / 2];
  const R = Math.min(w / 2 - (chica ? 58 : 92), h / 2 - (chica ? 76 : 92));
  const r = chica ? 23 : 31;
  const L = reparto(paso);
  const rayas: { readonly r: Rayita; readonly lugar: string }[] = [];
  const poner = (l: readonly Rayita[], x: number, y: number, a: number) =>
    l.forEach((raya, j) => {
      const b = a + (j - (l.length - 1) / 2) * Math.min(0.4, 5.3 / Math.max(1, l.length));
      rayas.push({ r: raya, lugar: `translate(${f(x + Math.cos(b) * (r + 7))}px, ${f(y + Math.sin(b) * (r + 7))}px) rotate(${b.toFixed(3)}rad)` });
    });
  const lugares = EQUIPO.map((p, i) => {
    const a = -Math.PI / 2 + (i / EQUIPO.length) * Math.PI * 2;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    // Quien se va se corre un poco hacia afuera: sigue existiendo, pero ya no cuelga del gimnasio.
    const fuera = p.id === SE_VA && paso === 'eligen';
    const x = cx + ux * (R + (fuera ? (chica ? 12 : 34) : 0));
    const y = cy + uy * (R + (fuera ? (chica ? 12 : 26) : 0));
    poner(L[p.id] ?? [], x, y, a);
    if (fuera) poner(L.nadie ?? [], cx + ux * R * 0.42, cy + uy * R * 0.42, a + Math.PI / 2);
    const cuantas = L[p.id]?.length ?? 0;
    const termina = p.id === SE_VA && paso === 'termina';
    const dice = p.seSuma ? (chica ? 'se suma' : 'se está sumando') : fuera ? 'por su cuenta' : termina ? 'termina' : `${cuantas} ${cuantas === 1 ? 'persona' : 'personas'}`;
    return { p, x, y, ux, uy, dice, d: Math.hypot(x - cx, y - cy), y0: Math.sin(a) > -0.2 ? r + 43 : -r - 45, estado: p.seSuma ? 'suma' : fuera ? 'fue' : termina ? 'termina' : undefined };
  });
  // Siempre en el mismo orden: así cada rayita conserva su elemento y se la ve mudarse.
  rayas.sort((a, b) => a.r.clave.localeCompare(b.r.clave));
  return (
    <div ref={caja} className="be-inst-rueda" data-se-mueve={seMueve || undefined}>
      {w > 40 && w < ENTRA ? (
        <ul>
          {lugares.map(({ p, dice }) => (
            <li key={p.id} data-tono={TONO[p.area]}>
              <b>{p.nombre}</b>
              {dice}
            </li>
          ))}
        </ul>
      ) : null}
      {w >= ENTRA ? (
        <svg viewBox={`0 0 ${f(w)} ${f(h)}`} role="img" aria-label="El equipo del gimnasio de muestra: cada rayita es una persona al lado de quien la acompaña; quien va con dos profesionales tiene dos">
          {rayas.map(({ r: raya, lugar }) => (
            <line key={raya.clave} x2={chica ? 10 : 13} data-tono={TONO[raya.area]} data-suelta={raya.suelta || undefined} style={{ transform: lugar, transitionDelay: seMueve ? `${raya.turno * 90}ms` : undefined }} />
          ))}
          {lugares.map(({ p, x, y, ux, uy, d, y0, dice, estado }) => (
            <g key={p.id} data-estado={estado} data-tono={TONO[p.area]} style={{ transform: `translate(${f(x)}px, ${f(y)}px)` }}>
              <path d={`M${f(-ux * (r + 6))} ${f(-uy * (r + 6))}L${f(-ux * (d - r - 22))} ${f(-uy * (d - r - 22))}`} />
              <circle r={r} />
              <text y="5">{iniciales(p.nombre)}</text>
              <text y={y0} className="be-inst-rueda__nombre">{dePila(p.nombre)}</text>
              <text y={y0 + 17} className="be-inst-rueda__dato">{dice}</text>
            </g>
          ))}
          <circle cx={cx} cy={cy} r={r + 15} />
          <text className="be-inst-rueda__total" x={cx} y={cy + 2}>{PERSONAS.length - (paso === 'eligen' ? 1 : 0)}</text>
          <text className="be-inst-rueda__dato" x={cx} y={cy + 21}>personas</text>
        </svg>
      ) : null}
    </div>
  );
}

function Dice({ paso }: { paso: Paso }) {
  if (paso === 'hoy') {
    return (
      <>
        <b>{PERSONAS.length} personas y {EQUIPO.length} profesionales.</b> Cada rayita es una persona con ese profesional; {CON_DOS} van con dos. {dePila(EQUIPO.find((p) => p.seSuma)?.nombre ?? '')} se está sumando: Administración revisa su matrícula antes de que empiece.
      </>
    );
  }
  if (paso === 'termina') {
    return (
      <>
        <b>Bruno Ledesma termina a fin de mes.</b> BE les va a avisar a sus {SUYAS.length} personas. Nadie va a pasar con otro profesional sin elegirlo.
      </>
    );
  }
  const con = [...new Set(ELIGEN)].filter((id): id is string => id !== null && id !== SE_VA).map((id) => `${NUMERO[ELIGEN.filter((e) => e === id).length]} con ${nombreDe(id)}`);
  const frase = enLista(con);
  return (
    <>
      <b>{`${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`}</b> Otra prefirió seguir con Bruno, por su cuenta, y se lleva su historia. Falta que elija una: la vas a ver y le vas a poder escribir.
    </>
  );
}

export function Equipo() {
  const [paso, setPaso] = useState<Paso>('hoy');
  const [seMueve, setSeMueve] = useState(false);
  return (
    <section className="be-inst__banda be-inst-equipo" data-tema="azul-noche" aria-labelledby="equipo-titulo">
      <div className="be-inst__dos">
        <div className="be-inst__texto">
          <p className="be-inst__ante">Para gimnasios, estudios, clubes y consultorios</p>
          <h1 id="equipo-titulo">Alguien deja el equipo. <em>Nadie empieza de cero.</em></h1>
          <p className="be-inst__bajada">Los planes, las medidas y las revisiones son de cada persona. Cuando un profesional termine, cada una va a elegir con quién sigue y, si quiere, le va a abrir su historia.</p>
          <p className="be-inst__aviso"><b>En preparación.</b> Todavía no está abierto: así lo estamos armando.</p>
          <Segmento
            etiqueta="Tres momentos"
            valor={paso}
            opciones={PASOS}
            alElegir={(v) => {
              setSeMueve(true);
              setPaso(v);
            }}
          />
          <p className="be-inst__dice" aria-live="polite"><Dice paso={paso} /></p>
          <a className="be-boton be-inst__grande" href="#empezar">Quiero estar entre los primeros</a>
        </div>
        <Rueda paso={paso} seMueve={seMueve} />
        <p className="be-inst__nota be-inst__entera">Un gimnasio de muestra: los nombres y los números de esta página son inventados.</p>
      </div>
    </section>
  );
}
