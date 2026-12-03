'use client';

/**
 * Estados de carga compartidos (10-B10:343-378): «Cargando…» o un esqueleto, sin datos ficticios; error con «Reintentar», y «Ver más»
 * para listas por cursor. DL-113 suma el estado vacío con su paso siguiente, para que todas las pantallas lo digan
 * igual: qué falta y qué se puede hacer, nunca un cero.
 */
import { COPY, type NombreDeIcono } from '@be/domain';
import type { ReactNode } from 'react';
import type { EstadoDeLista } from '../lib/lista';
import { Aviso } from './formulario';
import { Icono } from './icono';

/**
 * La forma de lo que viene, mientras carga (pedido de Dirección del 2026-12-02: «una app sin contenido hasta que se
 * cargue»): `lista` (renglones con su monograma), `tarjeta` (tarjetas con título y texto), `tabla` (encabezado y filas),
 * `grafico` (un lienzo con su eje), `columnas` (los días de una semana) y `renglones` (los datos de una sección).
 */
export type FormaDeCarga = 'lista' | 'tarjeta' | 'tabla' | 'grafico' | 'columnas' | 'renglones';

/**
 * Una región de estado: el lector de pantalla anuncia que se está cargando, y la marca respeta «reducir movimiento».
 * Sin `forma`, «Cargando…» en texto, como siempre. Con `forma`, un esqueleto: bloques grises del alto de lo que viene,
 * quietos y sin ningún valor (B10-10 §15, B10-08 §29: nunca un número ni un dato inventado mientras carga), con
 * «Cargando…» solo para el lector. `que` completa lo que dice el lector: «Cargando los pendientes…».
 */
export function Cargando({ forma, filas = 3, que, mudo = false }: { forma?: FormaDeCarga; filas?: number; que?: string; /** Solo la forma, sin anunciar nada: cuando un texto visible al lado ya lo dice. */ mudo?: boolean } = {}) {
  if (!forma) {
    return (
      <p className="cargando" role="status">
        Cargando…
      </p>
    );
  }
  const n = Math.max(1, Math.min(filas, 12));
  return (
    <div className={`esqueleto esqueleto--${forma}`} role={mudo ? undefined : 'status'} aria-busy={mudo ? undefined : true} aria-hidden={mudo ? true : undefined} data-esqueleto={forma}>
      {mudo ? null : <span className="visualmente-oculto">{que ? `Cargando ${que}…` : 'Cargando…'}</span>}
      <div className="esqueleto__forma" aria-hidden="true">
        {forma === 'grafico' ? (
          <span className="esqueleto__lienzo" />
        ) : (
          Array.from({ length: n }, (_, i) => (
            <span key={i} className="esqueleto__pieza">
              {forma === 'lista' ? <span className="esqueleto__circulo" /> : null}
              <span className="esqueleto__textos">
                <span className="esqueleto__barra esqueleto__barra--titulo" />
                {forma !== 'renglones' && forma !== 'tabla' ? <span className="esqueleto__barra" /> : null}
                {forma === 'tarjeta' || forma === 'columnas' ? <span className="esqueleto__barra esqueleto__barra--corta" /> : null}
              </span>
            </span>
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Lo que todavía no hay, dicho como tal, con el paso siguiente si existe (una acción real). Desde DL-211, debajo puede ir
 * un ejemplo rotulado de cómo se va a ver (`VistaDeEjemplo`), nunca en su lugar.
 */
export function EstadoVacio({ titulo, children, accion, icono }: { titulo: string; children?: ReactNode; accion?: ReactNode; icono?: NombreDeIcono }) {
  return (
    <div className={icono ? 'estado-vacio estado-vacio--con-icono' : 'estado-vacio'}>
      {/* Con un ícono, el estado se dibuja como lo que es (qué falta y qué se puede hacer), no como una caja vacía. */}
      {icono ? <Icono nombre={icono} tamano={24} /> : null}
      <p className="estado-vacio__titulo">{titulo}</p>
      {children}
      {accion ? <div className="acciones">{accion}</div> : null}
    </div>
  );
}

/**
 * Un estado dicho en el lugar de lo que falta (WP-ESCRITORIO-AMABLE, pantallas 15 y 19): un ícono, qué pasó, por qué y
 * qué se puede hacer. Se reconoce por el ícono y por el título, no por un color. Lo usan el gráfico de una métrica en
 * «Analizar» y un indicador o una tarjeta del Resumen: una falla nunca se presenta como ausencia de datos, y una
 * ausencia nunca como un cero.
 */
export function BloqueDeEstado({
  tipo,
  icono,
  titulo = null,
  children,
  onReintentar = null,
  deQue,
  textoDelBoton = COPY.reintentar,
  rol,
}: {
  /** Va en la clase del bloque. `cargando` se dibuja con borde punteado y se anuncia al lector de pantalla. */
  tipo: string;
  icono: NombreDeIcono;
  titulo?: string | null;
  children: ReactNode;
  onReintentar?: (() => void) | null;
  /** Qué se reintenta, para el lector de pantalla cuando hay varios «Reintentar» en la vista. */
  deQue?: string;
  /** Lo que dice el botón, si no alcanza con «Reintentar»: «Reintentar lo que faltó» dice qué se vuelve a pedir. */
  textoDelBoton?: string;
  /** Cómo se anuncia al aparecer. Por omisión, solo `cargando` (como estado). */
  rol?: 'alert' | 'status';
}) {
  return (
    <div className={`estado-de-grafico estado-de-grafico--${tipo}`} role={rol ?? (tipo === 'cargando' ? 'status' : undefined)}>
      <Icono nombre={icono} tamano={24} />
      <div className="estado-de-grafico__texto">
        {titulo ? <p className="estado-de-grafico__titulo">{titulo}</p> : null}
        <p className="nota">{children}</p>
      </div>
      {onReintentar ? (
        <button type="button" className="boton boton--secundario boton--compacto" onClick={onReintentar}>
          <Icono nombre="actualizar" tamano={18} />
          {textoDelBoton}
          {deQue ? <span className="visualmente-oculto"> {deQue}</span> : null}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorConReintento({ mensaje = COPY.errorDeVista, onReintentar }: { mensaje?: string; onReintentar: () => void }) {
  return (
    <Aviso tipo="error">
      <p>
        {mensaje}{' '}
        <button type="button" className="boton boton--discreto" onClick={onReintentar}>
          {COPY.reintentar}
        </button>
      </p>
    </Aviso>
  );
}

export function VerMas<T>({ estado, onVerMas }: { estado: EstadoDeLista<T>; onVerMas: () => void }) {
  if (estado.tipo !== 'listo' || !estado.siguiente) return null;
  return (
    <div className="acciones">
      {/* Lo que falló es traer los siguientes, no la vista: lo que ya se ve sigue ahí. */}
      {estado.mas === 'error' ? (
        <p className="nota" role="alert">
          {COPY.errorAlTraerMas}
        </p>
      ) : null}
      <button type="button" className="boton boton--secundario" onClick={onVerMas} disabled={estado.mas === 'cargando'} aria-busy={estado.mas === 'cargando'}>
        {estado.mas === 'cargando' ? 'Cargando…' : estado.mas === 'error' ? COPY.reintentar : 'Ver más'}
      </button>
    </div>
  );
}
