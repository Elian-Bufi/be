'use client';

/**
 * DL-207 · la imagen de un ejercicio del catálogo de todos desde Administración (API-CEJ-06 y 07), con lo mismo que pide la
 * imagen de un ejercicio propio (`pro/exercises/imagen-de-ejercicio.tsx`) y la curaduría del operador (DL-162):
 * - Se declara todo lo que la imagen necesita para ser honesta: procedencia, autoría, texto alternativo, licencia y
 *   revisión técnica. Nada se completa solo: no hay licencia por defecto y la revisión empieza sin marcar.
 * - Se sube con la cuenta administradora (API-CEJ-06 y API-MED-02, que la recodifica sin metadatos) y se asocia contra la
 *   versión que se vio (API-CEJ-07). Lo que se ve después es lo que guardó BE, por su ruta firmada.
 * - Quitarla pregunta en un diálogo de la página y no borra el medio: lo ya registrado conserva la imagen que tenía.
 */
import {
  COPY,
  COPY_EJERCICIOS_PROPIOS,
  ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN,
  ETIQUETA_DE_REVISION_TECNICA,
  ProcedenciaDeMedioSchema,
  ROL_DE_LA_IMAGEN,
  textoDeLicencia,
  type EjercicioDeAdministracion,
  type LicenciaDeImagen,
  type ProcedenciaDeMedio,
} from '@be/domain';
import { useId, useRef, useState } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { Aviso, Campo } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { api } from '../../../lib/api';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { fecha } from '../../../lib/formato';
import { revisarImagen, useALaVista, useImagenDeRutaFirmada, type ImagenElegida } from '../../../lib/medios';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import { claveDelEnvio } from './formulario';

type TipoDeLicencia = '' | 'NO_EXTERNAL_LICENSE' | 'EXTERNAL';
const P = COPY_EJERCICIOS_PROPIOS;

/**
 * La imagen guardada de un ejercicio del catálogo de todos, por la ruta firmada que trajo la API (corrección del 2/12): se
 * descarga y se muestra como data URL, porque la CSP del website no deja poner la URL de la API en un `<img>` (así quedaba el
 * recuadro vacío con el texto alternativo). Si no se puede leer, el ícono de entrenamiento y lo que pasó, en palabras.
 */
export function ImagenFirmadaDelEjercicio({ medioId, ruta, textoAlternativo }: { medioId: string; ruta: string | null | undefined; textoAlternativo: string }) {
  const estado = useImagenDeRutaFirmada(medioId, ruta);
  if (estado.tipo === 'lista') return <img className="imagen-de-receta imagen-de-ejercicio" src={estado.dataUrl} alt={textoAlternativo} decoding="async" data-imagen-guardada />;
  const texto = estado.tipo === 'cargando' ? 'Cargando la imagen…' : `${P.imagen}: ${COPY.noDisponible}`;
  return (
    <span className={`imagen-de-receta imagen-de-ejercicio imagen-de-receta--respaldo${estado.tipo === 'cargando' ? ' imagen-de-receta--cargando' : ''}`} role="img" aria-label={texto}>
      {estado.tipo === 'cargando' ? null : <Icono nombre="entrenamiento" tamano={24} />}
    </span>
  );
}

/**
 * La miniatura de una fila de la lista, como en el catálogo del profesional: la imagen chica, entera («contain») sobre blanco,
 * pedida recién cuando la fila aparece en pantalla (la lista trae de a 25 y «Ver más» suma). Sin imagen, o si no se puede
 * leer, el ícono de entrenamiento atenuado, del mismo tamaño: los nombres quedan alineados. Es decorativa: el nombre está al
 * lado y la fila dice «Con imagen».
 */
