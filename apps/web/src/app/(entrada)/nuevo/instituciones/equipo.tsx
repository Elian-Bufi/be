'use client';

/** Alguien deja el equipo: con quién sigue cada una de sus personas. Cada rayita es una persona con ese profesional: quien va con
 * dos tiene dos. */
import { useState } from 'react';
import { Segmento } from '../../../nuevo/piezas/segmento';
import { useMedida } from '../../../nuevo/piezas/usar-medida';
import { dePila, deQuien, enLista, type Area } from './cuentas';
import { caraDe, ELIGEN, EQUIPO, PERSONAS, SE_VA } from './muestra';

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
  // En el teléfono sobra alto y falta ancho: la rueda se estira para que nadie se pise.
  const h = chica ? Math.round(w * 1.42) : Math.min(640, Math.max(500, w * 0.96));
  const [cx, cy] = [w / 2, h / 2];
  const r = chica ? 30 : 44;
  const [Rx, Ry] = [w / 2 - (chica ? 52 : 82), h / 2 - (chica ? 92 : 111)];
  const L = reparto(paso);
  const rayas: { readonly r: Rayita; readonly lugar: string }[] = [];
  /** Quien todavía no eligió, a mitad de camino entre el gimnasio y quien se va. */
  let falta: readonly [x: number, y: number] | null = null;
  const poner = (l: readonly Rayita[], x: number, y: number, a: number) =>
    l.forEach((raya, j) => {
      const b = a + (j - (l.length - 1) / 2) * Math.min(chica ? 0.27 : 0.21, 5 / Math.max(1, l.length));
      rayas.push({ r: raya, lugar: `translate(${f(x + Math.cos(b) * (r + 7))}px, ${f(y + Math.sin(b) * (r + 7))}px) rotate(${b.toFixed(3)}rad)` });
    });
  const lugares = EQUIPO.map((p, i) => {
    const a = -Math.PI / 2 + (i / EQUIPO.length) * Math.PI * 2;
    const [ex, ey] = [Math.cos(a) * Rx, Math.sin(a) * Ry];
    const d = Math.hypot(ex, ey);
    const [ux, uy] = [ex / d, ey / d];
    // Quien se va se corre un poco hacia afuera: sigue existiendo, pero ya no cuelga del gimnasio.
    const fuera = p.id === SE_VA && paso === 'eligen';
    const x = cx + ex + (fuera ? ux * (chica ? 6 : 24) : 0);
    const y = cy + ey + (fuera ? uy * (chica ? 6 : 24) : 0);
    poner(L[p.id] ?? [], x, y, Math.atan2(uy, ux));
    if (fuera) {
      const medio = ((chica ? 40 : 56) + d - r) / 2;
      falta = [cx + ux * medio, cy + uy * medio];
      L.nadie?.forEach((raya) => rayas.push({ r: raya, lugar: `translate(${f(cx + ux * (medio + 6))}px, ${f(cy + uy * (medio + 6))}px) rotate(${(Math.atan2(uy, ux) + Math.PI).toFixed(3)}rad)` }));
    }
    const cuantas = L[p.id]?.length ?? 0;
    const termina = p.id === SE_VA && paso === 'termina';
    const dice = p.seSuma ? (chica ? 'se suma' : 'se está sumando') : fuera ? 'por su cuenta' : termina ? 'termina' : `${cuantas} ${cuantas === 1 ? 'persona' : 'personas'}`;
    return { p, x, y, ux, uy, dice, d, y0: uy > -0.2 ? r + (chica ? 34 : 39) : -r - (chica ? 44 : 50), estado: p.seSuma ? 'suma' : fuera ? 'fue' : termina ? 'termina' : undefined };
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
        <svg viewBox={`0 0 ${f(w)} ${f(h)}`} role="img" aria-label="El equipo del gimnasio: cada rayita es una persona al lado de quien la acompaña; quien va con dos profesionales tiene dos">
          <defs>
            <clipPath id="vidrio-inst-cara">
              <circle r={r - 3} />
            </clipPath>
            <radialGradient id="vidrio-inst-vidrio" cx="0.36" cy="0.28" r="0.85">
              <stop offset="0" stopColor="var(--texto)" stopOpacity="0.34" />
              <stop offset="0.42" stopColor="var(--be-entrenamiento)" stopOpacity="0.16" />
              <stop offset="1" stopColor="var(--superficie)" stopOpacity="0.9" />
            </radialGradient>
          </defs>
          {rayas.map(({ r: raya, lugar }) => (
            <line key={raya.clave} x2={chica ? 9 : 13} data-tono={TONO[raya.area]} data-suelta={raya.suelta || undefined} style={{ transform: lugar, transitionDelay: seMueve ? `${raya.turno * 90}ms` : undefined }} />
          ))}
          {lugares.map(({ p, x, y, ux, uy, d, y0, dice, estado }) => (
            <g key={p.id} data-estado={estado} data-tono={TONO[p.area]} style={{ transform: `translate(${f(x)}px, ${f(y)}px)` }}>
              <path d={`M${f(-ux * (r + 6))} ${f(-uy * (r + 6))}L${f(-ux * (d - r - 22))} ${f(-uy * (d - r - 22))}`} />
              <circle r={r} />
              <image href={caraDe(p.cara)} x={3 - r} y={3 - r} width={2 * r - 6} height={2 * r - 6} clipPath="url(#vidrio-inst-cara)" />
              <text y={y0} className="be-inst-rueda__nombre">{dePila(p.nombre)}</text>
              <text y={y0 + 17} className="be-inst-rueda__dato">{dice}</text>
            </g>
          ))}
          {falta ? <text className="be-inst-rueda__dato" x={f(falta[0] + (chica ? 12 : 0))} y={f(falta[1] + (chica ? 22 : 24))}>por elegir</text> : null}
          <circle className="be-inst-rueda__centro" cx={cx} cy={cy} r={chica ? 40 : 56} />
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
        <b>Imaginá un gimnasio con {PERSONAS.length} personas y {EQUIPO.length} profesionales.</b> Cada rayita es una persona con ese profesional; {CON_DOS} van con dos. {dePila(EQUIPO.find((p) => p.seSuma)?.nombre ?? '')} se está sumando: Administración revisa su matrícula antes de que empiece.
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
          <h2 id="equipo-titulo">Alguien deja el equipo. <em>Nadie empieza de cero.</em></h2>
          <p className="be-inst__bajada">Los planes, las medidas y las revisiones son de cada persona. Cuando un profesional termine, cada una va a elegir con quién sigue y, si quiere, le va a abrir su historia.</p>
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
        </div>
        <Rueda paso={paso} seMueve={seMueve} />
      </div>
    </section>
  );
}
