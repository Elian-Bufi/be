'use client';

/**
 * DL-236 · el recap para el teléfono (RF-INF-17, RD-05; tablero 11 del lienzo del informe): imágenes de 1080 × 1920
 * (historia 9:16) o 1080 × 1350 (carrusel 4:5), siempre en Azul noche, que el profesional descarga y comparte por fuera
 * de BE (nada se manda solo). Van la portada, hasta tres hallazgos con su frase, las pantallas de progreso que marcó (solo
 * con lo que va a favor) y «Lo que sigue», con la firma «hecho con BE». En la historia nada que haya que leer cae en los
 * 250 px de arriba y de abajo que tapa Instagram (las zonas seguras, que se pueden mostrar para revisar).
 * Las medidas del cuerpo y las fotos salen solo si el profesional las marcó en el recap.
 */
import { Enlace } from '../../../../components/enlace';
import { nombreCortoDeMetrica, numero } from '@be/domain';
import { useRef, useState } from 'react';
import isotipo from '../../../../marca/isotipo-96.png';
import { descargar, imagenDelNodo } from './exportar-imagen';
import { zipSinComprimir } from './zip-sin-comprimir';
import { FiguraDelHallazgo, GraficosDelHallazgo, type Lectura } from './salidas';
import {
  archivoDelRecap,
  baseDeLaToma,
  cambioPrincipal,
  diferencia,
  enCuantoTiempo,
  explicacionDelRecap,
  fechaDelRecap,
  hallazgoConDiasSinRegistro,
  iniciales,
  MEDIDAS_DEL_RECAP,
  NOMBRE_DEL_AREA_EN_LA_SALIDA,
  pantallasDelRecap,
  periodoCorto,
  PIE_DE_LOS_DIAS_SIN_REGISTRO,
  primerNombre,
  textoDeLaConstancia,
  TEXTO_DEL_RESULTADO,
  LARGO_DE_LO_QUE_SIGUE_EN_UNA_LAMINA,
  tamanoDelTitulo,
  valorConUnidad,
  type FormatoDelRecap,
  type PantallaDelRecap,
} from './salidas-reglas';

const ANCHO_DE_LA_MUESTRA = 300;

