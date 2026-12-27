'use client';

/**
 * La mesa donde se arma la lámina: la imagen que se le manda a la persona. A un lado, las hojas como van a salir; al otro, qué llevan.
 * - **Las tres a la vista,** si entran: se toca una y se elige qué muestra esa. En el teléfono, de a una.
 * - **Lo que se arma está en la dirección:** qué hoja, de qué toma o de cuáles, y el encuadre. Al cerrar, sigue lo que había debajo.
 * - **El tema es de la imagen,** no de BE: se recuerda en este navegador, el mismo que en la versión anterior. La figura es la que se
 *   eligió para mirar a la persona.
 * - **Lo que se quita es para esta imagen:** no borra nada de la persona, y la próxima vez está todo otra vez.
 */
import { COPY_ANTROPOMETRIA, encuadreEnSerie, MAXIMO_DE_TOMAS_EN_SERIE, nombreDelArchivoDeLaLamina, type EncuadreDeLaLamina, type TemaDeLaLamina } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { LaminaSvg } from '../../../../pro/advisees/anthropometry/lamina-dibujo';
import { descargarLamina } from '../../../../pro/advisees/anthropometry/lamina-descarga';
import { Casilla } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { Ventana } from '../../../piezas/ventana';
import { QueFigura } from './figura-con-medidas';
import { conOSinEsa, EN_EL_DIBUJO, HOJAS, hrefDeArmando, lasElegidas, laHoja, laTomaElegida, leerArmando, nombreDeLaHoja, ponerOQuitar, type Armando, type Hoja, type Parte } from './lamina';
import { elDiaEscrito, useLasHojas, type HojaArmada, type LoElegido } from './hojas-de-la-lamina';
import type { Toma } from './lectura';
import type { LoLeido } from './usar-lo-leido';
import './armar-lamina.css';

const C = COPY_ANTROPOMETRIA;

const EN_LA_DIRECCION: EnLaDireccion<Armando> = { parametro: 'lamina', leer: leerArmando, href: hrefDeArmando };
export const useArmando = () => useEnLaDireccion(EN_LA_DIRECCION, useSearchParams());
export type LoQueSeArma = ReturnType<typeof useArmando>;

/** El mismo lugar donde lo guarda la versión anterior: el que se eligió allá vale acá. */
const CLAVE_DEL_TEMA = 'be-lamina-tema';
const TEMAS: readonly TemaDeLaLamina[] = ['CLARO', 'OSCURO', 'AZUL'];
function elTemaDeAntes(): TemaDeLaLamina {
  try {
    const guardado = window.localStorage.getItem(CLAVE_DEL_TEMA);
    return TEMAS.find((t) => t === guardado) ?? 'CLARO';
  } catch {
    return 'CLARO';
  }
}

/** Lo que tiene que medir cada hoja para verlas juntas, y lo que hay entre una y otra. En rem. */
const [LO_MENOS, ENTRE] = [13, 1.25];
const NADA_QUITADO: LoElegido = { quitadas: { circunferencias: new Set(), pliegues: new Set(), conclusiones: new Set() }, series: null };

