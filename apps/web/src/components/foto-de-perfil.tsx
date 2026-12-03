'use client';

/**
 * DL-219 (pedido de Dirección del 2026-12-03) · «Tu foto», en la cuenta: la foto de perfil, grande y redonda, con
 * «Subir una foto» (o «Cambiar»), «Quitar» y quién la ve. Autocontenida: lee la sesión, sube y quita sola; la página de la
 * cuenta solo la monta.
 * - **Antes de subirla, el encuadre:** un recorte cuadrado en un canvas, centrado, con el zoom y la posición (deslizadores
 *   y arrastrando la foto). Se sube el cuadrado de 640 px ya recortado; el servidor igual la revisa, la recodifica sin
 *   metadatos y la deja cuadrada.
 * - Subir una nueva reemplaza la anterior; quitarla pide confirmar. Al terminar, cada avatar de la pantalla se actualiza.
 * - Nada de reconocimiento facial ni de análisis: el navegador solo recorta.
 */
import { CODIGOS_DE_SESION_NO_VALIDA, LIMITES_DE_MEDIO, TipoDeImagenSchema, type TipoDeImagen } from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as EventoDePuntero, type RefObject } from 'react';
import { api, nuevaClaveDeIdempotencia } from '../lib/api';
import { arrastrar, dondeDibujar, ENCUADRE_INICIAL, ZOOM_MAXIMO, type Encuadre } from '../lib/encuadre';
import { olvidarFotoDePerfil, useFotoDePerfil } from '../lib/fotos-de-perfil';
import { revisarImagen, subirImagen, type ImagenElegida, type ProblemaDeImagen } from '../lib/medios';
import { useSesion } from '../lib/sesion';
import { Icono } from './icono';

export const COPY_FOTO_DE_PERFIL = {
  titulo: 'Tu foto',
  subir: 'Subir una foto',
  cambiar: 'Cambiar',
  quitar: 'Quitar',
  quienLaVe:
    'La ven vos, tus profesionales mientras el vínculo esté activo (no en pausa ni terminado) y, si sos profesional, las personas que acompañás y Administración. Nadie más.',
  tipos: 'JPG, PNG o WebP, de hasta 10 MB.',
  encuadre: 'Elegí el encuadre',
  ayudaDelEncuadre: 'Arrastrá la foto o usá los controles. Se ve redonda, como en BE.',
  zoom: 'Zoom',
  horizontal: 'Posición horizontal',
  vertical: 'Posición vertical',
  usar: 'Usar esta foto',
  cancelar: 'Cancelar',
  subiendo: 'Guardando tu foto…',
  guardada: 'Listo: ya está tu foto.',
  confirmarQuitar: '¿Quitamos tu foto? Vuelven a verse tus iniciales.',
  siQuitar: 'Sí, quitarla',
  noQuitar: 'No',
  quitada: 'Quitamos tu foto.',
  noSeGuardo: 'No pudimos guardar tu foto. Probá de nuevo.',
  noSeQuito: 'No pudimos quitar tu foto. Probá de nuevo.',
  problema: {
    TIPO: 'Elegí una foto JPG, PNG o WebP.',
    TAMANO: 'La foto pesa más de 10 MB. Elegí otra.',
    DIMENSIONES: 'La foto tiene que medir entre 64 y 8000 píxeles por lado.',
    ILEGIBLE: 'No pudimos abrir esa imagen. Probá con otra.',
  } satisfies Readonly<Record<ProblemaDeImagen, string>>,
} as const;

/** El lado del lienzo del encuadre, en píxeles de CSS. */
const LADO_DEL_LIENZO = 280;

/** El cuadrado elegido, de 640 px, en WebP (o JPEG si el navegador no codifica WebP). */
async function recortar(imagen: HTMLImageElement, e: Encuadre): Promise<{ readonly contenido: Blob; readonly tipo: TipoDeImagen } | null> {
  const lado = LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil;
  const lienzo = document.createElement('canvas');
  lienzo.width = lado;
  lienzo.height = lado;
  const contexto = lienzo.getContext('2d');
  if (!contexto) return null;
  contexto.fillStyle = 'white';
  contexto.fillRect(0, 0, lado, lado);
  contexto.imageSmoothingQuality = 'high';
  const d = dondeDibujar(imagen.naturalWidth, imagen.naturalHeight, lado, e);
  contexto.drawImage(imagen, d.dx, d.dy, d.dw, d.dh);
  const codificar = (tipo: TipoDeImagen) => new Promise<Blob | null>((listo) => lienzo.toBlob(listo, tipo, 0.9));
  const webp = await codificar('image/webp');
  if (webp && webp.type === 'image/webp' && webp.size > 0) return { contenido: webp, tipo: 'image/webp' };
  const jpeg = await codificar('image/jpeg');
  return jpeg && jpeg.type === 'image/jpeg' && jpeg.size > 0 ? { contenido: jpeg, tipo: 'image/jpeg' } : null;
}

