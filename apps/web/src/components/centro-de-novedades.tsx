'use client';

/**
 * El centro de novedades del website (WP-NOVEDADES-Y-AVISOS, DL-133; RF-061, UC-P30), el mismo para el profesional y
 * para la persona, cada uno en su espacio.
 * - De la más nueva a la más vieja, de a 30, con «Ver más». Cada una dice qué pasó, quién y cuándo; nunca el contenido:
 *   eso está en la pantalla que la resuelve, que vuelve a autorizar.
 * - «Abrir» la marca leída (la API registra la primera lectura) y lleva a esa pantalla. Si en el website no hay una
 *   (un plan o un recordatorio, que viven en la app), queda leída y se dice dónde verla.
 * - Una novedad sin leer se distingue por el texto «Sin leer», no solo por el color (B10-10 §43).
 * - Cargando, error con «Reintentar» y vacío, como el resto (10-B10:343-378).
 * - En el espacio profesional (WP-TABLERO-ALTA-GAMA TB-05; DL-163 D-2), una novedad con quien la originó lleva su
 *   monograma en el lugar del ícono. Con «Ocultar nombres», su nombre pasa a la referencia también en el título y en el
 *   texto, que arma la API con él adentro. En la cuenta de la persona, nada cambia.
 */
import { COPY_NOVEDADES, type Novedad } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { fecha } from '../lib/formato';
import { useNombres } from '../lib/nombres-ocultos';
import type { RolDeQuien } from '../lib/retrato';
import { useSesionRequerida } from '../lib/sesion-requerida';
import { Cargando, ErrorConReintento } from './estados';
import { Icono } from './icono';
import { useAntesDeSalir } from './salida-segura';
import { Retrato } from './retrato';

export type EspacioDeNovedades = 'pro' | 'cuenta';

const POR_PAGINA = '30';

/** DL-213: el evento con el que el centro le avisa a la campana cuántas quedan sin leer (el número va en `detail`). */
export const EVENTO_NOVEDADES_SIN_LEER = 'be:novedades-sin-leer';

/** `recordedAt` de la más nueva de la lista, si queda alguna sin leer; `null` si no hay nada que marcar. */
export function hastaDeLaLista(items: readonly Pick<Novedad, 'recordedAt' | 'readAt'>[]): string | null {
  if (!items.some((n) => !n.readAt)) return null;
  return items.reduce<string | null>((max, n) => (max === null || Date.parse(n.recordedAt) > Date.parse(max) ? n.recordedAt : max), null);
}

/**
 * Adónde lleva cada novedad en el website; `null` cuando se ve en la app (un plan, una revisión, un recordatorio). La API
 * ya eligió la vista según quién la lee (la ficha o el espacio profesional para el profesional, los vínculos para la
 * persona): el destino no depende de en qué página está abierta la lista.
 */
export function destinoDeNovedad(n: Novedad): string | null {
  if (n.open.view === 'ADVISEE') return n.open.referenceId ? `/pro/advisees?id=${encodeURIComponent(n.open.referenceId)}` : '/pro';
  if (n.open.view === 'PRO_HOME') return '/pro';
  if (n.open.view === 'RELATIONSHIPS') return '/account/relationships';
  return null;
}

type Estado = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; items: Novedad[]; cursor: string | null; sinLeer: number };