export function Lamina({ leido, arma }: { leido: LoLeido; arma: LoQueSeArma }) {
  const { filtros: armando, abierto, abrir, cerrar } = arma;
  const hoja = laHoja(abierto);
  const [tema, setTema] = useState(elTemaDeAntes);
  const [elegido, setElegido] = useState(NADA_QUITADO);
  const [enTamanoReal, setEnTamanoReal] = useState(false);
  const [descarga, setDescarga] = useState<{ readonly de: string; readonly esta: 'preparando' | 'hecha' | 'error' } | null>(null);
  /** Las varias que se habían elegido, para volver a ellas después de mirar una sola. */
  const [lasDeAntes, setLasDeAntes] = useState<Armando['varias']>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [mesa, { ancho, rem }] = useMedida<HTMLDivElement>();

  const { toma, noEsta } = laTomaElegida(leido.tomas, armando.de);
  const elegidas = lasElegidas(leido.tomas, armando.varias ?? 'ultimas');
  const varias = armando.varias !== null;
  const tomas = varias ? elegidas : [toma];
  const { armar, deAntes, releer } = useLasHojas({ tomas, armando, figura: leido.figura, tema, elegido });
  const juntas = !enTamanoReal && ancho >= (3 * LO_MENOS + 2 * ENTRE) * rem;
  const aLaVista = juntas ? HOJAS : [hoja];
  const armadas = new Map(aLaVista.map((h) => [h, armar(h)]));
  const suya = armadas.get(hoja)!;

  const cambiar = (cambio: Partial<Armando>, otra: Hoja = hoja) => abrir(otra, (a) => ({ ...a, ...cambio }));
  const elegirTema = (t: TemaDeLaLamina) => {
    setTema(t);
    try {
      window.localStorage.setItem(CLAVE_DEL_TEMA, t);
    } catch {
      // Sin dónde guardarlo, vale mientras la mesa está abierta.
    }
  };
  const poner = (partes: readonly Parte[], va: boolean) =>
    setElegido((e) => {
      if (hoja === 'conclusiones' && varias) {
        const antes = suya.partes.filter((p) => suya.puestas.has(p.clave)).map((p) => p.clave);
        const claves = partes.map((p) => p.clave);
        return { ...e, series: va ? [...antes, ...claves] : antes.filter((c) => !claves.includes(c)) };
      }
      return { ...e, quitadas: { ...e.quitadas, [hoja]: ponerOQuitar(e.quitadas[hoja], partes.flatMap((p) => p.claves), va) } };
    });

  const encuadre = varias ? encuadreEnSerie(armando.encuadre) : armando.encuadre;
  const archivo = nombreDelArchivoDeLaLamina({ modo: varias ? 'SERIE' : 'MEDICION', hoja: EN_EL_DIBUJO[hoja], encuadre: armando.encuadre, fechas: tomas.map((t) => t.dia) });
  // Lo que se dice de una descarga vale para esa imagen: si después se cambia algo, se va.
  const estaImagen = JSON.stringify([archivo, tema, leido.figura, suya.descripcion, [...suya.puestas]]);
  const esta = descarga?.de === estaImagen ? descarga.esta : null;
  const preparando = descarga?.esta === 'preparando';
  // La hoja lleva una figura y nada dice cuál es la de esta persona: antes de bajarla, se elige. En el teléfono el selector queda más
  // abajo que el botón, y una lámina con la figura equivocada ya se le mandó a alguien.
  const faltaLaFigura = !leido.figuraSabida && hoja !== 'conclusiones' ? 'Antes de descargarla, elegí con qué figura va: está en «Figura».' : null;
  const descargar = async () => {
    if (!svg.current || faltaLaFigura) return;
    setDescarga({ de: estaImagen, esta: 'preparando' });
    const quedo = await descargarLamina(svg.current, archivo).then(
      () => 'hecha' as const,
      () => 'error' as const,
    );
    setDescarga({ de: estaImagen, esta: quedo });
  };

  return (
    <div className="be-armarlamina">
      <Ventana
        titulo="La lámina"
        bajada="La imagen para la persona, con lo que elijas. Se descarga y se la mandás."
        ancho="grande"
        enLaDireccion
        alCerrar={cerrar}
        pie={
          <>
            <p className="be-ventana__estado be-armarlamina__estado" role="status" data-error={esta === 'error' ? '' : undefined}>
              {esta === 'hecha' ? `Se descargó: ${archivo}` : esta === 'error' ? C.imagenNoSePudo : (suya.falta ?? faltaLaFigura ?? '')}
            </p>
            {suya.estado === 'lista' ? (
              <button type="button" className="be-boton be-boton--secundario" onClick={() => setEnTamanoReal((x) => !x)}>
                {enTamanoReal ? C.laminaVerEntera : C.laminaAmpliar}
              </button>
            ) : null}
            <button type="button" className="be-boton" {...siNoEspera(preparando || suya.estado !== 'lista' || suya.falta !== null || faltaLaFigura !== null, () => void descargar())}>
              {preparando ? C.preparandoImagen : 'Descargar la imagen'}
            </button>
          </>
        }
      >
        {noEsta && !varias ? <p className="be-aparte">{C.laminaEvaluacionPedidaNoEsta}</p> : null}
        {deAntes ? <Falla texto="No se pudo actualizar: la lámina está armada con lo que se leyó antes." reintentar={releer} /> : null}
        <div className="be-armarlamina__mesa" data-tamano-real={enTamanoReal ? '' : undefined}>
          <div ref={mesa} className="be-armarlamina__lienzo" data-juntas={juntas ? '' : undefined} style={conVariables({ '--cuantas': aLaVista.length, '--entre': `${ENTRE}rem` })}>
            <Segmento etiqueta="Qué hoja" valor={hoja} opciones={HOJAS.map((h) => ({ valor: h, texto: nombreDeLaHoja(h, varias) }))} alElegir={(h) => cambiar({}, h)} />
            <div className="be-armarlamina__hojas" {...(enTamanoReal ? { role: 'region', tabIndex: 0, 'aria-label': 'La lámina en tamaño real: se recorre con las flechas' } : {})}>
              {aLaVista.map((h) => (
                <UnaHoja key={h} hoja={armadas.get(h)!} tema={tema} elegida={juntas ? h === hoja : null} refDelSvg={h === hoja ? svg : undefined} alElegir={() => cambiar({}, h)} />
              ))}
            </div>
          </div>
          <div className="be-armarlamina__opciones">
            <div className="be-armarlamina__tomas">
              <Segmento
                etiqueta="De cuántas tomas"
                valor={varias ? 'varias' : 'una'}
                opciones={[
                  { valor: 'una', texto: 'Una toma' },
                  { valor: 'varias', texto: 'Varias tomas' },
                ]}
                alElegir={(v) => {
                  setLasDeAntes(armando.varias);
                  cambiar({ varias: v === 'varias' ? (lasDeAntes ?? 'ultimas') : null });
                }}
              />
              {varias ? null : (
                <Desplegable
                  etiqueta="De qué toma"
                  valor={toma.id}
                  opciones={[...leido.tomas].reverse().map((t) => ({ valor: t.id, texto: `${elDiaEscrito(t)}${t.hora ? `, ${t.hora}` : ''}`, detalle: t.metricas.size === 1 ? '1 medida' : `${t.metricas.size} medidas` }))}
                  alElegir={(de) => cambiar({ de })}
                />
              )}
            </div>
            {varias ? <CualesTomas tomas={leido.tomas} elegidas={elegidas} alCambiar={(cuales) => cambiar({ varias: cuales })} /> : null}
            <div className="be-armarlamina__como">
              {juntas || hoja !== 'conclusiones' ? (
                <>
                  <Opcion nombre="Encuadre">
                    <Segmento<EncuadreDeLaLamina>
                      etiqueta="Encuadre"
                      valor={encuadre}
                      opciones={(varias ? (['TREN_SUPERIOR', 'TREN_INFERIOR'] as const) : (['ENTERO', 'TREN_SUPERIOR', 'TREN_INFERIOR'] as const)).map((e) => ({ valor: e, texto: C.laminaEncuadres[e] }))}
                      alElegir={(e) => cambiar({ encuadre: e })}
                    />
                  </Opcion>
                  <Opcion nombre="Figura">
                    <QueFigura sexo={leido.figura} sabida={leido.figuraSabida} alElegir={leido.alElegirFigura} />
                  </Opcion>
                </>
              ) : null}
              <Opcion nombre="Tema">
                <Segmento etiqueta="Tema de la lámina" valor={tema} opciones={TEMAS.map((t) => ({ valor: t, texto: C.laminaTemas[t] }))} alElegir={elegirTema} />
              </Opcion>
            </div>
            {suya.partes.length > 0 ? <QueMuestra key={`${hoja}${varias}`} titulo={nombreDeLaHoja(hoja, varias)} hoja={suya} alPoner={poner} /> : null}
            <Notas hoja={suya} varias={varias} />
          </div>
        </div>
      </Ventana>
    </div>
  );
}

