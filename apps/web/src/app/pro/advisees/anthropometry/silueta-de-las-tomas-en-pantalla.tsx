'use client';

/**
 * RR-30 (WP-RESUMEN-Y-REVISIONES): la silueta de la última toma frente a la anterior, para los resúmenes. Las cuentas son
 * de `silueta-de-las-tomas.ts`, sin React; acá se dibujan.
 * - **La figura la elige el profesional** (Hombre o Mujer) y no se guarda en la toma (RR-D1; DL-111). Arranca elegida
 *   (pedido de Elián, 2/12): si la persona dijo en la app su sexo para los cálculos (DL-208), la suya; si no contestó, la
 *   de las ecuaciones con que se guardaron los cálculos de la toma, que eligió el profesional (DL-245: Carolina salía de
 *   hombre con «Ecuaciones de: Mujeres»; con «Prefiero no decirlo» no se deduce nada); si no, la última de este navegador
 *   (igura-elegida.ts) o la de la lámina. Los dos botones quedan a la vista: lo que elige el profesional manda.
 * - **Cada valor es un enlace** a Antropometría › Evolución con esa medida elegida (RR-32, `metrica=`) y el período que va
 *   de la toma anterior a la última. Los enlaces son el camino del teclado y del lector de pantalla; el dibujo va oculto
 *   para él. Pasar por un valor, o llegar con el foco, marca su sitio y su guía.
 * - **Los valores van en HTML,** con la letra de la página, al costado del cuerpo; con poco ancho, en una lista debajo
 *   de la figura. «Ver la lámina» abre la lámina completa de la última toma.
 * - Un solo color, la diferencia con su signo y su unidad: lo que significa depende del objetivo de la persona.
 */
import { COPY_ANTROPOMETRIA as C, type EncuadreEnSerie, type FamiliaDeLaLamina, type SexoDeLaLamina } from '@be/domain';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { usePerfilDeLaPersona } from '../datos-de-la-persona';
import { figuraDelSexo } from './figura-del-sexo';
import { FIGURA_POR_OMISION, figuraElegidaAntes, recordarLaFigura } from './figura-elegida';
import {
  cuantasHay,
  diferenciaEnPalabras,
  enElOtroTren,
  ESCENA_DE_LA_SILUETA,
  escenaDeLaSilueta,
  filasDelEncuadre,
  periodoDeLaEvolucion,
  siluetaDeLasTomas,
  vistaInicial,
  type FilaDeLaSilueta,
  type SitioEnLaEscena,
  type TomaDeLaSilueta,
} from './silueta-de-las-tomas';

/** La dirección de una vista de Antropometría con sus parámetros (la arma quien monta la silueta, con su vuelta). */
export type HrefDeAntropometria = (vista: 'evolucion' | 'lamina', extra: Readonly<Record<string, string>>) => string;

/** Los parámetros, para pegar a una dirección que ya tiene los suyos: «&metrica=…&desde=…». */
export const enLaDireccion = (extra: Readonly<Record<string, string>>): string =>
  Object.entries(extra)
    .map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('');

/** Las direcciones de Antropometría desde una pestaña de un área: `conVuelta` agrega la vuelta a la ficha, si la hay. */
export const hrefDeAntropometriaDesdeUnArea =
  (asesoradoId: string, conVuelta: (href: string) => string): HrefDeAntropometria =>
  (vista, extra) =>
    conVuelta(`/pro/advisees/anthropometry?id=${encodeURIComponent(asesoradoId)}&vista=${vista}${enLaDireccion(extra)}`);

const NOMBRE_DE_LA_FAMILIA: Readonly<Record<FamiliaDeLaLamina, string>> = { PERIMETROS: 'Perímetros', PLIEGUES: 'Pliegues' };