export function CentroDeNovedades({ espacio }: { espacio: EspacioDeNovedades }) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const volver = espacio === 'pro' ? '/pro/news' : '/account/news';
  const { token, sesionPerdida } = useSesionRequerida(volver);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const [masCargando, setMasCargando] = useState(false);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [marcando, setMarcando] = useState(false);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);
  const nombres = useNombres();
  // La más nueva que se ve en la lista: «Marcar todas» llega hasta ahí, no hasta la hora de este equipo.
  const hasta = estado.tipo === 'listo' ? hastaDeLaLista(estado.items) : null;

  const cargar = useCallback(async () => {
    if (!token) return;
    setEstado({ tipo: 'cargando' });
    const r = await api.consultarNovedades(token, { limit: POR_PAGINA });
    if (sesionPerdida(r)) return;
    setEstado(r.ok ? { tipo: 'listo', items: r.datos.data, cursor: r.datos.page.nextCursor, sinLeer: r.datos.unreadCount } : { tipo: 'error' });
  }, [token, sesionPerdida]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function verMas() {
    if (!token || estado.tipo !== 'listo' || !estado.cursor) return;
    setMasCargando(true);
    const r = await api.consultarNovedades(token, { limit: POR_PAGINA, cursor: estado.cursor });
    setMasCargando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) setEstado({ tipo: 'listo', items: [...estado.items, ...r.datos.data], cursor: r.datos.page.nextCursor, sinLeer: r.datos.unreadCount });
    else setAviso(COPY_NOVEDADES.errorAlCargar);
  }

  async function abrir(n: Novedad) {
    if (!token || abriendo) return;
    setAbriendo(n.newsId);
    setAviso(null);
    const r = await api.abrirNovedad(token, n.newsId);
    setAbriendo(null);
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setAviso(COPY_NOVEDADES.errorAlCargar);
      return;
    }
    const destino = destinoDeNovedad(r.datos.data);
    if (destino) {
      antesDeSalir(() => router.push(destino));
      return;
    }
    // Sin pantalla en el website: queda leída acá mismo.
    setEstado((e) =>
      e.tipo === 'listo'
        ? { ...e, items: e.items.map((x) => (x.newsId === n.newsId ? r.datos.data : x)), sinLeer: n.readAt ? e.sinLeer : Math.max(0, e.sinLeer - 1) }
        : e,
    );
    if (estado.tipo === 'listo') {
      window.dispatchEvent(new CustomEvent(EVENTO_NOVEDADES_SIN_LEER, { detail: n.readAt ? estado.sinLeer : Math.max(0, estado.sinLeer - 1) }));
    }
  }

  /**
   * DL-213 (E11): marcar como vistas sin abrirlas. Las elegidas (`ids`) o todas las de la lista hasta la más nueva que se
   * vio (`hasta`, su `recordedAt`: una que llegó mientras se miraba no se marca sin verla). Un fallo no cambia nada.
   */
  async function marcar(cuales: { ids: string[] } | { hasta: string }) {
    if (!token || marcando) return;
    setMarcando(true);
    setAviso(null);
    setConfirmacion(null);
    const r = 'ids' in cuales ? await api.marcarNovedadesVistas(token, cuales.ids) : await api.marcarTodasLasNovedadesVistas(token, cuales.hasta);
    setMarcando(false);
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setAviso(COPY_NOVEDADES.noSePudoMarcar);
      return;
    }
    const ahora = new Date().toISOString();
    const { marked, unreadCount } = r.datos.data;
    setEstado((e) =>
      e.tipo === 'listo'
        ? {
            ...e,
            sinLeer: unreadCount,
            items: e.items.map((x) => {
              if (x.readAt) return x;
              const entra = 'ids' in cuales ? cuales.ids.includes(x.newsId) : Date.parse(x.recordedAt) <= Date.parse(cuales.hasta);
              return entra ? { ...x, readAt: ahora } : x;
            }),
          }
        : e,
    );
    setConfirmacion(COPY_NOVEDADES.marcadas(marked));
    window.dispatchEvent(new CustomEvent(EVENTO_NOVEDADES_SIN_LEER, { detail: unreadCount }));
  }

  if (estado.tipo === 'cargando') return <Cargando forma="lista" filas={3} />;
  if (estado.tipo === 'error') return <ErrorConReintento mensaje={COPY_NOVEDADES.errorAlCargar} onReintentar={() => void cargar()} />;
  if (estado.items.length === 0) {
    return <p className="novedades__vacio">{espacio === 'pro' ? COPY_NOVEDADES.vacioProfesional : COPY_NOVEDADES.vacio}</p>;
  }
  return (
    <section className="novedades" aria-labelledby="novedades-titulo">
      <div className="novedades__encabezado">
        <p id="novedades-titulo" className="nota">
          {estado.sinLeer === 0 ? 'Leíste todas tus novedades.' : estado.sinLeer === 1 ? 'Tenés una novedad sin leer.' : `Tenés ${estado.sinLeer} novedades sin leer.`}
        </p>
        {estado.sinLeer > 0 && hasta ? (
          <button type="button" className="boton boton--secundario boton--compacto" data-marcar-todas onClick={() => void marcar({ hasta })} disabled={marcando || abriendo !== null}>
            {COPY_NOVEDADES.marcarTodas}
          </button>
        ) : null}
      </div>
      <p className="nota novedades__confirmacion" role="status" aria-live="polite">
        {confirmacion ?? ''}
      </p>
      <ul className="novedades__lista">
        {estado.items.map((n) => {
          const destino = destinoDeNovedad(n);
          // La persona de la ficha a la que lleva, o uno de sus profesionales (una nota de coordinación, por ejemplo).
          const rol: RolDeQuien = n.source && n.open.referenceId === n.source.identityId ? 'asesorado' : 'profesional';
          const conocidos = n.source ? [{ actor: n.source, rol }] : [];
          const quien = n.source ? (rol === 'asesorado' ? nombres.delAsesorado(n.source) : nombres.delProfesional(n.source)) : null;
          return (
            <li key={n.newsId} className={`novedad${n.readAt ? '' : ' novedad--sin-leer'}`}>
              <span className="novedad__icono">{espacio === 'pro' && quien ? <Retrato nombre={quien} tamano="medio" /> : <Icono nombre={iconoDe(n)} />}</span>
              <div className="novedad__texto">
                <p className="novedad__titulo">
                  {nombres.enElTexto(n.title, conocidos)}
                  {n.readAt ? null : <span className="novedad__marca">{COPY_NOVEDADES.noLeida}</span>}
                </p>
                <p>{nombres.enElTexto(n.body, conocidos)}</p>
                <p className="nota">
                  {fecha(n.occurredAt ?? n.recordedAt)}
                  {destino === null && n.open.view !== 'NEWS' ? ' · Se ve en la app de BE.' : ''}
                </p>
              </div>
              <div className="novedad__acciones">
                {n.readAt ? null : (
                  <button
                    type="button"
                    className="boton boton--quieto boton--compacto novedad__marcar"
                    aria-label={COPY_NOVEDADES.marcarComoVistaDe(n.title)}
                    title={COPY_NOVEDADES.marcarComoVista}
                    data-marcar-vista
                    onClick={() => void marcar({ ids: [n.newsId] })}
                    disabled={marcando || abriendo !== null}
                  >
                    <Icono nombre="cerrar" tamano={18} />
                  </button>
                )}
                <button type="button" className="boton boton--secundario novedad__abrir" onClick={() => void abrir(n)} disabled={abriendo !== null || marcando}>
                  {abriendo === n.newsId ? 'Abriendo…' : destino ? COPY_NOVEDADES.abrir : n.readAt ? 'Leída' : COPY_NOVEDADES.marcarComoVista}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {aviso ? (
        <p className="campo__error" role="alert">
          {aviso}
        </p>
      ) : null}
      {estado.cursor ? (
        <button type="button" className="boton boton--secundario" onClick={() => void verMas()} disabled={masCargando}>
          {masCargando ? 'Cargando…' : 'Ver más'}
        </button>
      ) : null}
    </section>
  );
}

function iconoDe(n: Novedad) {
  if (n.kind === 'MEAL_LOG_REMINDER' || n.kind === 'TRAINING_LOG_REMINDER') return 'calendario' as const;
  if (n.scope === 'NUTRICION') return 'nutricion' as const;
  if (n.scope === 'ENTRENAMIENTO') return 'entrenamiento' as const;
  if (n.scope === 'ANTROPOMETRIA') return 'antropometria' as const;
  return 'novedades' as const;
}