type Paso =
  | { readonly tipo: 'viendo' }
  | { readonly tipo: 'encuadrando'; readonly elegida: ImagenElegida; readonly imagen: HTMLImageElement }
  | { readonly tipo: 'subiendo' }
  | { readonly tipo: 'confirmando-quitar' }
  | { readonly tipo: 'quitando' };

export function FotoDePerfil() {
  const id = useId();
  const { sesion } = useSesion();
  const identidad = sesion?.identidadId ?? null;
  const token = sesion?.token ?? null;
  const foto = useFotoDePerfil(identidad, 'medium');
  const [paso, setPaso] = useState<Paso>({ tipo: 'viendo' });
  const [aviso, setAviso] = useState<{ readonly tono: 'bien' | 'mal'; readonly texto: string } | null>(null);
  const [encuadre, setEncuadre] = useState<Encuadre>(ENCUADRE_INICIAL);
  const archivo = useRef<HTMLInputElement>(null);
  const tituloDelEncuadre = useRef<HTMLHeadingElement>(null);
  const botonPrincipal = useRef<HTMLButtonElement>(null);
  const clave = useRef<string | null>(null);

  const tieneFoto = foto.tipo === 'lista';

  async function alElegir(lista: FileList | null) {
    const elegido = lista?.[0];
    if (archivo.current) archivo.current.value = '';
    if (!elegido) return;
    setAviso(null);
    const r = await revisarImagen(elegido);
    if (!r.ok) return setAviso({ tono: 'mal', texto: COPY_FOTO_DE_PERFIL.problema[r.problema] });
    const imagen = new Image();
    imagen.onload = () => {
      setEncuadre(ENCUADRE_INICIAL);
      clave.current = nuevaClaveDeIdempotencia();
      setPaso({ tipo: 'encuadrando', elegida: r.imagen, imagen });
    };
    imagen.onerror = () => setAviso({ tono: 'mal', texto: COPY_FOTO_DE_PERFIL.problema.ILEGIBLE });
    imagen.src = r.imagen.vistaPrevia;
  }

  // Al abrir el encuadre, el foco va a su título; al cerrarlo, vuelve al botón de la tarjeta.
  const estabaEncuadrando = useRef(false);
  useEffect(() => {
    if (paso.tipo === 'encuadrando') tituloDelEncuadre.current?.focus();
    else if (estabaEncuadrando.current && paso.tipo === 'viendo') botonPrincipal.current?.focus();
    estabaEncuadrando.current = paso.tipo === 'encuadrando';
  }, [paso.tipo]);

  async function usarEstaFoto() {
    if (paso.tipo !== 'encuadrando' || !token || !identidad) return;
    const { elegida, imagen } = paso;
    setPaso({ tipo: 'subiendo' });
    const cuadrado = await recortar(imagen, encuadre);
    const paraSubir: ImagenElegida = cuadrado ? { ...elegida, paraSubir: cuadrado, ancho: LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil, alto: LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil } : elegida;
    const r = await subirImagen(token, paraSubir, { finalidad: 'PROFILE_PHOTO', procedencia: 'PERSON_PROVIDED', autoria: null }, clave.current ?? nuevaClaveDeIdempotencia());
    if (!r.ok) {
      setPaso({ tipo: 'encuadrando', elegida, imagen });
      return setAviso({ tono: 'mal', texto: r.tipo === 'API' && CODIGOS_DE_SESION_NO_VALIDA.has(r.codigo) ? 'Tu sesión venció. Volvé a entrar para guardar tu foto.' : COPY_FOTO_DE_PERFIL.noSeGuardo });
    }
    olvidarFotoDePerfil(identidad);
    setPaso({ tipo: 'viendo' });
    setAviso({ tono: 'bien', texto: COPY_FOTO_DE_PERFIL.guardada });
  }

  async function quitar() {
    if (!token || !identidad) return;
    setPaso({ tipo: 'quitando' });
    const r = await api.quitarMiFotoDePerfil(token, nuevaClaveDeIdempotencia());
    setPaso({ tipo: 'viendo' });
    if (!r.ok) return setAviso({ tono: 'mal', texto: COPY_FOTO_DE_PERFIL.noSeQuito });
    olvidarFotoDePerfil(identidad);
    setAviso({ tono: 'bien', texto: COPY_FOTO_DE_PERFIL.quitada });
    botonPrincipal.current?.focus();
  }

  if (!identidad) return null;
  const ocupado = paso.tipo === 'subiendo' || paso.tipo === 'quitando';

  return (
    <section className="seccion foto-de-perfil" aria-labelledby={`${id}-titulo`} data-foto-de-perfil={tieneFoto ? 'con-foto' : 'sin-foto'}>
      <h2 id={`${id}-titulo`}>{COPY_FOTO_DE_PERFIL.titulo}</h2>
      <div className="foto-de-perfil__cuerpo">
        <span className="foto-de-perfil__circulo" aria-busy={foto.tipo === 'cargando'}>
          {foto.tipo === 'lista' ? <img src={foto.dataUrl} alt="Tu foto de perfil" width={640} height={640} decoding="async" /> : <Icono nombre="persona" tamano={24} />}
        </span>
        <div className="foto-de-perfil__lado">
          <p className="nota foto-de-perfil__quien">{COPY_FOTO_DE_PERFIL.quienLaVe}</p>
          {paso.tipo === 'confirmando-quitar' ? (
            <div className="foto-de-perfil__acciones" role="group" aria-label={COPY_FOTO_DE_PERFIL.confirmarQuitar}>
              <p className="foto-de-perfil__pregunta">{COPY_FOTO_DE_PERFIL.confirmarQuitar}</p>
              <button type="button" className="boton boton--peligro boton--compacto" onClick={() => void quitar()} autoFocus>
                {COPY_FOTO_DE_PERFIL.siQuitar}
              </button>
              <button type="button" className="boton boton--quieto boton--compacto" onClick={() => setPaso({ tipo: 'viendo' })}>
                {COPY_FOTO_DE_PERFIL.noQuitar}
              </button>
            </div>
          ) : (
            <div className="foto-de-perfil__acciones">
              <input
                ref={archivo}
                id={`${id}-archivo`}
                className="visualmente-oculto"
                type="file"
                accept={TipoDeImagenSchema.options.join(',')}
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void alElegir(e.target.files)}
              />
              <button ref={botonPrincipal} type="button" className="boton boton--secundario boton--compacto" disabled={ocupado || paso.tipo === 'encuadrando'} onClick={() => archivo.current?.click()} data-subir-foto>
                <Icono nombre="camara" tamano={18} />
                {tieneFoto ? COPY_FOTO_DE_PERFIL.cambiar : COPY_FOTO_DE_PERFIL.subir}
              </button>
              {tieneFoto ? (
                <button type="button" className="boton boton--quieto boton--compacto" disabled={ocupado || paso.tipo === 'encuadrando'} onClick={() => setPaso({ tipo: 'confirmando-quitar' })} data-quitar-foto>
                  {COPY_FOTO_DE_PERFIL.quitar}
                </button>
              ) : null}
              <span className="nota foto-de-perfil__tipos">{COPY_FOTO_DE_PERFIL.tipos}</span>
            </div>
          )}
        </div>
      </div>

      {paso.tipo === 'encuadrando' || paso.tipo === 'subiendo' ? (
        <Recorte
          id={id}
          paso={paso}
          encuadre={encuadre}
          alCambiar={setEncuadre}
          titulo={tituloDelEncuadre}
          alUsar={() => void usarEstaFoto()}
          alCancelar={() => {
            setPaso({ tipo: 'viendo' });
            setAviso(null);
          }}
        />
      ) : null}

      <p className={`foto-de-perfil__aviso${aviso?.tono === 'mal' ? ' foto-de-perfil__aviso--mal' : ''}`} role="status" aria-live="polite">
        {paso.tipo === 'subiendo' ? COPY_FOTO_DE_PERFIL.subiendo : (aviso?.texto ?? '')}
      </p>
    </section>
  );
}

