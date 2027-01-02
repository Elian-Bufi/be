'use client';

/**
 * Medir bien: se elige una medida, se elige la forma de tomarla y se recorren los pasos sobre el cuerpo.
 * - **En la dirección va qué se está mirando** (`?medida=…&forma=…`): se puede volver, recargar o pasarle el enlace a alguien.
 * - **El aro lleva la cuenta**: un tramo por paso. Donde hay que esperar para leer, cuenta esos segundos de verdad.
 */
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import '../clinica/clinica.css';
import { Fuentes } from '../clinica/comunes';
import { Cuerpo, type AdondeVa, type CuerpoVivo } from '../clinica/cuerpo';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import './medir.css';
import { CINTURA_DE_LA_FIGURA, FAMILIAS, FUENTES_DE_MEDIR, MEDIDAS, type Forma, type Medida, type Nombre } from './medidas';

const RUTA = '/nuevo/medir';
const JUNTAS = 'juntas';
const hrefDe = (medida: string, forma?: string) => `${RUTA}?medida=${medida}${forma ? `&forma=${forma}` : ''}`;

let instrumentos: Promise<void> | null = null;
/** Lo que se pone sobre el cuerpo. Una sola vez por visita; si no llega, el próximo intento lo vuelve a pedir. */
const traerInstrumentos = (): Promise<void> => {
  const p = (instrumentos ??= new Promise<void>((listo, fallo) => {
    const e = document.createElement('script');
    e.onload = () => (window as unknown as { BE_INSTRUMENTOS: { listo: Promise<void> } }).BE_INSTRUMENTOS.listo.then(listo, fallo);
    e.onerror = () => {
      e.remove();
      fallo(new Error('no llegó'));
    };
    e.src = '/medir-3d/instrumentos.js';
    document.head.append(e);
  }));
  p.catch(() => (instrumentos = null));
  return p;
};

export function Medir() {
  const { token } = useSesionRequerida(RUTA);
  const pide = useSearchParams();
  if (!token) return <EsperandoSesion />;
  const medida = MEDIDAS.find((m) => m.clave === pide.get('medida')) ?? MEDIDAS.find((m) => m.clave === 'perimetro-cintura')!;
  const familia = FAMILIAS.find((f) => f.medidas.includes(medida))!;
  const ir = (clave: string) => cambiarLaDireccion(hrefDe(clave), { agregarAlHistorial: true });
  return (
    <div className="be-clinica be-medir">
      <header className="be-cabeza">
        <h1>
          Medir <em>bien</em>
        </h1>
        <p className="be-nota">Dónde se toma cada medida y cómo.</p>
        <Segmento etiqueta="Con qué se mide" valor={familia.id} opciones={FAMILIAS.map((f) => ({ valor: f.id, texto: f.nombre, cuantas: f.medidas.length }))} alElegir={(id) => ir(FAMILIAS.find((f) => f.id === id)!.medidas[0]!.clave)} />
      </header>
      <LaMedida key={medida.clave} medida={medida} forma={pide.get('forma')} alElegirForma={(f) => cambiarLaDireccion(hrefDe(medida.clave, f), { agregarAlHistorial: false })}>
        <Segmento etiqueta="Qué se mide" valor={medida.clave} opciones={familia.medidas.map((m) => ({ valor: m.clave, texto: m.corto, dicho: m.nombre }))} alElegir={ir} />
      </LaMedida>
    </div>
  );
}

