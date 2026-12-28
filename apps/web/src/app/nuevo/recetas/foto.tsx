'use client';

/**
 * La foto de una receta tuya: elegirla, ponerla, cambiarla o retirarla. Es de la receta y no de una versión: cambiarla no hace una
 * nueva. De dónde sale lo dice quien la sube, siempre.
 */
import { COPY_RECETARIO, COPY_RECETAS, ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN, ProcedenciaDeMedioSchema, type ProcedenciaDeMedio, type RecetaDeLaLista } from '@be/domain';
import { useId, useState, type DragEvent, type FormEvent } from 'react';
import { revisarImagen, type ImagenElegida } from '../../../lib/medios';
import { textoDeLaFalla, type ImagenPendiente } from '../../pro/recipes/cargar-la-imagen';
import { useSuFoto } from '../datos/recetas';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { TOPES_DE_LA_RECETA } from './borrador';

const TIPOS = 'image/jpeg,image/png,image/webp';

/** Mientras se completa: puede faltar el archivo o de dónde sale. */
export interface FotoEnCurso {
  readonly elegida: ImagenElegida | null;
  readonly procedencia: ProcedenciaDeMedio | null;
  readonly autoria: string;
}
export const SIN_FOTO: FotoEnCurso = { elegida: null, procedencia: null, autoria: '' };

export function ElegirFoto({ foto, alCambiar, faltaDeDonde, guardando, id }: { foto: FotoEnCurso; alCambiar: (f: FotoEnCurso) => void; /** Se quiso guardar sin decir de dónde sale. */ faltaDeDonde: boolean; guardando: boolean; id: string }) {
  const [error, setError] = useState<string | null>(null);
  const [arriba, setArriba] = useState(false);
  const elegir = async (archivo: File | undefined) => {
    if (!archivo || guardando) return;
    setError(null);
    const r = await revisarImagen(archivo);
    if (r.ok) alCambiar({ ...foto, elegida: r.imagen });
    else setError(COPY_RECETAS.imagenInvalida);
  };
  const alSoltar = (e: DragEvent) => {
    e.preventDefault();
    setArriba(false);
    void elegir(e.dataTransfer.files[0]);
  };
  return (
    <div className="be-armar-foto">
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <label
        className="be-soltar"
        data-arriba={arriba ? '' : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setArriba(true);
        }}
        onDragLeave={() => setArriba(false)}
        onDrop={alSoltar}
      >
        <input id={`${id}-archivo`} type="file" className="visualmente-oculto" accept={TIPOS} disabled={guardando}
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            // Vacío: si se saca la foto y se elige la misma, el navegador avisa igual.
            e.target.value = '';
            void elegir(archivo);
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {foto.elegida ? <img src={foto.elegida.vistaPrevia} alt="La foto que elegiste, todavía sin guardar" /> : null}
        <span className="be-boton be-boton--secundario be-boton--compacto">{foto.elegida ? 'Elegir otra' : 'Elegir una foto'}</span>
        <small>{foto.elegida ? 'Todavía no se guardó.' : 'O soltala acá. JPG, PNG o WebP, de hasta 10 MB.'}</small>
      </label>
      {foto.elegida ? (
        <>
          <div id={`${id}-de-donde`}>
            <Pastillas
              etiqueta="¿De dónde sale?"
              aLaVista
              opciones={ProcedenciaDeMedioSchema.options.map((v) => ({ valor: v, texto: ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[v], apagada: guardando }))}
              elegidas={foto.procedencia ? [foto.procedencia] : []}
              alTocar={(v) => alCambiar({ ...foto, procedencia: foto.procedencia === v ? null : v })}
            />
            {faltaDeDonde && !foto.procedencia ? (
              <p className="be-campo__error" role="alert">
                {COPY_RECETAS.faltaLaProcedencia}
              </p>
            ) : null}
          </div>
          <Campo etiqueta="De quién es" opcional valor={foto.autoria} alCambiar={(autoria) => alCambiar({ ...foto, autoria })} maximo={TOPES_DE_LA_RECETA.autoria} deshabilitado={guardando} />
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" {...siNoEspera(guardando, () => {
              alCambiar(SIN_FOTO);
              document.getElementById(`${id}-archivo`)?.focus();
            })}>
            Sacar esta foto
          </button>
        </>
      ) : null}
    </div>
  );
}

interface PonerUna {
  readonly receta: RecetaDeLaLista;
  /** La que se eligió al crear la receta y no se pudo cargar: la receta ya está guardada. */
  readonly pendiente: ImagenPendiente | null;
  readonly alGuardar: (receta: RecetaDeLaLista) => void;
  readonly alCerrar: () => void;
}
type ConLaFoto = ReturnType<typeof useSuFoto>;

export function PonerFoto({ token, sesionPerdida, ...lo }: PonerUna & { token: string; sesionPerdida: SesionPerdida }) {
  return <VentanaDeLaFoto {...lo} {...useSuFoto(token, sesionPerdida, lo.pendiente)} />;
}

export function VentanaDeLaFoto({ receta, pendiente, alGuardar, alCerrar, guardando, poner }: PonerUna & Pick<ConLaFoto, 'guardando' | 'poner'>) {
  const id = useId();
  const [foto, setFoto] = useState<FotoEnCurso>(pendiente ?? SIN_FOTO);
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<string | null>(pendiente ? textoDeLaFalla(pendiente.motivo, true) : null);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    const { elegida, procedencia, autoria } = foto;
    if (!elegida) {
      setError('Elegí la foto.');
      return document.getElementById(`${id}-archivo`)?.focus();
    }
    if (!procedencia) {
      setFalta(true);
      return document.querySelector<HTMLElement>(`[id='${id}-de-donde'] button`)?.focus();
    }
    setError(null);
    const r = await poner(receta, { elegida, procedencia, autoria }, pendiente !== null);
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    alGuardar(r.receta);
  };
  return (
    <Ventana
      titulo={receta.image ? COPY_RECETARIO.cambiarImagenDeLaReceta.replace('imagen', 'foto') : 'Poner una foto'}
      bajada={`«${receta.name}». La foto es de la receta: se ve también en los planes que la ofrecen.`}
      enviando={guardando}
      sinGuardar={foto.elegida ? 'la foto' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar la foto'}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <form id={id} noValidate onSubmit={(e) => void guardar(e)}>
        <ElegirFoto id={id} foto={foto} alCambiar={setFoto} faltaDeDonde={falta} guardando={guardando} />
      </form>
      <p className="be-nota">{COPY_RECETAS.avisoDeImagen}</p>
    </Ventana>
  );
}

type RetirarUna = Omit<PonerUna, 'pendiente'>;

export function RetirarFoto({ token, sesionPerdida, ...lo }: RetirarUna & { token: string; sesionPerdida: SesionPerdida }) {
  return <VentanaSinLaFoto {...lo} {...useSuFoto(token, sesionPerdida)} />;
}

export function VentanaSinLaFoto({ receta, alGuardar, alCerrar, guardando, retirar }: RetirarUna & Pick<ConLaFoto, 'guardando' | 'retirar'>) {
  const [error, setError] = useState<string | null>(null);
  const confirmar = async () => {
    setError(null);
    const r = await retirar(receta);
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    alGuardar(r.receta);
  };
  return (
    <Ventana
      titulo="Retirar la foto"
      ancho="chica"
      enviando={guardando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(guardando, () => void confirmar())}>
            {guardando ? 'Retirando…' : 'Retirar la foto'}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <p>«{receta.name}» queda con su plato dibujado. Los ingredientes, las versiones y los registros no cambian.</p>
    </Ventana>
  );
}