/** El encuadre: la foto en un lienzo cuadrado con el círculo encima, el zoom, la posición y las dos salidas. */
function Recorte({
  id,
  paso,
  encuadre,
  alCambiar,
  titulo,
  alUsar,
  alCancelar,
}: {
  id: string;
  paso: Paso;
  encuadre: Encuadre;
  alCambiar: (e: Encuadre) => void;
  titulo: RefObject<HTMLHeadingElement | null>;
  alUsar: () => void;
  alCancelar: () => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const imagenRef = useRef<HTMLImageElement | null>(null);
  const arrastre = useRef<{ x: number; y: number; desde: Encuadre } | null>(null);
  if (paso.tipo === 'encuadrando') imagenRef.current = paso.imagen;
  const imagen = imagenRef.current;
  const subiendo = paso.tipo === 'subiendo';

  const dibujar = useCallback(() => {
    const c = lienzo.current;
    if (!c || !imagen) return;
    const densidad = Math.min(window.devicePixelRatio || 1, 2);
    const lado = Math.round(LADO_DEL_LIENZO * densidad);
    if (c.width !== lado) {
      c.width = lado;
      c.height = lado;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, lado, lado);
    ctx.imageSmoothingQuality = 'high';
    const d = dondeDibujar(imagen.naturalWidth, imagen.naturalHeight, lado, encuadre);
    ctx.drawImage(imagen, d.dx, d.dy, d.dw, d.dh);
  }, [imagen, encuadre]);

  useEffect(() => dibujar(), [dibujar]);

  function alApretar(e: EventoDePuntero<HTMLCanvasElement>) {
    if (subiendo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { x: e.clientX, y: e.clientY, desde: encuadre };
  }
  function alMover(e: EventoDePuntero<HTMLCanvasElement>) {
    const a = arrastre.current;
    if (!a || !imagen) return;
    alCambiar(arrastrar(imagen.naturalWidth, imagen.naturalHeight, LADO_DEL_LIENZO, a.desde, e.clientX - a.x, e.clientY - a.y));
  }
  function alSoltar() {
    arrastre.current = null;
  }

  return (
    <div className="recorte-de-foto" role="group" aria-labelledby={`${id}-encuadre`}>
      <h3 id={`${id}-encuadre`} ref={titulo} tabIndex={-1}>
        {COPY_FOTO_DE_PERFIL.encuadre}
      </h3>
      <p className="nota">{COPY_FOTO_DE_PERFIL.ayudaDelEncuadre}</p>
      <div className="recorte-de-foto__cuerpo">
        <div className="recorte-de-foto__marco">
          <canvas
            ref={lienzo}
            className="recorte-de-foto__lienzo"
            style={{ width: LADO_DEL_LIENZO, height: LADO_DEL_LIENZO }}
            aria-hidden="true"
            onPointerDown={alApretar}
            onPointerMove={alMover}
            onPointerUp={alSoltar}
            onPointerCancel={alSoltar}
          />
          <span className="recorte-de-foto__circulo" aria-hidden="true" />
        </div>
        <div className="recorte-de-foto__controles">
          <label className="recorte-de-foto__control">
            <span>{COPY_FOTO_DE_PERFIL.zoom}</span>
            <input type="range" min={1} max={ZOOM_MAXIMO} step={0.01} value={encuadre.zoom} disabled={subiendo} onChange={(e) => alCambiar({ ...encuadre, zoom: Number(e.target.value) })} />
          </label>
          <label className="recorte-de-foto__control">
            <span>{COPY_FOTO_DE_PERFIL.horizontal}</span>
            <input type="range" min={-1} max={1} step={0.01} value={encuadre.x} disabled={subiendo} onChange={(e) => alCambiar({ ...encuadre, x: Number(e.target.value) })} />
          </label>
          <label className="recorte-de-foto__control">
            <span>{COPY_FOTO_DE_PERFIL.vertical}</span>
            <input type="range" min={-1} max={1} step={0.01} value={encuadre.y} disabled={subiendo} onChange={(e) => alCambiar({ ...encuadre, y: Number(e.target.value) })} />
          </label>
        </div>
      </div>
      <div className="recorte-de-foto__acciones">
        <button type="button" className="boton boton--primario boton--compacto" onClick={alUsar} disabled={subiendo} data-usar-foto>
          {subiendo ? COPY_FOTO_DE_PERFIL.subiendo : COPY_FOTO_DE_PERFIL.usar}
        </button>
        <button type="button" className="boton boton--quieto boton--compacto" onClick={alCancelar} disabled={subiendo}>
          {COPY_FOTO_DE_PERFIL.cancelar}
        </button>
      </div>
    </div>
  );
}