export function SiluetaDeLasTomas({
  ultima,
  anterior,
  href,
  pie = null,
  nombre = null,
  conLaLamina = true,
  figuraDeLaToma = null,
}: {
  ultima: TomaDeLaSilueta;
  anterior: TomaDeLaSilueta | null;
  href: HrefDeAntropometria;
  /** Lo que va debajo de la figura, antes de los enlaces (en Nutrición, el peso y las masas). */
  pie?: ReactNode;
  /** Cómo se nombra la toma que se mira, si el título de alrededor no lo dice ya («Esta toma», en «Tomas»). */
  nombre?: string | null;
  /** «Ver la lámina»: en «Tomas» ya está en la cabecera de la toma. */
  conLaLamina?: boolean;
  /**
   * DL-245: la figura que ya dice la toma, para cuando la persona no contestó su sexo: la de las ecuaciones de sus cálculos
   * (en «Tomas») o la que trae el informe (en las salidas, donde no está el perfil de la persona). `null`: ninguna. Con
   * «Prefiero no decirlo» no se usa.
   */
  figuraDeLaToma?: SexoDeLaLamina | null;
}) {
  const id = useId();
  const inicial = useMemo(() => vistaInicial(ultima.valores), [ultima.valores]);
  // La figura arranca elegida (pedido de Elián, 2/12): lo que elige el profesional manda; si no eligió, el sexo que la
  // persona declaró en la app (DL-208); si no contestó, el de las ecuaciones de la toma (DL-245: «Prefiero no decirlo» se
  // respeta y no se deduce nada); si no, la última de este navegador; si no, la de la lámina. La del navegador se lee
  // después de montar, para que el primer dibujo del servidor y el del navegador coincidan.
  const perfilDeLaPersona = usePerfilDeLaPersona();
  const [elegida, setElegida] = useState<SexoDeLaLamina | null>(null);
  const [antes, setAntes] = useState<SexoDeLaLamina | null>(null);
  useEffect(() => {
    setAntes(figuraElegidaAntes());
  }, []);
  const deLaToma = perfilDeLaPersona?.sex === 'NO_INDICA' ? null : figuraDeLaToma;
  const sexo: SexoDeLaLamina = elegida ?? figuraDelSexo(perfilDeLaPersona?.sex) ?? deLaToma ?? antes ?? FIGURA_POR_OMISION;
  const elegirLaFigura = (s: SexoDeLaLamina) => {
    setElegida(s);
    recordarLaFigura(s);
  };
  const [encuadre, setEncuadre] = useState<EncuadreEnSerie>(inicial.encuadre);
  const [familia, setFamilia] = useState<FamiliaDeLaLamina>(inicial.familia);
  const [activo, setActivo] = useState<string | null>(null);

  const hay = cuantasHay(ultima.valores);
  const enLaFamilia = (f: FamiliaDeLaLamina) => hay[f].TREN_SUPERIOR + hay[f].TREN_INFERIOR;
  const enElTren = (e: EncuadreEnSerie) => hay.PERIMETROS[e] + hay.PLIEGUES[e];
  const periodo = periodoDeLaEvolucion(ultima, anterior);
  const hrefDe = (clave: string) => href('evolucion', { metrica: clave, desde: periodo.desde, hasta: periodo.hasta });
  const otroTren = enElOtroTren(encuadre, familia, ultima.valores);
  const filas = filasDelEncuadre(encuadre, familia, ultima.valores, anterior?.valores ?? null);
  const elegirEncuadre = (e: EncuadreEnSerie) => {
    setEncuadre(e);
    // Si en el otro tren esta familia no tiene nada, se pasa a la que sí.
    if (hay[familia][e] === 0 && hay[familia === 'PERIMETROS' ? 'PLIEGUES' : 'PERIMETROS'][e] > 0) setFamilia(familia === 'PERIMETROS' ? 'PLIEGUES' : 'PERIMETROS');
  };

  return (
    <div className="silueta" data-figura={sexo} data-encuadre={encuadre} data-familia={familia}>
      <p className="silueta__tomas">
        <span>
          {nombre ? `${nombre}: ` : null}
          <strong>{ultima.texto}</strong>
        </span>
        <span className="tenue">{anterior ? ` · frente a la toma del ${anterior.texto}` : ' · sin una toma anterior con estas medidas'}</span>
      </p>
      <div className="silueta__controles">
        <Opciones
          id={`${id}-figura`}
          titulo={C.figura}
          opciones={[
            { valor: 'HOMBRE' as const, texto: C.figuraHombre },
            { valor: 'MUJER' as const, texto: C.figuraMujer },
          ]}
          elegida={sexo}
          onElegir={elegirLaFigura}
        />
        {enLaFamilia('PERIMETROS') > 0 && enLaFamilia('PLIEGUES') > 0 ? (
          <Opciones
            id={`${id}-familia`}
            titulo="Medidas"
            opciones={(['PERIMETROS', 'PLIEGUES'] as const).map((f) => ({ valor: f, texto: NOMBRE_DE_LA_FAMILIA[f], deshabilitada: hay[f][encuadre] === 0 }))}
            elegida={familia}
            onElegir={setFamilia}
          />
        ) : null}
        {enElTren('TREN_SUPERIOR') > 0 && enElTren('TREN_INFERIOR') > 0 ? (
          <Opciones id={`${id}-encuadre`} titulo={C.laminaEncuadre} opciones={(['TREN_SUPERIOR', 'TREN_INFERIOR'] as const).map((e) => ({ valor: e, texto: C.laminaEncuadres[e] }))} elegida={encuadre} onElegir={elegirEncuadre} />
        ) : null}
      </div>

      <p className="nota silueta__elegir">La figura es para ubicar estas medidas sobre el cuerpo. No se guarda en la toma: es solo para mirar.</p>
      <Escena sexo={sexo} encuadre={encuadre} familia={familia} ultima={ultima} anterior={anterior} hrefDe={hrefDe} activo={activo} onActivo={setActivo} />
      {filas.length === 0 ? <p className="nota">Esta toma no tiene {NOMBRE_DE_LA_FAMILIA[familia].toLocaleLowerCase('es-AR')} en el {C.laminaEncuadres[encuadre].toLocaleLowerCase('es-AR')}.</p> : null}

      {otroTren.length > 0 ? (
        <p className="nota silueta__otro-tren">
          En el {C.laminaEncuadres[encuadre === 'TREN_SUPERIOR' ? 'TREN_INFERIOR' : 'TREN_SUPERIOR'].toLocaleLowerCase('es-AR')}: {otroTren.join(' · ')}.{' '}
          <button type="button" className="boton boton--discreto boton--compacto" onClick={() => elegirEncuadre(encuadre === 'TREN_SUPERIOR' ? 'TREN_INFERIOR' : 'TREN_SUPERIOR')}>
            Verlas
          </button>
        </p>
      ) : null}

      {pie}
      <p className="silueta__pie">
        {conLaLamina ? (
          <Enlace className="boton boton--discreto boton--compacto" href={href('lamina', { evaluacion: ultima.evaluacionId })} data-silueta-lamina>
            <Icono nombre="imagen" tamano={15} />
            Ver la lámina
          </Enlace>
        ) : null}
        <Enlace className="boton boton--discreto boton--compacto" href={href('evolucion', { desde: periodo.desde, hasta: periodo.hasta })} data-silueta-evolucion>
          <Icono nombre="analizar" tamano={15} />
          Ver la evolución
        </Enlace>
      </p>
    </div>
  );
}

