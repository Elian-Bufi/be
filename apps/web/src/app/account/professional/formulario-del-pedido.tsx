'use client';

/**
 * DL-218 (Elián, 2026-12-03: «está hecho rápido y se descuadra») · el formulario del pedido para ser profesional, en su
 * propia página (`/account/professional`), rehecho con la guía de UX y los formularios de inicio como modelo:
 * - **En el orden en que se piensa:** cómo te van a ver, qué áreas, con qué te verificamos (matrícula o formación), el
 *   certificado (opcional) y algo más. Cada paso con su título; los botones, al pie.
 * - **Etiquetas arriba, ayudas debajo y el error en su campo** (y en el resumen, que recibe el foco al enviar).
 * - **Las áreas, casillas grandes con su ícono** y lo que abarca cada una. **Matrícula o formación:** la matrícula pide el
 *   número y la jurisdicción; la formación, que la cuente y, si puede, que suba el título. Con Nutrición, se sugiere la
 *   matrícula. Lo que se manda es lo mismo que pide «Incorporar un profesional» (`evaluarPedidoParaSerProfesional`).
 * - **El certificado** (opcional): un PDF o una foto de hasta 10 MB. Se sube al enviar (API-SPR-06 y API-MED-02) y viaja con
 *   el pedido; lo ve solo Administración. Al corregir, se puede ver, reemplazar o quitar.
 * - **Un intento, una clave de idempotencia:** el reintento de un resultado incierto la reusa; editar algo la renueva. El
 *   certificado ya subido no se sube dos veces.
 * - Ancho de lectura y sin desplazamiento horizontal a 1440, 1024 y 390, en los dos temas.
 */
import {
  ALCANCES,
  COPY,
  COPY_ADMINISTRACION,
  COPY_SER_PROFESIONAL as S,
  datosDelPedidoParaElFormulario,
  ETIQUETA_DE_ALCANCE,
  evaluarPedidoParaSerProfesional,
  LARGO_MAXIMO_DEL_COMENTARIO_DEL_PEDIDO,
  problemaDelCertificado,
  type Alcance,
  type NombreDeIcono,
  type PedidoParaSerProfesional,
  type PedirSerProfesionalRequest,
  type TipoDeCertificado,
  type ValidationIssue,
} from '@be/domain';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Aviso, ResumenDeErrores } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { abrirElCertificado } from './certificado';

const I = COPY_ADMINISTRACION.incorporacion;
const ICONO_DEL_AREA: Readonly<Record<Alcance, NombreDeIcono>> = { NUTRICION: 'nutricion', ENTRENAMIENTO: 'entrenamiento', ANTROPOMETRIA: 'antropometria' };

/** Cada issue de la regla o de la API, en su campo del formulario. */
export const CAMPO_DEL_PEDIDO = (i: ValidationIssue): string => {
  if (i.path.startsWith('license.number') || i.path === 'license') return 'spr-matricula-numero';
  if (i.path.startsWith('license.jurisdiction')) return 'spr-matricula-jurisdiccion';
  if (i.path === 'scopes' || i.path.startsWith('scopes')) return 'spr-areas';
  if (i.path === 'comment') return 'spr-comentario';
  if (i.path === 'certificateMediaId') return 'spr-certificado';
  return 'spr-nombre';
};

/** El certificado del formulario: el que ya tiene el pedido, uno nuevo elegido (todavía no subido) o ninguno. */
type Certificado =
  | { readonly tipo: 'ninguno' }
  | { readonly tipo: 'guardado'; readonly mediaId: string; readonly contentType: string | null; readonly byteSize: number | null }
  | { readonly tipo: 'elegido'; readonly archivo: File; readonly subido: string | null };

const kb = (bytes: number) => Math.max(1, Math.round(bytes / 1024));