export function MiniaturaDelEjercicio({ ejercicio }: { ejercicio: EjercicioDeAdministracion }) {
  const imagen = ejercicio.image;
  const { ref: caja, aLaVista } = useALaVista<HTMLSpanElement>(imagen !== null);
  const estado = useImagenDeRutaFirmada(imagen?.mediaId ?? null, ejercicio.imagePath, aLaVista);
  return (
    <span ref={caja} className="miniatura-administrativa" aria-hidden="true" data-miniatura-del-ejercicio={estado.tipo}>
      {estado.tipo === 'lista' ? <img src={estado.dataUrl} alt="" loading="lazy" decoding="async" /> : estado.tipo === 'cargando' ? null : <Icono nombre="entrenamiento" tamano={20} />}
    </span>
  );
}

export function ImagenDelEjercicioDeTodos({ token, ejercicio, alCambiar }: { token: string; ejercicio: EjercicioDeAdministracion; alCambiar: (e: EjercicioDeAdministracion, aviso: string) => void }) {
  const id = useId();
  const { revisar } = useAdministracion();
  const [clave] = useState(nuevaClaveAdministrativa);
  const entrada = useRef<HTMLInputElement>(null);
  const [elegida, setElegida] = useState<ImagenElegida | null>(null);
  // El medio ya subido de la imagen elegida: si la asociación falla, el reintento no la vuelve a subir.
  const [subido, setSubido] = useState<string | null>(null);
  const [procedencia, setProcedencia] = useState<ProcedenciaDeMedio | ''>('');
  const [autoria, setAutoria] = useState('');
  const [alternativo, setAlternativo] = useState('');
  const [tipoDeLicencia, setTipoDeLicencia] = useState<TipoDeLicencia>('');
  const [terminos, setTerminos] = useState('');
  const [licencia, setLicencia] = useState({ id: '', label: '', url: '' });
  const [revisada, setRevisada] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<'guardando' | 'quitando' | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [falloAlQuitar, setFalloAlQuitar] = useState<string | null>(null);

  async function elegir(archivo: File | undefined) {
    setProblema(null);
    setElegida(null);
    setSubido(null);
    if (!archivo) return;
    const revision = await revisarImagen(archivo);
    if (!revision.ok) return setProblema(P.imagenInvalida);
    setElegida(revision.imagen);
  }

  /** La licencia declarada, o `null` si falta algo: nunca se completa sola. */
  function licenciaDeclarada(): LicenciaDeImagen | null {
    if (tipoDeLicencia === 'NO_EXTERNAL_LICENSE') return terminos.trim() ? { kind: 'NO_EXTERNAL_LICENSE', usage: terminos.trim() } : null;
    if (tipoDeLicencia === 'EXTERNAL') return licencia.id.trim() && licencia.label.trim() ? { kind: 'EXTERNAL', id: licencia.id.trim(), label: licencia.label.trim(), url: licencia.url.trim() || null } : null;
    return null;
  }

  async function guardar() {
    if (!elegida || enviando) return;
    const declarada = licenciaDeclarada();
    if (!procedencia || !autoria.trim() || !alternativo.trim() || !declarada) return setProblema(P.faltaUnDato);
    setEnviando('guardando');
    setProblema(null);
    let medioId = subido;
    if (!medioId) {
      const contenido = elegida.paraSubir?.contenido ?? elegida.archivo;
      const tipo = elegida.paraSubir?.tipo ?? elegida.tipo;
      const pedido = { contentType: tipo, byteSize: contenido.size, provenance: procedencia, authorship: autoria.trim() };
      const intencion = await apiAdministrativa.intencionDeImagenDeEjercicioDeTodos(token, ejercicio.exerciseId, pedido, claveDelEnvio(`${clave}-subida`, { ...pedido, archivo: elegida.archivo.name }));
      if (!intencion.ok) {
        setEnviando(null);
        if (revisar(intencion)) return;
        return setProblema(P.imagenNoGuardada);
      }
      const subida = await api.subirMedio(intencion.datos.data.uploadPath, contenido, tipo);
      if (!subida.ok) {
        setEnviando(null);
        const invalida = subida.tipo === 'API' && ['FILE_TYPE_NOT_ALLOWED', 'FILE_SIZE_NOT_ALLOWED', 'FILE_CONTENT_INVALID'].includes(subida.codigo);
        return setProblema(invalida ? P.imagenInvalida : P.imagenNoGuardada);
      }
      medioId = subida.datos.data.mediaId;
      setSubido(medioId);
    }
    const pedido = { expectedVersion: ejercicio.version, mediaId: medioId, altText: alternativo.trim(), license: declarada, technicalReview: revisada ? ('REVIEWED_BY_PROFESSIONAL' as const) : ('PENDING_PROFESSIONAL_REVIEW' as const) };
    const r = await apiAdministrativa.imagenDeEjercicioDeTodos(token, ejercicio.exerciseId, pedido, claveDelEnvio(clave, pedido));
    setEnviando(null);
    if (!r.ok) {
      if (revisar(r)) return;
      return setProblema(r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT' ? P.cambioEnOtraPestana : P.imagenNoGuardada);
    }
    setElegida(null);
    setSubido(null);
    setProcedencia('');
    setAutoria('');
    setAlternativo('');
    setTipoDeLicencia('');
    setTerminos('');
    setLicencia({ id: '', label: '', url: '' });
    setRevisada(false);
    if (entrada.current) entrada.current.value = '';
    alCambiar(r.datos.data, P.imagenGuardada);
  }

  async function quitar() {
    setEnviando('quitando');
    setFalloAlQuitar(null);
    const pedido = { expectedVersion: ejercicio.version, mediaId: null };
    const r = await apiAdministrativa.imagenDeEjercicioDeTodos(token, ejercicio.exerciseId, pedido, claveDelEnvio(clave, pedido));
    setEnviando(null);
    if (!r.ok) {
      if (revisar(r)) return;
      return setFalloAlQuitar(r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT' ? P.cambioEnOtraPestana : COPY.noDisponible);
    }
    setConfirmarQuitar(false);
    alCambiar(r.datos.data, P.imagenRetirada);
  }

  const imagen = ejercicio.image;
  return (
    <fieldset className="grupo imagen-del-ejercicio-de-todos" aria-describedby={`${id}-rol`} data-imagen-del-ejercicio>
      <legend>{P.imagen}</legend>
      <p id={`${id}-rol`} className="nota">
        {ROL_DE_LA_IMAGEN}
      </p>
      {imagen ? (
        <figure className="figura-de-receta">
          <ImagenFirmadaDelEjercicio medioId={imagen.mediaId} ruta={ejercicio.imagePath} textoAlternativo={imagen.altText} />
          <figcaption className="nota">
            {ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[imagen.provenance]} · {imagen.authorship} · {textoDeLicencia(imagen.license)} · {ETIQUETA_DE_REVISION_TECNICA[imagen.technicalReview]} · {fecha(imagen.associatedAt)}
          </figcaption>
        </figure>
      ) : (
        <p className="nota">{P.sinImagen}.</p>
      )}

      <div className="campo">
        <label htmlFor={`${id}-archivo`}>{imagen ? P.reemplazarImagen : P.elegirImagen}</label>
        <p id={`${id}-archivo-ayuda`} className="campo__ayuda">
          JPG, PNG o WebP, de hasta 10 MB.
        </p>
        <input
          ref={entrada}
          id={`${id}-archivo`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-describedby={`${id}-archivo-ayuda`}
          disabled={enviando !== null}
          onChange={(e) => void elegir(e.target.files?.[0])}
          data-archivo-de-la-imagen
        />
      </div>
      {elegida ? (
        <div className="vista-previa">
          <p className="lista__titulo">{P.vistaPrevia}</p>
          <img className="imagen-de-receta imagen-de-ejercicio" src={elegida.vistaPrevia} alt={`${P.vistaPrevia}: ${elegida.archivo.name}`} />
          <p className="nota">
            {elegida.archivo.name} · {elegida.ancho} × {elegida.alto} px
          </p>
          <div className="campo">
            <label htmlFor={`${id}-procedencia`}>{P.procedencia}</label>
            <select
              id={`${id}-procedencia`}
              value={procedencia}
              onChange={(e) => {
                const p = ProcedenciaDeMedioSchema.safeParse(e.target.value);
                setProcedencia(p.success ? p.data : '');
              }}
            >
              <option value="">{P.elegirProcedencia}</option>
              {ProcedenciaDeMedioSchema.options.map((p) => (
                <option key={p} value={p}>
                  {ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[p]}
                </option>
              ))}
            </select>
          </div>
          <Campo id={`${id}-autoria`} etiqueta={P.autoria} ayuda={P.ayudaDeAutoria} value={autoria} onChange={(e) => setAutoria(e.target.value)} maxLength={300} />
          <Campo id={`${id}-alternativo`} etiqueta={P.textoAlternativo} ayuda={P.ayudaDeTextoAlternativo} value={alternativo} onChange={(e) => setAlternativo(e.target.value)} maxLength={300} />
          <fieldset className="grupo">
            <legend>{P.licencia}</legend>
            {(
              [
                ['NO_EXTERNAL_LICENSE', P.sinLicenciaExterna],
                ['EXTERNAL', P.licenciaExterna],
              ] as const
            ).map(([valor, texto]) => (
              <label key={valor} className="acto">
                <input type="radio" name={`${id}-licencia`} value={valor} checked={tipoDeLicencia === valor} onChange={() => setTipoDeLicencia(valor)} /> {texto}
              </label>
            ))}
            {tipoDeLicencia === 'NO_EXTERNAL_LICENSE' ? (
              <div className="campo">
                <label htmlFor={`${id}-terminos`}>{P.terminosDeUso}</label>
                <p id={`${id}-terminos-ayuda`} className="campo__ayuda">
                  {P.ayudaDeTerminos}
                </p>
                <textarea id={`${id}-terminos`} rows={2} value={terminos} aria-describedby={`${id}-terminos-ayuda`} onChange={(e) => setTerminos(e.target.value)} maxLength={300} />
              </div>
            ) : null}
            {tipoDeLicencia === 'EXTERNAL' ? (
              <div className="campos-del-ingrediente">
                <Campo id={`${id}-licencia-id`} etiqueta={P.identificadorDeLicencia} value={licencia.id} onChange={(e) => setLicencia((l) => ({ ...l, id: e.target.value }))} maxLength={80} />
                <Campo id={`${id}-licencia-nombre`} etiqueta={P.nombreDeLicencia} value={licencia.label} onChange={(e) => setLicencia((l) => ({ ...l, label: e.target.value }))} maxLength={200} />
                <Campo id={`${id}-licencia-url`} etiqueta={P.urlDeLicencia} type="url" value={licencia.url} onChange={(e) => setLicencia((l) => ({ ...l, url: e.target.value }))} maxLength={500} />
              </div>
            ) : null}
          </fieldset>
          <div className="campo">
            <label>
              <input type="checkbox" checked={revisada} onChange={(e) => setRevisada(e.target.checked)} /> {P.revisada}
            </label>
          </div>
          <div className="acciones">
            <button type="button" className="boton boton--primario" onClick={() => void guardar()} aria-disabled={enviando !== null || undefined} data-guardar-imagen>
              {enviando === 'guardando' ? P.guardandoImagen : P.guardarImagen}
            </button>
          </div>
        </div>
      ) : null}
      {problema ? (
        <Aviso tipo="error" enfocar>
          <p>{problema}</p>
        </Aviso>
      ) : null}
      {imagen ? (
        <div className="acciones">
          <button type="button" className="boton boton--enlace" onClick={() => setConfirmarQuitar(true)} disabled={enviando !== null} data-quitar-imagen>
            {P.retirarImagen}
          </button>
        </div>
      ) : null}
      <DialogoDeConfirmacion
        abierto={confirmarQuitar}
        titulo={P.retirarImagen}
        textoVolver="Volver"
        textoConfirmar={P.retirarImagen}
        textoEnviando="Quitando…"
        enviando={enviando === 'quitando'}
        error={falloAlQuitar}
        onVolver={() => (setConfirmarQuitar(false), setFalloAlQuitar(null))}
        onConfirmar={() => void quitar()}
      >
        <p>{P.confirmarRetiro}</p>
      </DialogoDeConfirmacion>
    </fieldset>
  );
}