function Opcion({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div>
      <span aria-hidden="true">{nombre}</span>
      {children}
    </div>
  );
}

/** Con las tres a la vista, `elegida` dice si es la que se está armando. Se elige también con los nombres de arriba. */
function UnaHoja({ hoja, tema, elegida, refDelSvg, alElegir }: { hoja: HojaArmada; tema: TemaDeLaLamina; elegida: boolean | null; refDelSvg?: React.Ref<SVGSVGElement>; alElegir: () => void }) {
  return (
    <div className="be-armarlamina__hoja" data-elegida={elegida === null ? undefined : elegida} onClick={elegida === false ? alElegir : undefined}>
      {hoja.estado === 'falla' && hoja.falla ? (
        <Falla texto={hoja.falla.dice} reintentar={hoja.falla.reintentar} />
      ) : hoja.estado === 'espera' ? (
        <span className="be-espera" role="status">
          <span className="visualmente-oculto">Leyendo lo que lleva…</span>
        </span>
      ) : (
        <LaminaSvg tema={tema} descripcion={hoja.descripcion} refDelSvg={refDelSvg}>
          {hoja.dibujo}
        </LaminaSvg>
      )}
    </div>
  );
}

function CualesTomas({ tomas, elegidas, alCambiar }: { tomas: readonly Toma[]; elegidas: readonly Toma[]; alCambiar: (cuales: readonly string[]) => void }) {
  const llenas = elegidas.length >= MAXIMO_DE_TOMAS_EN_SERIE;
  return (
    <fieldset className="be-armarlamina__partes">
      <legend>Qué tomas</legend>
      <p className="be-nota">Hasta {MAXIMO_DE_TOMAS_EN_SERIE}, por fecha: T1 es la más vieja.</p>
      <div>
        {[...tomas].reverse().map((t) => {
          const i = elegidas.findIndex((e) => e.id === t.id);
          return (
            <Casilla key={t.id} marcada={i >= 0} deshabilitada={i < 0 && llenas} alCambiar={() => alCambiar(conOSinEsa(elegidas, t.id))}>
              {elDiaEscrito(t)}
              {t.hora ? `, ${t.hora}` : ''}
              {i >= 0 ? <b> T{i + 1}</b> : null}
            </Casilla>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Hasta cuántas letras tiene un nombre para que entren dos por renglón. */
const EN_DOS_COLUMNAS = 26;

function QueMuestra({ titulo, hoja: { partes, puestas, hasta }, alPoner }: { titulo: string; hoja: HojaArmada; alPoner: (partes: readonly Parte[], va: boolean) => void }) {
  const todas = puestas.size === partes.length;
  const temas = [...new Set(partes.map((p) => p.tema ?? ''))];
  const llena = hasta !== null && puestas.size >= hasta;
  return (
    <fieldset className="be-armarlamina__partes">
      <legend>Qué muestra {titulo}</legend>
      {hasta === null ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alPoner(partes, !todas)}>
          {todas ? 'Quitar todo' : 'Poner todo'}
        </button>
      ) : (
        <p className="be-nota">Hasta {hasta}. Cada método va aparte: no se comparan entre sí.</p>
      )}
      {temas.map((tema) => {
        const suyas = partes.filter((p) => (p.tema ?? '') === tema);
        return (
          <div key={tema} role={tema ? 'group' : undefined} aria-label={tema || undefined} data-largas={suyas.some((p) => p.detalle !== null || p.texto.length > EN_DOS_COLUMNAS) ? '' : undefined}>
            {tema ? <h4 aria-hidden="true">{tema}</h4> : null}
            {suyas.map((p) => (
              <Casilla key={p.clave} marcada={puestas.has(p.clave)} deshabilitada={llena && !puestas.has(p.clave)} detalle={p.detalle} alCambiar={(va) => alPoner([p], va)}>
                {p.texto}
              </Casilla>
            ))}
          </div>
        );
      })}
    </fieldset>
  );
}

function Notas({ hoja, varias }: { hoja: HojaArmada; varias: boolean }) {
  const notas = hoja.notas.filter((n) => n.cuales === undefined || n.cuales.length > 0);
  return (
    <div className="be-armarlamina__notas">
      {notas.map((n) => (
        <p key={n.dice} className="be-nota">
          {n.cuales ? (
            <>
              <strong>{n.dice}:</strong> {n.cuales.join(' · ')}
            </>
          ) : (
            n.dice
          )}
        </p>
      ))}
      <p className="be-nota">{varias ? C.laminaExplicacionDeResta : C.explicacionDeFigura}</p>
    </div>
  );
}