/** Un grupo de botones, uno apretado a la vez (`aria-pressed`); la figura empieza sin ninguno. */
function Opciones<T extends string>({
  id,
  titulo,
  opciones,
  elegida,
  onElegir,
}: {
  id: string;
  titulo: string;
  opciones: readonly { valor: T; texto: string; deshabilitada?: boolean }[];
  elegida: T | null;
  onElegir: (v: T) => void;
}) {
  return (
    <div className="silueta__grupo" role="group" aria-labelledby={`${id}-titulo`}>
      <span id={`${id}-titulo`} className="silueta__grupo-titulo">
        {titulo}
      </span>
      {opciones.map((o) => (
        <button key={o.valor} type="button" className="silueta__opcion" aria-pressed={o.valor === elegida} disabled={o.deshabilitada && o.valor !== elegida} onClick={() => onElegir(o.valor)}>
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** El contenido de un valor: el rótulo corto a la vista y, para el lector, el nombre completo y la diferencia en palabras. */
function ContenidoDelValor({ f, posterior, anterior }: { f: FilaDeLaSilueta; posterior: boolean; anterior: TomaDeLaSilueta | null }) {
  return (
    <>
      <span className="silueta__rotulo">
        <span aria-hidden="true">{f.rotulo}</span>
        <span className="visualmente-oculto">{f.nombre}</span>
        {posterior ? <span className="silueta__posterior">{C.laminaPosterior}</span> : null}
      </span>
      <span className="silueta__cifras">
        <strong className="cifra">{f.valor}</strong>
        {f.diferencia ? (
          <span className={f.resta ? 'silueta__diferencia cifra' : 'silueta__diferencia silueta__diferencia--sin-resta'} aria-hidden="true">
            {f.diferencia}
          </span>
        ) : null}
      </span>
      <span className="visualmente-oculto">
        {' '}
        en la última toma; {diferenciaEnPalabras(f, anterior)}. Ver su evolución.
      </span>
    </>
  );
}

/** Los valores sin la figura: antes de elegirla y en una ventana angosta. */
function ListaDeMedidas({
  filas,
  anterior,
  hrefDe,
  activo,
  onActivo,
  posteriores = new Set<string>(),
}: {
  filas: readonly FilaDeLaSilueta[];
  anterior: TomaDeLaSilueta | null;
  hrefDe: (clave: string) => string;
  activo: string | null;
  onActivo: (clave: string | null) => void;
  posteriores?: ReadonlySet<string>;
}) {
  if (filas.length === 0) return null;
  return (
    <ul className="silueta__lista">
      {filas.map((f) => (
        <li key={f.clave}>
          <Enlace
            href={hrefDe(f.clave)}
            className={`silueta__valor${activo === f.clave ? ' silueta__valor--activo' : ''}`}
            data-sitio={f.clave}
            onMouseEnter={() => onActivo(f.clave)}
            onMouseLeave={() => onActivo(null)}
            onFocus={() => onActivo(f.clave)}
            onBlur={() => onActivo(null)}
          >
            <ContenidoDelValor f={f} posterior={posteriores.has(f.clave)} anterior={anterior} />
          </Enlace>
        </li>
      ))}
    </ul>
  );
}

/** El dibujo de un sitio: el anillo de un perímetro (la mitad de atrás punteada) o el punto de un pliegue. */
function DibujoDelSitio({ s, activo }: { s: SitioEnLaEscena; activo: boolean }) {
  const clase = `silueta__sitio${s.posterior ? ' silueta__sitio--posterior' : ''}${activo ? ' silueta__sitio--activo' : ''}`;
  if (s.forma === 'ANILLO') {
    const arco = (barrido: 0 | 1) => `M${(s.cx - s.rx).toFixed(1)} ${s.cy.toFixed(1)}A${s.rx.toFixed(1)} ${s.ry.toFixed(1)} 0 0 ${barrido} ${(s.cx + s.rx).toFixed(1)} ${s.cy.toFixed(1)}`;
    return (
      <g className={clase} data-sitio={s.clave}>
        {activo ? <ellipse className="silueta__halo" cx={s.cx} cy={s.cy} rx={s.rx + 4} ry={s.ry + 4} /> : null}
        <path className="silueta__atras" d={arco(1)} />
        <path className="silueta__adelante" d={arco(0)} />
      </g>
    );
  }
  return (
    <g className={clase} data-sitio={s.clave}>
      {activo ? <circle className="silueta__halo" cx={s.cx} cy={s.cy} r={s.rx + 5} /> : null}
      <circle className="silueta__aro" cx={s.cx} cy={s.cy} r={s.rx} />
      <circle className="silueta__centro" cx={s.cx} cy={s.cy} r={2} />
    </g>
  );
}

function Escena({
  sexo,
  encuadre,
  familia,
  ultima,
  anterior,
  hrefDe,
  activo,
  onActivo,
}: {
  sexo: SexoDeLaLamina;
  encuadre: EncuadreEnSerie;
  familia: FamiliaDeLaLamina;
  ultima: TomaDeLaSilueta;
  anterior: TomaDeLaSilueta | null;
  hrefDe: (clave: string) => string;
  activo: string | null;
  onActivo: (clave: string | null) => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState<number | null>(null);
  const [altos, setAltos] = useState<Readonly<Record<string, number>>>({});
  const silueta = useMemo(() => siluetaDeLasTomas(sexo, encuadre, familia, ultima.valores, anterior?.valores ?? null), [sexo, encuadre, familia, ultima.valores, anterior?.valores]);
  const escena = ancho === null ? null : escenaDeLaSilueta(silueta, ancho, altos);

  // Lo que se mide antes de pintar: el ancho de la escena y el alto de los valores que bajaron de renglón. Los valores
  // iguales no vuelven a dibujar.
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => {
      setAncho((antes) => (antes === Math.round(el.clientWidth) ? antes : Math.round(el.clientWidth)));
      const crecidos: Record<string, number> = {};
      el.querySelectorAll<HTMLElement>('.silueta__escena a[data-sitio]').forEach((v) => {
        if (v.offsetHeight > ESCENA_DE_LA_SILUETA.etiqueta.alto) crecidos[v.dataset.sitio!] = v.offsetHeight;
      });
      setAltos((antes) => (JSON.stringify(antes) === JSON.stringify(crecidos) ? antes : crecidos));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  });

  if (silueta.sitios.length === 0) return <div ref={caja} />;
  const porClave = new Map(silueta.sitios.map((s) => [s.clave, s]));
  const posteriores = new Set(silueta.sitios.filter((s) => s.posterior).map((s) => s.clave));
  // Uno activo se dibuja último: queda encima de los demás.
  const sitios = escena ? [...escena.sitios].sort((a, b) => Number(a.clave === activo) - Number(b.clave === activo)) : [];
  return (
    <div className="silueta__caja">
      {/* La escena se mide por dentro del aire de la caja. */}
      <div ref={caja}>
      {escena ? (
        <div className={`silueta__escena${escena.enLista ? ' silueta__escena--en-lista' : ''}`} style={{ height: escena.alto }}>
          <div className="silueta__ventana" style={{ left: escena.ventana.x, top: escena.ventana.y, width: escena.ventana.ancho, height: escena.ventana.alto }}>
            <img className="silueta__figura" src={`/figura/${silueta.archivo}`} alt="" style={{ left: escena.imagen.x, top: escena.imagen.y, width: escena.imagen.ancho, height: escena.imagen.alto }} />
          </div>
          <svg className="silueta__trazos" viewBox={`0 0 ${escena.ancho} ${escena.alto}`} width={escena.ancho} height={escena.alto} aria-hidden="true">
            {escena.guias.map((g) => (
              <g key={g.clave} className={`silueta__guia${g.posterior ? ' silueta__guia--posterior' : ''}${activo === g.clave ? ' silueta__guia--activa' : ''}`}>
                <path d={g.trazo} />
                <circle cx={g.desde.x} cy={g.desde.y} r={2.4} />
              </g>
            ))}
            {sitios.map((s) => (
              <DibujoDelSitio key={s.clave} s={s} activo={activo === s.clave} />
            ))}
          </svg>
          {escena.etiquetas.map((e) => {
            const s = porClave.get(e.clave)!;
            return (
              <Enlace
                key={e.clave}
                href={hrefDe(e.clave)}
                className={`silueta__valor silueta__valor--${e.lado === 'IZQUIERDA' ? 'izquierda' : 'derecha'}${activo === e.clave ? ' silueta__valor--activo' : ''}`}
                style={{ top: e.arriba, width: ESCENA_DE_LA_SILUETA.etiqueta.ancho, minHeight: ESCENA_DE_LA_SILUETA.etiqueta.alto }}
                data-sitio={e.clave}
                onMouseEnter={() => onActivo(e.clave)}
                onMouseLeave={() => onActivo(null)}
                onFocus={() => onActivo(e.clave)}
                onBlur={() => onActivo(null)}
              >
                <ContenidoDelValor f={s} posterior={s.posterior} anterior={anterior} />
              </Enlace>
            );
          })}
        </div>
      ) : null}
      {/* En lista, en el orden de las tarjetas de la lámina (de la cabeza a los pies), no por columna. */}
      {escena?.enLista ? (
        <ListaDeMedidas filas={filasDelEncuadre(encuadre, familia, ultima.valores, anterior?.valores ?? null)} anterior={anterior} hrefDe={hrefDe} activo={activo} onActivo={onActivo} posteriores={posteriores} />
      ) : null}
      </div>
    </div>
  );
}