type Quien = 'otra' | 'casa';
/** Una medida entera. Sin `children` va adentro de una ventana, que ya lleva el nombre en su título. */
export function LaMedida({ medida, forma, alElegirForma, children }: { medida: Medida; forma: string | null; alElegirForma: (forma: string) => void; children?: ReactNode }) {
  const [quien, setQuien] = useState<Quien>('otra');
  const enCasa = quien === 'casa' ? medida.enCasa : null;
  const comparando = !enCasa && forma === JUNTAS && medida.juntas ? medida.juntas : null;
  const esta = enCasa ?? medida.formas.find((f) => f.id === forma) ?? medida.formas[0]!;
  const formas = [...medida.formas.map((f) => ({ valor: f.id, texto: f.nombre })), ...(medida.juntas ? [{ valor: JUNTAS, texto: 'Las tres, juntas' }] : [])];
  return (
    <LosPasos key={`${esta.id}-${comparando ? JUNTAS : ''}`} medida={medida} forma={esta} comparando={comparando}>
      {children}
      {children || medida.enCasa ? (
        <div className="be-medir__titulo">
          {children ? <h2>{medida.nombre}</h2> : null}
          {medida.enCasa ? (
            <Segmento
              etiqueta="Quién la toma"
              valor={quien}
              opciones={[
                { valor: 'otra', texto: 'La toma un profesional' },
                { valor: 'casa', texto: 'En casa' },
              ]}
              alElegir={setQuien}
            />
          ) : null}
        </div>
      ) : null}
      {!enCasa && formas.length > 1 ? <Segmento etiqueta="Con qué forma" valor={comparando ? JUNTAS : esta.id} opciones={formas} alElegir={alElegirForma} /> : null}
    </LosPasos>
  );
}

function LosPasos({ medida, forma, comparando, children }: { medida: Medida; forma: Forma; comparando: Medida['juntas'] | null; children: ReactNode }) {
  const [cual, setCual] = useState(0);
  const [sigueSolo, setSigueSolo] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const pasos = forma.pasos;
  const paso = pasos[cual]!;
  const contado = useCuenta(comparando ? 0 : (paso.segundos ?? 0), `${cual}-${vuelta}`);
  const ir = (i: number) => {
    setSigueSolo(false);
    setCual(i);
    setVuelta((v) => v + 1);
  };
  useEffect(() => {
    if (!sigueSolo) return;
    if (cual === pasos.length - 1) return setSigueSolo(false);
    const t = setTimeout(() => setCual(cual + 1), 4200);
    return () => clearTimeout(t);
  }, [sigueSolo, cual, pasos.length]);
  const nombres = comparando ? CINTURA_DE_LA_FIGURA.map((c): Nombre => ({ p: c.p, texto: `${String(c.cm.toFixed(1)).replace('.', ',')} cm`, lado: 'derecha' })) : (paso.nombres ?? []);
  return (
    <div className="be-clinica__dos">
      <div className="be-clinica__queda">
        <ElCuerpo mira={comparando ? comparando.mira : paso.mira} nombres={nombres} aro={<AroDePasos cuantos={comparando ? 1 : pasos.length} cual={comparando ? 0 : cual} contando={contado} />}>
          <p className="be-clinica__donde">{comparando ? 'Las tres, en la misma figura' : paso.nombre}</p>
          {contado ? (
            <p className="be-medir__cuenta" data-listo={contado.va >= contado.de ? '' : undefined}>
              <strong>{contado.va}</strong>
              <span>{contado.va >= contado.de ? 'Leé ahora' : contado.de === 1 ? 'segundo' : `de ${contado.de} segundos`}</span>
            </p>
          ) : null}
        </ElCuerpo>
      </div>
      <div className="be-clinica__elige be-medir__elige">{children}</div>
      <div className="be-clinica__lee">
        {comparando ? (
          <section aria-label="Las tres formas, juntas">
            <ol className="be-medir__juntas">
              {CINTURA_DE_LA_FIGURA.map((c) => (
                <li key={c.id}>
                  <strong>{String(c.cm.toFixed(1)).replace('.', ',')} cm</strong>
                  <span>{medida.formas.find((f) => f.id === c.id)!.nombre}</span>
                </li>
              ))}
            </ol>
            <p>{comparando.texto}</p>
          </section>
        ) : (
          <section aria-label="Los pasos">
            <p className="be-medir__dice">{forma.dice}</p>
            <ol className="be-medir__pasos">
              {pasos.map((p, i) => (
                <li key={p.nombre} data-va={i === cual ? '' : undefined} data-hecho={i < cual ? '' : undefined}>
                  <button type="button" aria-expanded={i === cual} onClick={() => ir(i)}>
                    <i aria-hidden="true">{i + 1}</i>
                    <span>{p.nombre}</span>
                  </button>
                  {i === cual ? <p>{p.texto}</p> : null}
                </li>
              ))}
            </ol>
            <div className="be-medir__manejo">
              {cual < pasos.length - 1 ? (
                <button type="button" className="be-boton" onClick={() => ir(cual + 1)}>
                  Siguiente
                  <Icono nombre="derecha" tamano={18} />
                </button>
              ) : paso.segundos ? (
                <button type="button" className="be-boton" onClick={() => ir(cual)}>
                  <Icono nombre="repetir" tamano={18} />
                  Contar de nuevo
                </button>
              ) : (
                <button type="button" className="be-boton" onClick={() => ir(0)}>
                  <Icono nombre="repetir" tamano={18} />
                  Desde el principio
                </button>
              )}
              <button
                type="button"
                className="be-boton be-boton--secundario"
                onClick={() => {
                  if (!sigueSolo && cual === pasos.length - 1) setCual(0);
                  setSigueSolo((s) => !s);
                }}
              >
                <Icono nombre={sigueSolo ? 'pausa' : 'empezar'} tamano={18} />
                {sigueSolo ? 'Pausar' : 'Verlo de corrido'}
              </button>
            </div>
            {medida.formas.length > 1 && cual === pasos.length - 1 ? <p className="be-nota">Al lado del número, anotá la forma: {forma.nombre}. La próxima vez, la misma.</p> : null}
            {medida.enCasa ? null : <p className="be-nota">Para esta hace falta que la tome otra persona.</p>}
          </section>
        )}
        <section aria-labelledby="medir-fuentes">
          <h3 id="medir-fuentes">De dónde sale</h3>
          <Fuentes fuentes={(comparando ? medida.formas.flatMap((f) => f.fuentes) : forma.fuentes).map((f) => FUENTES_DE_MEDIR[f])} />
        </section>
      </div>
    </div>
  );
}