export function Recap({ lectura, volver }: { lectura: Lectura; volver: string }) {
  const i = lectura.informe;
  const [formato, setFormato] = useState<FormatoDelRecap>(i.recap.format);
  const [zonas, setZonas] = useState(true);
  const [estado, setEstado] = useState<string>('');
  const pantallas = pantallasDelRecap(i);
  const nodos = useRef<(HTMLDivElement | null)[]>([]);
  const m = MEDIDAS_DEL_RECAP[formato];
  const escala = ANCHO_DE_LA_MUESTRA / m.ancho;

  /** La imagen de una pantalla, o `null` si no se pudo armar. */
  const armar = async (k: number): Promise<Blob | null> => {
    const nodo = nodos.current[k];
    if (!nodo) return null;
    try {
      return await imagenDelNodo(nodo, m.ancho, m.alto);
    } catch {
      return null;
    }
  };
  const nombreDe = (k: number) => archivoDelRecap(lectura.nombre, k + 1, pantallas.length, formato);
  const bajar = async (k: number): Promise<boolean> => {
    setEstado(`Armando la imagen ${k + 1}…`);
    const imagen = await armar(k);
    if (!imagen) {
      setEstado(`No se pudo armar la imagen ${k + 1}. Probá de nuevo o con otro navegador.`);
      return false;
    }
    descargar(imagen, nombreDe(k));
    setEstado(`Lista la imagen ${k + 1} de ${pantallas.length}.`);
    return true;
  };
  /**
   * Todas juntas: con «Compartir» del teléfono si el navegador deja compartir archivos; si no, en un solo ZIP (varias
   * descargas seguidas, el navegador las bloquea). Dice cuáles no se pudieron armar.
   */
  const bajarTodas = async () => {
    const listas: { nombre: string; imagen: Blob }[] = [];
    const fallas: number[] = [];
    for (let k = 0; k < pantallas.length; k++) {
      setEstado(`Armando la imagen ${k + 1} de ${pantallas.length}…`);
      const imagen = await armar(k);
      if (imagen) listas.push({ nombre: nombreDe(k), imagen });
      else fallas.push(k + 1);
    }
    const queFallo = fallas.length === 0 ? '' : ` No se pudo armar ${fallas.length === 1 ? `la imagen ${fallas[0]}` : `las imágenes ${fallas.join(', ')}`}: probá con su botón.`;
    if (listas.length === 0) return setEstado(`No se pudo armar ninguna imagen.${queFallo}`);
    const archivos = listas.map((x) => new File([x.imagen], x.nombre, { type: 'image/png' }));
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: archivos })) {
      try {
        await navigator.share({ files: archivos, title: 'Recap de la revisión' });
        return setEstado(`Compartidas ${listas.length} de ${pantallas.length} imágenes.${queFallo}`);
      } catch {
        // Si se cancela o falla, se baja el ZIP.
      }
    }
    const zip = zipSinComprimir(await Promise.all(listas.map(async (x) => ({ nombre: x.nombre, datos: new Uint8Array(await x.imagen.arrayBuffer()) }))));
    descargar(new Blob([zip], { type: 'application/zip' }), archivoDelRecap(lectura.nombre, 0, pantallas.length, formato).replace(/-0-de-\d+-/, '-').replace(/\.png$/, '.zip'));
    setEstado(`Listas ${listas.length} de ${pantallas.length} imágenes, en un ZIP.${queFallo}`);
  };
  return (
    <div className="recap-pagina" data-salida="recap">
      <header className="recap-pagina__cabecera">
        <div>
          <h1>Recap de la revisión</h1>
          <p className="nota">
            Imágenes para que {primerNombre(lectura.nombre)} las guarde o las comparta. Nada se manda solo: las descargás vos. Van solo los hallazgos y el progreso que marcaste en el informe.
          </p>
        </div>
        <Enlace className="boton boton--secundario" href={volver}>
          Volver a la revisión
        </Enlace>
      </header>
      <div className="recap-pagina__herramientas">
        <fieldset className="segmentos">
          <legend className="visualmente-oculto">Formato</legend>
          <div className="segmentos__fila">
            {(['STORY_9_16', 'CAROUSEL_4_5'] as const).map((f) => (
              <label key={f} className="segmento">
                <input type="radio" name="formato-del-recap" checked={formato === f} onChange={() => setFormato(f)} />
                {MEDIDAS_DEL_RECAP[f].nombre}
              </label>
            ))}
          </div>
        </fieldset>
        {formato === 'STORY_9_16' ? (
          <label className="casilla">
            <input type="checkbox" checked={zonas} onChange={(e) => setZonas(e.target.checked)} />
            <span>Mostrar lo que tapa Instagram</span>
          </label>
        ) : null}
        <button type="button" className="boton boton--primario" onClick={() => void bajarTodas()} data-descargar-recap>
          Descargar las {pantallas.length} imágenes
        </button>
        <span className="nota" role="status" aria-live="polite">
          {estado}
        </span>
      </div>
      <ol className="recap-pagina__lista">
        {pantallas.map((p, k) => (
          <li key={`${formato}-${k}`} className="recap-pagina__item">
            <div className="recap-pagina__muestra" style={{ width: m.ancho * escala, height: m.alto * escala }}>
              <div
                ref={(n) => {
                  nodos.current[k] = n;
                }}
                className="recap"
                data-tema="azul-noche"
                data-formato={formato}
                data-pantalla={p.tipo}
                style={{ width: m.ancho, height: m.alto, transform: `scale(${escala})`, ['--zona' as string]: `${m.zonaSegura}px`, ['--margen' as string]: `${m.margen}px` }}
                role="img"
                aria-label={`Imagen ${k + 1} de ${pantallas.length}`}
              >
                <div className="recap__textura" aria-hidden="true" />
                <PantallaDelRecapEnImagen lectura={lectura} pantalla={p} />
                {zonas && m.zonaSegura > 0 ? (
                  <>
                    <div className="recap__zona recap__zona--arriba" data-no-exportar aria-hidden="true" />
                    <div className="recap__zona recap__zona--abajo" data-no-exportar aria-hidden="true" />
                  </>
                ) : null}
              </div>
            </div>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => void bajar(k)}>
              Descargar la {k + 1}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FirmaDelRecap() {
  return (
    <span className="recap__firma">
      <img src={isotipo.src} alt="" width={44} height={44} />
      hecho con BE
    </span>
  );
}

function PantallaDelRecapEnImagen({ lectura, pantalla: p }: { lectura: Lectura; pantalla: PantallaDelRecap }) {
  const i = lectura.informe;
  const area = NOMBRE_DEL_AREA_EN_LA_SALIDA[i.area].toLocaleUpperCase('es-AR');
  const nombre = primerNombre(lectura.nombre);
  if (p.tipo === 'PORTADA') {
    const items = pantallasDelRecap(i).filter((x): x is Extract<PantallaDelRecap, { tipo: 'HALLAZGO' }> => x.tipo === 'HALLAZGO');
    return (
      <div className="recap__contenido">
        <span className="recap__rotulo">
          TU REVISIÓN <span className="recap__punto" /> <span className="recap__rotulo-area">{area}</span>
        </span>
        <h2 className="recap__titulo recap__titulo--portada">{nombre}, esto vimos {enCuantoTiempo(i.period.start, i.period.end)}</h2>
        <span className="recap__pildora">{periodoCorto(i.period.start, i.period.end)}</span>
        <div className="recap__lista">
          {items.slice(0, 3).map((x) => (
            <div key={x.orden} className="recap__item">
              <span className="recap__numero">{String(x.orden).padStart(2, '0')}</span>
              <span>{x.frase}</span>
            </div>
          ))}
          {items.length > 3 ? <span className="recap__nota">y {items.length - 3} más</span> : null}
        </div>
        <FirmaDelRecap />
      </div>
    );
  }
  if (p.tipo === 'HALLAZGO') {
    const h = p.hallazgo;
    const e = h.evidence;
    // La figura siempre se dibuja: la silueta grande con los sitios marcados; los números, solo si se marcaron las medidas.
    // DL-237, regla 3: las fotos de chequeo no van en el recap (es una imagen para compartir): solo en el armado, la
    // presentación y el PDF.
    const dibujable = e.kind === 'CHARTS' || e.kind === 'FIGURE';
    // Sin nada que dibujar, el cambio principal como número grande, con su unidad y su base.
    const grande = dibujable ? null : cambioPrincipal(i);
    return (
      <div className="recap__contenido">
        <span className="recap__rotulo recap__rotulo--senal">{String(p.orden).padStart(2, '0')} · LO QUE VIMOS</span>
        <h2 className="recap__titulo" data-tamano={tamanoDelTitulo(p.frase)}>
          {p.frase}
        </h2>
        {dibujable ? (
          <div className="recap__tarjeta" data-evidencia={e.kind} data-sin-medidas={e.kind === 'FIGURE' && !i.recap.includeMeasures ? 'si' : undefined}>
            {e.kind === 'CHARTS' ? <GraficosDelHallazgo lectura={lectura} hallazgo={h} soloElPrimeroDisponible variante="recap" /> : <FiguraDelHallazgo lectura={lectura} hallazgo={h} conTabla={false} />}
          </div>
        ) : grande ? (
          <div className="recap__fecha" data-cambio-principal>
            <span className="recap__grande recap__grande--degradado">{grande.cambio}</span>
            <span>
              {grande.medida} · {grande.base}
            </span>
          </div>
        ) : null}
        <p className="recap__texto">{explicacionDelRecap(h.explanation, dibujable ? 190 : 320)}</p>
        {/* DL-244: solo si el carril de la lámina tiene un día sin registro. */}
        {hallazgoConDiasSinRegistro(i, h, true) ? <span className="recap__nota">○ {PIE_DE_LOS_DIAS_SIN_REGISTRO}</span> : null}
        <FirmaDelRecap />
      </div>
    );
  }
  if (p.tipo === 'FISICO') {
    const f = i.progress.physical;
    const base = baseDeLaToma(f?.comparedTake?.date ?? null, f?.against ?? 'PREVIOUS');
    const [principal] = p.medidas;
    return (
      <div className="recap__contenido">
        <span className="recap__rotulo">TU PROGRESO · LO FÍSICO</span>
        <div className="recap__fecha" data-cambio-principal>
          <span className="recap__grande recap__grande--degradado">{principal ? diferencia(principal.current, principal.compared) : ''}</span>
          <span>
            {principal ? nombreCortoDeMetrica(principal.key) : ''} · {base}
          </span>
        </div>
        <h2 className="recap__titulo">Vas en la dirección de tu objetivo</h2>
        <div className="recap__lista recap__lista--arriba">
          {p.medidas.slice(0, 3).map((x) => (
            <div key={x.key} className="recap__item recap__item--cambio">
              <span>{nombreCortoDeMetrica(x.key)}</span>
              <span className="recap__antes-y-despues">
                {valorConUnidad(x.compared)} → {valorConUnidad(x.current)}
              </span>
              <b className="recap__dato">{diferencia(x.current, x.compared)}</b>
            </div>
          ))}
        </div>
        <span className="recap__nota">Solo lo que va hacia lo que buscás.</span>
        <FirmaDelRecap />
      </div>
    );
  }  if (p.tipo === 'FUERZA') {
    return (
      <div className="recap__contenido">
        <span className="recap__rotulo">TU PROGRESO · LA FUERZA</span>
        <h2 className="recap__titulo">Moviste más que al empezar</h2>
        <div className="recap__lista recap__lista--arriba">
          {p.ejercicios.map((x) => {
            const valor = (s: typeof x.first) => (s ? `${numero(p.metrica === 'LOAD' ? s.load : (s.estimated1rm ?? s.load))} ${s.unit}` : '—');
            return (
              <div key={x.exerciseId} className="recap__item recap__item--doble">
                <span>{x.name ?? 'Ejercicio'}</span>
                <b className="recap__dato">
                  {valor(x.first)} → {valor(x.last)}
                </b>
              </div>
            );
          })}
        </div>
        <span className="recap__nota">{p.metrica === 'LOAD' ? 'La mejor serie de la primera y de la última sesión.' : 'El máximo estimado de la primera y de la última sesión.'}</span>
        <FirmaDelRecap />
      </div>
    );
  }
  if (p.tipo === 'CONSTANCIA') {
    return (
      <div className="recap__contenido">
        <span className="recap__rotulo">TU PROGRESO · LA CONSTANCIA</span>
        <span className="recap__grande">
          {p.constancia.count}
          <small>/{p.constancia.base}</small>
        </span>
        <h2 className="recap__titulo">{textoDeLaConstancia(p.constancia)}</h2>
        {p.constancia.previous ? (
          <span className="recap__nota">
            Antes, {p.constancia.previous.count} de {p.constancia.previous.base}.
          </span>
        ) : null}
        <FirmaDelRecap />
      </div>
    );
  }
  if (p.tipo === 'LO_QUE_SIGUE_COMPLETO') {
    return (
      <div className="recap__contenido">
        <span className="recap__rotulo">LO QUE SIGUE · LO QUE CAMBIA</span>
        <p className="recap__texto recap__texto--largo" data-tamano={p.texto.length > 400 ? 'chico' : 'mediano'}>
          {p.texto}
        </p>
        <FirmaDelRecap />
      </div>
    );
  }  const d = i.decision;
  return (
    <div className="recap__contenido">
      <span className="recap__rotulo">LO QUE SIGUE</span>
      {d.nextAction.nextReviewAt ? (
        <div className="recap__fecha">
          <span className="recap__grande recap__grande--degradado">{fechaDelRecap(d.nextAction.nextReviewAt)}</span>
          <span>tu próxima revisión</span>
        </div>
      ) : null}
      {/* Lo que cambia, si entra; si no, el resultado y lo que cambia entero en la lámina siguiente (nunca cortado). */}
      {(() => {
        const queCambia = d.nextAction.description.trim();
        const titulo = queCambia && queCambia.length <= LARGO_DE_LO_QUE_SIGUE_EN_UNA_LAMINA ? queCambia : TEXTO_DEL_RESULTADO[d.result];
        return (
          <h2 className="recap__titulo" data-tamano={tamanoDelTitulo(titulo)}>
            {titulo}
          </h2>
        );
      })()}
      <div className="recap__item recap__item--texto">{TEXTO_DEL_RESULTADO[d.result]}. Cualquier cosa, contame en la nota del día.</div>
      <div className="recap__autor">
        <span className="recap__monograma">{iniciales(i.author.name)}</span>
        <span>
          <b>{i.author.name}</b>
          <span>{NOMBRE_DEL_AREA_EN_LA_SALIDA[i.area]} · hecho con BE</span>
        </span>
      </div>
    </div>
  );
}
