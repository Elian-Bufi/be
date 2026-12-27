'use client';

/**
 * Tu foto: elegirla (o soltarla), encuadrarla y guardarla; o quitarla, y vuelven a verse tus iniciales.
 * - **El encuadre** se hace arrastrando la foto y con el acercamiento; lo mismo se puede hacer con el teclado, con los tres controles.
 *   Se ve redonda porque así se ve en todo BE.
 * - Se sube solo el cuadrado elegido (`recortar.ts`). Con un corte de red, reintentar no sube otra.
 */
import { TipoDeImagenSchema } from '@be/domain';
import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type PointerEvent as Puntero } from 'react';
import { COPY_FOTO_DE_PERFIL as COPY } from '../../../components/foto-de-perfil';
import { Icono } from '../../../components/icono';
import { nuevaClaveDeIdempotencia } from '../../../lib/api';
import { arrastrar, ENCUADRE_INICIAL, ZOOM_MAXIMO, type Encuadre } from '../../../lib/encuadre';
import { useFotoDePerfil } from '../../../lib/fotos-de-perfil';
import { revisarImagen, type ImagenElegida } from '../../../lib/medios';
import { inicialesDe } from '../../../lib/retrato';
import { ponerTuFoto, quitarTuFoto } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { dibujar, recortar } from './recortar';

const TIPOS = TipoDeImagenSchema.options.join(',');
/** El lado del recuadro en la pantalla, en puntos: la cuenta del arrastre es sobre esa medida. */
const LADO = 256;

export function TuFoto({ token, sesionPerdida, identidadId, nombre, alGuardar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; identidadId: string; nombre: string | null; alGuardar: (aviso: string) => void; alCerrar: () => void }) {
  const id = useId();
  const foto = useFotoDePerfil(identidadId, 'medium');
  const [elegida, setElegida] = useState<{ readonly imagen: ImagenElegida; readonly dibujo: HTMLImageElement; readonly clave: string } | null>(null);
  const [encuadre, setEncuadre] = useState<Encuadre>(ENCUADRE_INICIAL);
  const [quitando, setQuitando] = useState<string | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const [arriba, setArriba] = useState(false);
  const { guardando, guardar } = useGuardar();

  const elegir = async (archivo: File | undefined) => {
    if (!archivo || guardando) return;
    setFalla(null);
    const r = await revisarImagen(archivo);
    if (!r.ok) return setFalla({ texto: COPY.problema[r.problema], enDuda: false });
    const dibujo = new Image();
    dibujo.onload = () => {
      setEncuadre(ENCUADRE_INICIAL);
      setQuitando(null);
      setElegida({ imagen: r.imagen, dibujo, clave: nuevaClaveDeIdempotencia() });
    };
    dibujo.onerror = () => setFalla({ texto: COPY.problema.ILEGIBLE, enDuda: false });
    dibujo.src = r.imagen.vistaPrevia;
  };
  const encuadrar = (e: Encuadre) => {
    setEncuadre(e);
    // Otro encuadre es otra foto: con la misma clave, BE diría que ya se mandó otra cosa.
    setElegida((a) => a && { ...a, clave: nuevaClaveDeIdempotencia() });
  };
  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setFalla(null);
    const r = await guardar(async () => {
      if (quitando) return quitarTuFoto(token, sesionPerdida, identidadId, quitando);
      if (!elegida) return null;
      const cuadrado = await recortar(elegida.imagen, elegida.dibujo, encuadre);
      return cuadrado ? ponerTuFoto(token, sesionPerdida, identidadId, cuadrado, elegida.clave) : { noSePudo: COPY.problema.ILEGIBLE };
    });
    if (!r) return;
    if ('noSePudo' in r) return setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
    alGuardar(quitando ? 'Quitaste tu foto.' : 'Guardaste tu foto.');
  };
  const alSoltar = (e: DragEvent) => {
    e.preventDefault();
    setArriba(false);
    void elegir(e.dataTransfer.files[0]);
  };
  const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
    void elegir(e.target.files?.[0]);
    // Volver a elegir el mismo archivo también tiene que avisar.
    e.target.value = '';
  };

  const tiene = foto.tipo === 'lista';
  return (
    <Ventana
      titulo={quitando ? '¿Quitar tu foto?' : 'Tu foto'}
      bajada={quitando ? 'Vuelven a verse tus iniciales.' : null}
      ancho="chica"
      enviando={guardando}
      sinGuardar={elegida && !quitando ? 'tu foto' : null}
      enDuda={falla?.enDuda ?? false}
      queMuestra={elegida ? 'encuadre' : quitando ? 'quitar' : 'foto'}
      alCerrar={alCerrar}
      pie={
        elegida || quitando ? (
          <>
            <Cancelar />
            <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
              {guardando ? (quitando ? 'Quitando…' : 'Guardando…') : quitando ? 'Quitar la foto' : 'Guardar'}
            </button>
          </>
        ) : null
      }
    >
      <form
        id={id}
        className="be-cuenta2__foto"
        onSubmit={(e) => void mandar(e)}
        noValidate
        data-arriba={arriba ? '' : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setArriba(true);
        }}
        onDragLeave={() => setArriba(false)}
        onDrop={alSoltar}
      >
        {falla ? <Falla texto={falla.texto} alCerrar={() => setFalla(null)} /> : null}
        {elegida ? (
          <Encuadrar dibujo={elegida.dibujo} encuadre={encuadre} alCambiar={encuadrar} quieto={guardando} />
        ) : (
          <span className="be-cuenta2__redonda" data-quitando={quitando ? '' : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {tiene && !quitando ? <img src={foto.dataUrl} alt="Tu foto" width={640} height={640} decoding="async" /> : <span aria-hidden="true">{inicialesDe(nombre) ?? <Icono nombre="persona" tamano={24} />}</span>}
          </span>
        )}
        {quitando ? null : (
          <div className="be-cuenta2__al-lado">
            <label className="be-cuenta2__archivo">
              <input type="file" className="visualmente-oculto" accept={TIPOS} disabled={guardando} onChange={alElegir} />
              <span className={`be-boton ${elegida ? 'be-boton--secundario' : ''}`}>
                <Icono nombre="camara" tamano={18} />
                {elegida ? 'Elegir otra' : tiene ? 'Cambiar la foto' : 'Elegir una foto'}
              </span>
            </label>
            {tiene && !elegida ? (
              <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(guardando, () => setQuitando(nuevaClaveDeIdempotencia()))}>
                Quitar
              </button>
            ) : null}
            <p className="be-nota">{elegida ? 'Arrastrala para moverla.' : 'O soltala acá. JPG, PNG o WebP, de hasta 10 MB.'}</p>
            {elegida ? null : <p className="be-nota">La ven las personas que acompañás, quienes te acompañan a vos y Administración.</p>}
          </div>
        )}
      </form>
    </Ventana>
  );
}