/** Un campo de texto con la etiqueta arriba, el control, la ayuda debajo y el error al final. */
function CampoDelPedido({
  id,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: (descripcion: string | undefined) => ReactNode;
}) {
  const descripcion = [ayuda ? `${id}-ayuda` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`campo campo-del-pedido${error ? ' campo--error' : ''}`}>
      <label htmlFor={id}>{etiqueta}</label>
      {children(descripcion)}
      {ayuda ? (
        <p id={`${id}-ayuda`} className="campo__ayuda">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="campo__error">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormularioDelPedido({
  token,
  anterior,
  alPerderSesion,
  alCancelar,
  alEnviar,
  alCambiarMientrasTanto,
  alSerYaProfesional,
}: {
  token: string;
  /** El pedido que se ve: el pendiente que se corrige, o uno que no se habilitó (se vuelve a pedir con lo anterior). */
  anterior: PedidoParaSerProfesional | null;
  alPerderSesion: (r: Resultado<unknown>) => boolean;
  alCancelar: () => void;
  alEnviar: (texto: string, enviado: PedidoParaSerProfesional) => void;
  alCambiarMientrasTanto: () => void;
  alSerYaProfesional: () => void;
}) {
  const id = useId();
  const titulo = useRef<HTMLHeadingElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  // Al abrir, el foco va al título del formulario: el botón que lo abrió ya no está.
  useEffect(() => {
    titulo.current?.focus();
  }, []);
  const inicial = anterior ? datosDelPedidoParaElFormulario(anterior) : null;
  const corrige = anterior?.state === 'PENDING' ? anterior.requestId : null;
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [sanitario, setSanitario] = useState(inicial?.sanitario ?? true);
  const [numero, setNumero] = useState(inicial?.numero ?? '');
  const [jurisdiccion, setJurisdiccion] = useState(inicial?.jurisdiccion ?? '');
  const [areas, setAreas] = useState<readonly Alcance[]>(inicial?.areas ?? []);
  const [comentario, setComentario] = useState(anterior?.comment ?? '');
  // El certificado del pedido que se corrige, si sigue guardado; uno de un pedido que no se habilitó no se arrastra.
  const [certificado, setCertificado] = useState<Certificado>(() =>
    corrige && anterior?.certificate && !anterior.certificate.deleted
      ? { tipo: 'guardado', mediaId: anterior.certificate.mediaId, contentType: anterior.certificate.contentType, byteSize: anterior.certificate.byteSize }
      : { tipo: 'ninguno' },
  );
  const [quitado, setQuitado] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [falla, setFalla] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<'no' | 'certificado' | 'pedido'>('no');
  const [intento, setIntento] = useState(0);
  const [anuncio, setAnuncio] = useState('');
  const clave = useRef<string | null>(null);
  const claveDelCertificado = useRef<string | null>(null);

  /** Editar lo escrito es otro intento: la clave anterior se descarta. */
  const editar = <T,>(fijar: (v: T) => void) => (v: T) => {
    clave.current = null;
    fijar(v);
  };

  const cuerpo = (certificateMediaId: string | null): PedirSerProfesionalRequest => ({
    professionalName: nombre,
    profileType: sanitario ? 'HEALTH_PROFESSIONAL' : 'NON_HEALTH_PROFESSIONAL',
    license: sanitario ? { number: numero, jurisdiction: jurisdiccion } : null,
    scopes: [...areas],
    comment: comentario.trim() ? comentario : null,
    replacesRequestId: corrige,
    certificateMediaId,
  });

  function mostrar(issues: readonly ValidationIssue[]) {
    const porCampo: Record<string, string> = {};
    for (const i of issues) {
      const texto = S.problema[i.code] ?? I.problema[i.code] ?? S.problemaDelCertificado[i.code] ?? COPY.noDisponible;
      // Lo de la cuenta (administrativa, por ejemplo) no es de ningún campo: va al aviso del formulario.
      if (i.path === '(account)') setFalla(texto);
      else porCampo[CAMPO_DEL_PEDIDO(i)] ??= texto;
    }
    setErrores(porCampo);
    setIntento((n) => n + 1);
  }

  function elegirArchivo(elegido: File | undefined) {
    if (!elegido) return;
    clave.current = null;
    claveDelCertificado.current = null;
    const problema = problemaDelCertificado(elegido);
    if (problema) {
      setErrores((e) => ({ ...e, 'spr-certificado': S.problemaDelCertificado[problema] ?? COPY.noDisponible }));
      if (archivo.current) archivo.current.value = '';
      return;
    }
    setErrores(({ 'spr-certificado': _, ...resto }) => resto);
    setCertificado({ tipo: 'elegido', archivo: elegido, subido: null });
    setQuitado(false);
    setAnuncio(S.certificadoListo(elegido.name));
  }

  function quitarCertificado() {
    clave.current = null;
    if (certificado.tipo === 'guardado') setQuitado(true);
    setCertificado({ tipo: 'ninguno' });
    setErrores(({ 'spr-certificado': _, ...resto }) => resto);
    if (archivo.current) archivo.current.value = '';
    setAnuncio(certificado.tipo === 'guardado' ? S.certificadoQuitado : '');
  }

  /** Sube el certificado elegido, si hace falta. Devuelve el medio, `null` si no hay, o `false` si no se pudo. */
  async function certificadoParaEnviar(): Promise<string | null | false> {
    if (certificado.tipo === 'ninguno') return null;
    if (certificado.tipo === 'guardado') return certificado.mediaId;
    if (certificado.subido) return certificado.subido;
    setEnviando('certificado');
    claveDelCertificado.current ??= nuevaClaveDeIdempotencia();
    const tipo = certificado.archivo.type as TipoDeCertificado;
    const intencion = await api.intencionDeCertificado(token, { contentType: tipo, byteSize: certificado.archivo.size }, claveDelCertificado.current);
    if (alPerderSesion(intencion)) return false;
    if (!intencion.ok) {
      if (intencion.tipo === 'API' && intencion.codigo === 'INVALID_STATE_TRANSITION') {
        alSerYaProfesional();
        return false;
      }
      setErrores((e) => ({ ...e, 'spr-certificado': S.problemaDelCertificado.SUBIDA ?? COPY.noDisponible }));
      setIntento((n) => n + 1);
      return false;
    }
    const subida = await api.subirMedio(intencion.datos.data.uploadPath, certificado.archivo, tipo);
    if (!subida.ok) {
      const contenido = subida.tipo === 'API' && (subida.codigo === 'FILE_CONTENT_INVALID' || subida.codigo === 'FILE_TYPE_NOT_ALLOWED');
      setErrores((e) => ({ ...e, 'spr-certificado': (contenido ? S.problemaDelCertificado.CONTENIDO : S.problemaDelCertificado.SUBIDA) ?? COPY.noDisponible }));
      setIntento((n) => n + 1);
      // Otro archivo, u otro intento después de un rechazo, es otra intención.
      if (contenido) claveDelCertificado.current = null;
      return false;
    }
    const mediaId = subida.datos.data.mediaId;
    setCertificado({ tipo: 'elegido', archivo: certificado.archivo, subido: mediaId });
    return mediaId;
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando !== 'no') return;
    setFalla(null);
    const evaluado = evaluarPedidoParaSerProfesional(cuerpo(null));
    if (!evaluado.ok) return mostrar(evaluado.issues);
    setErrores({});
    setIntento((n) => n + 1);
    const mediaId = await certificadoParaEnviar();
    if (mediaId === false) return setEnviando('no');
    setEnviando('pedido');
    clave.current ??= nuevaClaveDeIdempotencia();
    const r = await api.pedirSerProfesional(token, cuerpo(mediaId), clave.current);
    setEnviando('no');
    if (r.ok) {
      clave.current = null;
      return alEnviar(corrige ? S.corregido : S.enviado, r.datos.data);
    }
    // Sin respuesta (o una que no se reconoce): no se sabe si llegó. El reintento usa la misma clave.
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setFalla(COPY.resultadoIncierto);
    clave.current = null;
    if (alPerderSesion(r)) return;
    if (r.codigo === 'VERSION_CONFLICT') return alCambiarMientrasTanto();
    if (r.codigo === 'INVALID_STATE_TRANSITION') return alSerYaProfesional();
    if (r.codigo === 'RATE_LIMITED') return setFalla(COPY.demasiadosIntentos);
    if (r.codigo === 'VALIDATION_FAILED' && r.issues.length > 0) {
      // DL-218: el archivo ya subido venció (24 horas sin pedido) o se suprimió. Si la persona lo eligió en esta pestaña, el
      // próximo envío lo sube de nuevo, sin que tenga que buscarlo otra vez.
      const vencido = r.issues.some((i) => i.code === 'CERTIFICATE_INVALID');
      if (vencido && certificado.tipo === 'elegido') {
        claveDelCertificado.current = null;
        setCertificado({ tipo: 'elegido', archivo: certificado.archivo, subido: null });
        return mostrar(r.issues.map((i) => (i.code === 'CERTIFICATE_INVALID' ? { ...i, code: 'CERTIFICADO_VENCIDO' } : i)));
      }
      return mostrar(r.issues);
    }
    setFalla(COPY.noDisponible);
  }

  const lista = Object.entries(errores).map(([campo, texto]) => ({ id: campo, texto }));
  const conNutricion = areas.includes('NUTRICION');
  const descripcionDelCertificado = `spr-certificado-ayuda${errores['spr-certificado'] ? ' spr-certificado-error' : ''}`;
  const ocupado = enviando !== 'no';
  return (
    <form className="formulario formulario-ser-profesional" onSubmit={enviar} noValidate aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} ref={titulo} tabIndex={-1} className="formulario-ser-profesional__titulo">
        {corrige ? S.corregir : anterior ? S.volverAPedir : S.abrir}
      </h2>
      <p className="bajada">{S.queEs}</p>
      <ResumenDeErrores titulo={COPY.resumenDeErrores(lista.length)} errores={lista} intento={intento} />
      {falla ? (
        <Aviso tipo="error" enfocar>
          <p>{falla}</p>
        </Aviso>
      ) : null}

      <section className="paso-del-pedido-profesional" aria-labelledby={`${id}-paso-nombre`}>
        <h3 id={`${id}-paso-nombre`}>{S.pasoNombre}</h3>
        <CampoDelPedido id="spr-nombre" etiqueta={I.nombre} ayuda={S.nombreAyuda} error={errores['spr-nombre']}>
          {(descripcion) => (
            <input
              id="spr-nombre"
              autoComplete="name"
              maxLength={80}
              required
              value={nombre}
              aria-invalid={errores['spr-nombre'] ? true : undefined}
              aria-describedby={descripcion}
              onChange={(ev) => editar(setNombre)(ev.target.value)}
            />
          )}
        </CampoDelPedido>
      </section>

      <section className="paso-del-pedido-profesional" aria-labelledby={`${id}-paso-areas`}>
        <fieldset id="spr-areas" className={`casillas-grandes${errores['spr-areas'] ? ' campo--error' : ''}`} aria-describedby={`spr-areas-ayuda${errores['spr-areas'] ? ' spr-areas-error' : ''}`} tabIndex={-1}>
          <legend>
            <h3 id={`${id}-paso-areas`}>{S.pasoAreas}</h3>
          </legend>
          <p id="spr-areas-ayuda" className="campo__ayuda">
            {S.areasAyuda}
          </p>
          <div className="casillas-grandes__lista">
            {ALCANCES.map((a) => {
              const marcada = areas.includes(a);
              return (
                <label key={a} className={`casilla-grande${marcada ? ' casilla-grande--marcada' : ''}`}>
                  <input type="checkbox" checked={marcada} onChange={(ev) => editar(setAreas)(ev.target.checked ? [...areas, a] : areas.filter((x) => x !== a))} />
                  <span className="casilla-grande__icono">
                    <Icono nombre={ICONO_DEL_AREA[a]} tamano={24} />
                  </span>
                  <span className="casilla-grande__texto">
                    <span className="casilla-grande__nombre">{ETIQUETA_DE_ALCANCE[a]}</span>
                    <span className="casilla-grande__ayuda">{S.queEsElArea[a]}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {errores['spr-areas'] ? (
            <p className="campo__error" id="spr-areas-error">
              <span aria-hidden="true">⚠ </span>
              {errores['spr-areas']}
            </p>
          ) : null}
        </fieldset>
      </section>

      <section className="paso-del-pedido-profesional" aria-labelledby={`${id}-paso-verificacion`}>
        <fieldset className="casillas-grandes casillas-grandes--dos">
          <legend>
            <h3 id={`${id}-paso-verificacion`}>{S.pasoVerificacion}</h3>
          </legend>
          <div className="casillas-grandes__lista">
            <label className={`casilla-grande casilla-grande--opcion${sanitario ? ' casilla-grande--marcada' : ''}`}>
              <input type="radio" name="spr-tipo" checked={sanitario} onChange={() => editar(setSanitario)(true)} />
              <span className="casilla-grande__texto">
                <span className="casilla-grande__nombre">{S.conMatricula}</span>
                <span className="casilla-grande__ayuda">{S.conMatriculaAyuda}</span>
              </span>
            </label>
            <label className={`casilla-grande casilla-grande--opcion${!sanitario ? ' casilla-grande--marcada' : ''}`}>
              <input type="radio" name="spr-tipo" checked={!sanitario} onChange={() => editar(setSanitario)(false)} />
              <span className="casilla-grande__texto">
                <span className="casilla-grande__nombre">{S.conFormacion}</span>
                <span className="casilla-grande__ayuda">{S.conFormacionAyuda}</span>
              </span>
            </label>
          </div>
        </fieldset>
        {sanitario ? (
          <div className="formulario-ser-profesional__matricula">
            <CampoDelPedido id="spr-matricula-numero" etiqueta={I.matriculaNumero} ayuda={I.matriculaNumeroAyuda} error={errores['spr-matricula-numero']}>
              {(descripcion) => (
                <input
                  id="spr-matricula-numero"
                  autoComplete="off"
                  maxLength={60}
                  required
                  value={numero}
                  aria-invalid={errores['spr-matricula-numero'] ? true : undefined}
                  aria-describedby={descripcion}
                  onChange={(ev) => editar(setNumero)(ev.target.value)}
                />
              )}
            </CampoDelPedido>
            <CampoDelPedido id="spr-matricula-jurisdiccion" etiqueta={I.matriculaJurisdiccion} error={errores['spr-matricula-jurisdiccion']}>
              {(descripcion) => (
                <input
                  id="spr-matricula-jurisdiccion"
                  autoComplete="off"
                  maxLength={100}
                  required
                  value={jurisdiccion}
                  aria-invalid={errores['spr-matricula-jurisdiccion'] ? true : undefined}
                  aria-describedby={descripcion}
                  onChange={(ev) => editar(setJurisdiccion)(ev.target.value)}
                />
              )}
            </CampoDelPedido>
          </div>
        ) : (
          <p className="nota nota--con-icono">
            <Icono nombre="info" tamano={18} />
            {conNutricion ? S.matriculaParaNutricion : S.formacionAyuda}
          </p>
        )}
      </section>

      <section className="paso-del-pedido-profesional" aria-labelledby={`${id}-paso-certificado`}>
        <h3 id={`${id}-paso-certificado`}>{S.pasoCertificado}</h3>
        <div className={`campo campo-del-pedido certificado-del-pedido${errores['spr-certificado'] ? ' campo--error' : ''}`}>
          {/* El selector del sistema, escondido: lo abren los botones «Elegir el archivo» y «Reemplazar». */}
          <input
            ref={archivo}
            id="spr-certificado-archivo"
            type="file"
            hidden
            accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
            onChange={(ev) => elegirArchivo(ev.target.files?.[0])}
          />
          {certificado.tipo === 'ninguno' ? (
            <button
              id="spr-certificado"
              type="button"
              className="boton boton--secundario certificado-del-pedido__elegir"
              aria-describedby={descripcionDelCertificado}
              onClick={() => archivo.current?.click()}
            >
              <Icono nombre="abrir" tamano={18} />
              {S.elegirCertificado}
            </button>
          ) : (
            <div className="certificado-del-pedido__elegido">
              <Icono nombre={certificado.tipo === 'guardado' ? (certificado.contentType === 'application/pdf' ? 'texto' : 'imagen') : certificado.archivo.type === 'application/pdf' ? 'texto' : 'imagen'} tamano={24} />
              <div className="certificado-del-pedido__datos">
                <p className="certificado-del-pedido__nombre">{certificado.tipo === 'guardado' ? S.certificadoGuardado : certificado.archivo.name}</p>
                <p className="nota">
                  {certificado.tipo === 'guardado'
                    ? `${certificado.contentType === 'application/pdf' ? 'PDF' : 'Imagen'}${certificado.byteSize ? ` · ${kb(certificado.byteSize).toLocaleString('es-AR')} kB` : ''}`
                    : `${certificado.archivo.type === 'application/pdf' ? 'PDF' : 'Imagen'} · ${kb(certificado.archivo.size).toLocaleString('es-AR')} kB`}
                </p>
              </div>
              <div className="certificado-del-pedido__acciones">
                {certificado.tipo === 'guardado' ? (
                  <button type="button" className="boton boton--enlace" onClick={() => void abrirElCertificado(token, certificado.mediaId).then((ok) => (ok ? null : setFalla(S.noSePudoAbrir)))}>
                    {S.verCertificado}
                  </button>
                ) : null}
                <button id="spr-certificado" type="button" className="boton boton--enlace" aria-describedby={descripcionDelCertificado} onClick={() => archivo.current?.click()}>
                  {S.reemplazarCertificado}
                </button>
                <button type="button" className="boton boton--enlace" onClick={quitarCertificado}>
                  {S.quitarCertificado}
                </button>
              </div>
            </div>
          )}
          <p id="spr-certificado-ayuda" className="campo__ayuda">
            {quitado && certificado.tipo === 'ninguno' ? `${S.certificadoQuitado} ` : ''}
            {S.certificadoAyuda}
          </p>
          {errores['spr-certificado'] ? (
            <p id="spr-certificado-error" className="campo__error">
              <span aria-hidden="true">⚠ </span>
              {errores['spr-certificado']}
            </p>
          ) : null}
        </div>
      </section>

      <section className="paso-del-pedido-profesional" aria-labelledby={`${id}-paso-comentario`}>
        <h3 id={`${id}-paso-comentario`}>{S.pasoComentario}</h3>
        <CampoDelPedido id="spr-comentario" etiqueta={S.comentario} ayuda={S.comentarioAyuda} error={errores['spr-comentario']}>
          {(descripcion) => (
            <textarea
              id="spr-comentario"
              rows={4}
              maxLength={LARGO_MAXIMO_DEL_COMENTARIO_DEL_PEDIDO}
              value={comentario}
              aria-invalid={errores['spr-comentario'] ? true : undefined}
              aria-describedby={descripcion}
              onChange={(ev) => editar(setComentario)(ev.target.value)}
            />
          )}
        </CampoDelPedido>
      </section>

      <p className="visualmente-oculto" aria-live="polite">
        {anuncio}
      </p>
      <div className="acciones formulario-ser-profesional__pie">
        <button type="submit" className="boton boton--primario" disabled={ocupado} aria-busy={ocupado}>
          {enviando === 'certificado' ? S.subiendoCertificado : enviando === 'pedido' ? S.enviando : corrige ? S.guardarCorreccion : S.enviar}
        </button>
        <button type="button" className="boton boton--secundario" onClick={alCancelar} disabled={ocupado}>
          {S.cancelar}
        </button>
      </div>
    </form>
  );
}