/** Cuenta de a un segundo, de verdad. Sin nada que contar, `null`. */
function useCuenta(de: number, vez: string): { readonly va: number; readonly de: number } | null {
  const [va, setVa] = useState(0);
  useEffect(() => {
    setVa(0);
    if (!de) return;
    let n = 0;
    // Un momento para que el plicómetro llegue a la piel antes de empezar.
    let t = setTimeout(function otro() {
      n += 1;
      setVa(n);
      if (n < de) t = setTimeout(otro, 1000);
    }, 1900);
    return () => clearTimeout(t);
  }, [de, vez]);
  return de ? { va, de } : null;
}

/** El cuerpo con los instrumentos ya traídos, y los nombres que siguen a su punto. */
function ElCuerpo({ mira, nombres, aro, children }: { mira: AdondeVa; nombres: readonly Nombre[]; aro: ReactNode; children: ReactNode }) {
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const [vez, setVez] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const van = useRef(nombres);
  van.current = nombres;
  useEffect(() => {
    let sigue = true;
    setEstado('cargando');
    traerInstrumentos().then(
      () => sigue && setEstado('listo'),
      () => sigue && setEstado('falla'),
    );
    return () => {
      sigue = false;
    };
  }, [vez]);
  const acomodar = useCallback((c: CuerpoVivo) => {
    const caja = lista.current;
    if (!caja) return;
    const ancho = caja.clientWidth;
    const puestos: { e: HTMLElement; x: number; y: number; mide: number; alto: number }[] = [];
    van.current.forEach((n, i) => {
      const e = caja.children[i] as HTMLElement | undefined;
      if (!e) return;
      const { x, y } = c.enPantalla(n.p);
      const mide = e.offsetWidth;
      const pedido = n.lado === 'izquierda' ? x - 16 - mide : x + 16;
      // Si no entra de su lado, pasa al otro; y nunca se sale de la lámina.
      const otro = n.lado === 'izquierda' ? x + 16 : x - 16 - mide;
      const entra = (q: number) => q >= 6 && q + mide <= ancho - 6;
      const queda = entra(pedido) ? pedido : entra(otro) ? otro : Math.min(Math.max(6, pedido), ancho - 6 - mide);
      puestos.push({ e, x: queda, y, mide, alto: e.offsetHeight + 2 });
    });
    // Dos que se tocan se separan lo justo, uno para arriba y otro para abajo.
    puestos.sort((a, b) => a.y - b.y);
    for (let vuelta = 0; vuelta < 3; vuelta++)
      puestos.forEach((b, i) => {
        for (const a of puestos.slice(0, i)) {
          const falta = (a.alto + b.alto) / 2 - (b.y - a.y);
          if (falta <= 0 || a.x >= b.x + b.mide || b.x >= a.x + a.mide) continue;
          a.y -= falta / 2;
          b.y += falta / 2;
        }
      });
    for (const { e, x, y } of puestos) {
      e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - e.offsetHeight / 2)}px)`;
      e.style.visibility = 'visible';
    }
  }, []);
  if (estado !== 'listo')
    return (
      <div className="be-clinica__lamina">
        <div className="be-clinica__espera">{estado === 'falla' ? <Falla texto="No pudimos traer la cinta y el calibre. Los pasos se leen igual." reintentar={() => setVez((v) => v + 1)} /> : <p role="status">Trayendo el cuerpo…</p>}</div>
      </div>
    );
  return (
    <Cuerpo mira={mira} aro={aro} alDibujar={acomodar}>
      {children}
      <ul ref={lista} className="be-medir__nombres" aria-label="Lo que se señala">
        {nombres.map((n) => (
          <li key={`${n.texto}${n.p.join()}`}>{n.texto}</li>
        ))}
      </ul>
    </Cuerpo>
  );
}

const enElAro = (grados: number, r = 99): string => {
  const a = (grados * Math.PI) / 180;
  return `${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`;
};
/** El aro de BE con un tramo por paso. El punto queda al final de lo recorrido; al esperar para leer, avanza con los segundos. */
function AroDePasos({ cuantos, cual, contando }: { cuantos: number; cual: number; contando: { readonly va: number; readonly de: number } | null }) {
  const tramo = 360 / cuantos;
  const aire = cuantos > 1 ? 2.2 : 0;
  const marcas = Array.from({ length: 60 }, (_, i) => `M${enElAro(i * 6, 95)}L${enElAro(i * 6, i % 5 ? 93.5 : 91.5)}`).join('');
  const va = contando ? (cual + contando.va / contando.de) * tramo : (cual + 1) * tramo;
  return (
    <svg className="be-clinica__aro be-medir__aro" viewBox="-4 -4 208 208" aria-hidden="true">
      <path d={marcas} />
      {Array.from({ length: cuantos }, (_, i) => {
        const [de, a] = [i * tramo + aire, (i + 1) * tramo - aire];
        const estado = i < cual ? 'hecho' : i > cual ? undefined : contando && contando.va < contando.de ? 'espera' : 'va';
        return cuantos === 1 ? <circle key={i} cx="100" cy="100" r="99" data-va={estado} /> : <path key={i} data-va={estado} d={`M${enElAro(de)}A99 99 0 ${a - de > 180 ? 1 : 0} 1 ${enElAro(a)}`} />;
      })}
      {cuantos === 1 ? null : (
        <g className="be-clinica__punto" style={{ transform: `rotate(${va - aire}deg)`, ...(contando && contando.va ? { transitionDuration: '1000ms', transitionTimingFunction: 'linear' } : {}) }}>
          <circle className="be-medir__brillo" cx="100" cy="1" r="5.5" />
          <circle cx="100" cy="1" r="2.6" />
        </g>
      )}
    </svg>
  );
}