function Encuadrar({ dibujo, encuadre, alCambiar, quieto }: { dibujo: HTMLImageElement; encuadre: Encuadre; alCambiar: (e: Encuadre) => void; quieto: boolean }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const desde = useRef<{ readonly x: number; readonly y: number; readonly encuadre: Encuadre } | null>(null);
  useEffect(() => {
    if (lienzo.current) dibujar(lienzo.current, dibujo, encuadre, Math.round(LADO * Math.min(window.devicePixelRatio || 1, 2)));
  }, [dibujo, encuadre]);

  const alApretar = (e: Puntero<HTMLCanvasElement>) => {
    if (quieto) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    desde.current = { x: e.clientX, y: e.clientY, encuadre };
  };
  const alMover = (e: Puntero<HTMLCanvasElement>) => {
    const d = desde.current;
    if (d) alCambiar(arrastrar(dibujo.naturalWidth, dibujo.naturalHeight, e.currentTarget.clientWidth, d.encuadre, e.clientX - d.x, e.clientY - d.y));
  };
  const alSoltar = () => {
    desde.current = null;
  };
  // Justa en un eje, moverla en ese eje no hace nada: su control se apaga.
  const [ancho, alto] = [dibujo.naturalWidth, dibujo.naturalHeight];
  const sobra = { x: ancho * encuadre.zoom > Math.min(ancho, alto), y: alto * encuadre.zoom > Math.min(ancho, alto) };
  return (
    <>
      <span className="be-cuenta2__recuadro">
        <canvas ref={lienzo} aria-hidden="true" onPointerDown={alApretar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} />
        <span aria-hidden="true" />
      </span>
      <div className="be-cuenta2__controles">
        <Deslizar etiqueta="Acercar" valor={encuadre.zoom} desde={1} hasta={ZOOM_MAXIMO} quieto={quieto} alCambiar={(zoom) => alCambiar({ ...encuadre, zoom })} />
        <Deslizar etiqueta="De costado" valor={encuadre.x} desde={-1} hasta={1} quieto={quieto || !sobra.x} alCambiar={(x) => alCambiar({ ...encuadre, x })} />
        <Deslizar etiqueta="De arriba abajo" valor={encuadre.y} desde={-1} hasta={1} quieto={quieto || !sobra.y} alCambiar={(y) => alCambiar({ ...encuadre, y })} />
      </div>
    </>
  );
}

/** Un deslizador de verdad, dibujado con los colores de BE. */
function Deslizar({ etiqueta, valor, desde, hasta, quieto, alCambiar }: { etiqueta: string; valor: number; desde: number; hasta: number; quieto: boolean; alCambiar: (v: number) => void }) {
  return (
    <label className="be-cuenta2__deslizar">
      <span>{etiqueta}</span>
      <input
        type="range"
        min={desde}
        max={hasta}
        step={(hasta - desde) / 100}
        value={valor}
        disabled={quieto}
        aria-valuetext={`${Math.round(((valor - desde) / (hasta - desde)) * 100)} de 100`}
        style={{ '--va': `${((valor - desde) / (hasta - desde)) * 100}%` } as Record<string, string>}
        onChange={(e) => alCambiar(Number(e.target.value))}
      />
    </label>
  );
}
