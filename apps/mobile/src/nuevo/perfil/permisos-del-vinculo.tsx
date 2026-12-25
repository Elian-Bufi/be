/**
 * Los permisos de un vínculo, todos juntos: la pantalla que sigue a «Aceptar vínculo», y la de «Compartir lo que falta» y
 * «Compartir todo con tus profesionales».
 *
 * - **Una llave por cosa, a la vista desde el principio.** Antes había que tocar «Elegir qué compartir» para verlas. Lo que
 *   sirve para planificar viene marcado; las fotos nunca, y lo que la persona retiró antes, tampoco.
 * - **Un solo botón comparte lo marcado** (API-CMP-02, todo en una transacción), y al lado, con el mismo tamaño, «Ahora no»:
 *   decir que no está tan a mano como decir que sí (Ley 25.326, art. 5).
 * - **Lo que se acepta está entero acá mismo**, plegado, con su versión y su huella. Lo que hace falta para decidir nunca se
 *   pliega: qué es cada cosa, para qué, y qué pasa sin ella.
 * - **Si falta lo que hace falta para trabajar**, se dice antes de salir, con el camino para resolverlo.
 *
 * Las reglas son las del dominio, las mismas de la versión de siempre (`../../pantallas/consentimiento.tsx`, DL-176, DL-239 y
 * DL-243): cambia cómo se lee, no qué se registra. Aceptar el vínculo sigue siendo un acto aparte (10-B04).
 */
import { COPY, COPY_COMPARTIR as C, COPY_VINCULO as V, avisoDeAhoraNo, avisoSinTrabajar, enumerarNombres, type DetalleDeVinculoResponse, type Resultado } from '@be/domain';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { alternar, hayPropuestas, lineaDe, marcadasAlEntrar, partesDeLaPropuesta, pedidoDelToque, rechazoDelToque, textosParaLeer, type Propuesta, type RechazoDelToque } from '../../compartir-en-el-telefono';
import { useClaveDeIntento } from '../../intento';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { Boton } from '../boton';
import { Interruptor } from '../campo';
import { Icono } from '../icono';
import { NoSePudo, Verificando } from '../inicio/bloques';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { Avatar } from './avatar';
import { gruposDePermisos, loQueQuedo } from './permisos';
import { unSoloPunto } from './quien-ve';
import { TextosLegales } from './texto-legal';

type Vinculo = DetalleDeVinculoResponse['data'];
type Falla = Extract<Resultado<unknown>, { readonly ok: false }>;
type Falta = NonNullable<ReturnType<typeof avisoSinTrabajar>>;
type Carga =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'no-revelable' }
  | { readonly tipo: 'error'; readonly falla: Falla }
  | { readonly tipo: 'listo'; readonly propuesta: Propuesta; readonly vinculos: readonly Vinculo[] };
type Acto =
  | { readonly tipo: 'libre' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'fallo'; readonly rechazo: RechazoDelToque }
  | { readonly tipo: 'hecho'; readonly quedo: ReturnType<typeof loQueQuedo>; readonly falta: Falta | null }
  | { readonly tipo: 'ahora-no'; readonly falta: Falta };

const noRevelable = (r: Resultado<unknown>) => !r.ok && r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND';
const AYUDA = {
  titulo: 'Cómo decidir qué compartís',
  pasos: [
    { titulo: 'Una llave por cosa', texto: 'Prendida, se comparte. Abajo de cada una dice qué es y para qué, o qué pasa si no la compartís.' },
    { titulo: 'Nada cambia hasta el final', texto: 'Podés prender y apagar tranquilo: recién se registra al tocar «Aceptar y compartir».' },
    { titulo: 'Lo cambiás cuando quieras', texto: 'En «Quién ve qué», en tu Perfil. Al retirar algo, deja de verse en ese momento y no se borra nada.' },
  ],
} as const;

export function PantallaDePermisosDelVinculo({
  token,
  vinculoId,
  vinculoIds,
  recienAceptado = false,
  salir,
  ir,
  volver,
  subir,
}: {
  token: string;
  /** El vínculo; `null`, «Compartir todo con tus profesionales». */
  vinculoId: string | null;
  /** DL-243: los vínculos aceptados con una invitación de varias áreas, del mismo profesional. */
  vinculoIds?: readonly string[];
  recienAceptado?: boolean;
  salir: (motivo: Salida) => void;
  ir: Ir;
  volver: () => void;
  subir: () => void;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());
  const [acto, setActo] = useState<Acto>({ tipo: 'libre' });
  const intento = useClaveDeIntento();
  const enCurso = useRef(false);
  const generacion = useRef(0);
  useAyudaDeLaPantalla(acto.tipo === 'hecho' ? null : AYUDA);

  // Como texto, para que un arreglo nuevo en cada dibujo no vuelva a leer.
  const losVarios = vinculoIds && vinculoIds.length > 1 ? vinculoIds.join(',') : null;
  const cargar = useCallback(async () => {
    const esta = ++generacion.current;
    setCarga({ tipo: 'cargando' });
    const ids = losVarios ? losVarios.split(',') : vinculoId ? [vinculoId] : [];
    const [p, vs] = await Promise.all([api.loQueSePuedeCompartir(token, losVarios ? ids : vinculoId), Promise.all(ids.map((id) => api.consultarVinculo(token, id)))]);
    if (esta !== generacion.current || sesionPerdida(p) || vs.some((v) => sesionPerdida(v))) return;
    if (noRevelable(p) || vs.some(noRevelable)) return setCarga({ tipo: 'no-revelable' });
    if (!p.ok) return setCarga({ tipo: 'error', falla: p });
    const caido = vs.find((v): v is Falla => !v.ok);
    if (caido) return setCarga({ tipo: 'error', falla: caido });
    setCarga({ tipo: 'listo', propuesta: p.datos.data, vinculos: vs.flatMap((v) => (v.ok ? [v.datos.data] : [])) });
    setMarcadas(marcadasAlEntrar(p.datos.data.items));
  }, [token, vinculoId, losVarios, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const actualizar = () => {
    intento.descartar();
    setActo({ tipo: 'libre' });
    void cargar();
  };
  const vinculos = carga.tipo === 'listo' ? carga.vinculos : [];
  const profesional = vinculos[0]?.professional ?? null;
  const nombre = profesional?.displayName ?? null;
  const irAlProfesional = () => (vinculoId ? ir({ nombre: 'vinculo', id: vinculoId }, 'reemplazar') : volver());
  const irAQuienVeQue = () => ir({ nombre: 'quien-ve-que' }, 'reemplazar');
  const irAPrivacidad = () => ir({ nombre: 'privacidad' });
  /** Lo que falta: si es de otro vínculo (desde «Compartir todo»), se abre el suyo; si no, se vuelve a mostrar esta. */
  const compartirLoQueFalta = (falta: Falta) => {
    const otro = falta.vinculos.find((id) => id !== vinculoId);
    if (vinculoId === null && otro) return ir({ nombre: 'consentimiento', vinculoId: otro });
    subir();
    actualizar();
  };

  async function compartir(p: Propuesta) {
    if (enCurso.current || marcadas.size === 0) return;
    enCurso.current = true;
    setActo({ tipo: 'enviando' });
    const r = await api.compartirLoElegido(token, pedidoDelToque(p, marcadas), intento.actual());
    enCurso.current = false;
    intento.registrar(r);
    if (r.ok) {
      setActo({ tipo: 'hecho', quedo: loQueQuedo(p.items, marcadas), falta: avisoSinTrabajar(p.items, marcadas, nombre) });
      subir();
      return;
    }
    if (sesionPerdida(r)) return;
    setActo({ tipo: 'fallo', rechazo: rechazoDelToque(r) });
  }
  /** Primero se dice qué pasa si queda algo sin lo que no puede trabajar; si no falta nada, sale. */
  const ahoraNo = (p: Propuesta) => {
    const falta = avisoDeAhoraNo(p.items, nombre);
    if (!falta) return irAlProfesional();
    setActo({ tipo: 'ahora-no', falta });
    subir();
  };

  const cabeza = (
    <View style={estilos.cabeza}>
      {profesional ? <Avatar token={token} identidad={profesional.identityId} nombre={profesional.displayName} diametro={56} /> : null}
      <View style={estilos.textos}>
        <Texto clase="pantalla" accessibilityRole="header">
          {nombre ? C.titulo(nombre) : C.tarjeta.titulo}
        </Texto>
        {vinculos.length > 0 ? (
          <View style={estilos.listo} accessible accessibilityLiveRegion={recienAceptado ? 'polite' : 'none'}>
            {recienAceptado ? <Icono nombre="tilde" tamano={18} color="exito" /> : null}
            <Texto clase={recienAceptado ? 'notaFuerte' : 'nota'} color={recienAceptado ? 'tinta' : 'tenue'} style={estilos.enElRenglon}>
              {`${recienAceptado ? V.vinculoAceptado : 'Te acompaña'} en ${enumerarNombres(vinculos.map((v) => v.scope.label))}`}
            </Texto>
          </View>
        ) : null}
      </View>
    </View>
  );

  if (acto.tipo === 'hecho') {
    return (
      <View style={estilos.pantalla}>
        {cabeza}
        <Listo texto="Listo: quedó compartido" />
        <View style={estilos.quedo}>
          {acto.quedo.map((q) => (
            <Texto key={q.nombre} clase="lectura">
              {`${q.nombre}: ${q.que}.`}
            </Texto>
          ))}
          <Texto clase="nota" color="tenue">
            {C.listoDetalle}
          </Texto>
        </View>
        {acto.falta ? (
          <LoQueFalta falta={acto.falta}>
            <Boton texto={C.sinTrabajar.compartirLoQueFalta} tipo="principal" alTocar={() => acto.falta && compartirLoQueFalta(acto.falta)} />
          </LoQueFalta>
        ) : null}
        <View style={estilos.dos}>
          {vinculoId && nombre ? <Boton texto={`Ver a ${nombre}`} tipo={acto.falta ? 'secundario' : 'principal'} alTocar={irAlProfesional} style={estilos.segunElTexto} /> : null}
          <Boton texto="Quién ve qué" icono="ver" alTocar={irAQuienVeQue} style={estilos.segunElTexto} />
        </View>
      </View>
    );
  }
  if (acto.tipo === 'ahora-no') {
    return (
      <View style={estilos.pantalla}>
        {cabeza}
        <LoQueFalta falta={acto.falta}>
          {/* Vuelve a las llaves, como estaban. */}
          <Boton texto={C.sinTrabajar.compartirLoQueFalta} alTocar={() => setActo({ tipo: 'libre' })} />
          <Boton texto={C.ahoraNoAviso.seguir} alTocar={irAlProfesional} />
        </LoQueFalta>
      </View>
    );
  }
  if (carga.tipo !== 'listo') {
    return (
      <View style={estilos.pantalla}>
        {carga.tipo === 'cargando' ? <Verificando /> : null}
        {carga.tipo === 'error' ? <NoSePudo falla={carga.falla} reintentar={() => void cargar()} /> : null}
        {carga.tipo === 'no-revelable' ? (
          <Aviso titulo={V.noPudimosAbrir} icono="info">
            <Boton texto={V.volver} alTocar={volver} />
          </Aviso>
        ) : null}
      </View>
    );
  }

  const p = carga.propuesta;
  const { ofrecidas, dadas } = partesDeLaPropuesta(p);
  const grupos = gruposDePermisos(p.items, marcadas, profesional?.identityId ?? null);
  const noAceptado = vinculos.find((v) => v.relationshipState !== 'ACEPTADO') ?? null;
  const yaCompartis =
    dadas.length > 0 ? (
      <Seccion titulo={C.yaLoCompartis} style={estilos.grupo}>
        {dadas.map((c) => (
          <View key={c.key} style={estilos.dada} accessible>
            <Icono nombre="tilde" tamano={18} color="tenue" />
            <Texto clase="nota" color="tenue" style={estilos.textos}>
              {unSoloPunto(lineaDe(c))}
            </Texto>
          </View>
        ))}
      </Seccion>
    ) : null;
  if (ofrecidas.length === 0) {
    return (
      <View style={estilos.pantalla}>
        {cabeza}
        <Texto clase="lectura">{noAceptado ? `${C.vinculoNoAceptado} ${noAceptado.scope.label}: ${V.estadoDeVinculo[noAceptado.relationshipState].toLowerCase()}.` : C.nadaPendiente}</Texto>
        {yaCompartis}
        <View style={estilos.dos}>
          {vinculoId && nombre ? <Boton texto={`Ver a ${nombre}`} alTocar={irAlProfesional} style={estilos.segunElTexto} /> : null}
          <Boton texto="Quién ve qué" icono="ver" alTocar={irAQuienVeQue} style={estilos.segunElTexto} />
        </View>
      </View>
    );
  }

  const enviando = acto.tipo === 'enviando';
  const rechazo = acto.tipo === 'fallo' ? acto.rechazo : null;
  const falta = avisoSinTrabajar(p.items, marcadas, nombre);
  const textos = textosParaLeer(p, marcadas);
  /** 08 §12.3: el aviso del perfil de cada profesional cuya área se autoriza acá. */
  const avisoDelPerfil = (id: string): string | null => {
    const c = p.items.find((i) => i.kind === 'AREA_CONSENT' && i.offered && i.professional.identityId === id);
    return c?.kind === 'AREA_CONSENT' ? c.profileNotice : null;
  };
  /** El título de arriba ya nombra al profesional del vínculo: su grupo no lo repite. */
  const tituloDelGrupo = (g: { readonly id: string; readonly nombre: string | null }, i: number): string | undefined => {
    if (g.nombre === null) return 'Lo primero';
    if (g.id !== profesional?.identityId) return profesional ? `También para ${g.nombre}` : `Para ${g.nombre}`;
    return i === 0 ? undefined : 'Para acompañarte';
  };
  return (
    <View style={estilos.pantalla}>
      {cabeza}
      <Texto clase="lectura">Viene marcado lo que ayuda a planificar. Sacá lo que no quieras: nada cambia hasta que toques el botón del final.</Texto>
      {grupos.map((g, i) => {
        const aviso = g.nombre ? avisoDelPerfil(g.id) : null;
        return (
          <Seccion key={g.id} titulo={tituloDelGrupo(g, i)} style={estilos.grupo}>
            <View>
              {g.llaves.map((l, j) => (
                <View key={l.cosa.key} style={j > 0 || tituloDelGrupo(g, i) ? estilos.una : null}>
                  <Interruptor
                    texto={l.titulo}
                    etiqueta={l.paraLeer}
                    detalle={l.detalle}
                    prendido={l.marcada}
                    deshabilitado={enviando || !l.sePuede}
                    antes={<Icono nombre={l.icono} tamano={22} color={l.marcada ? 'tinta' : 'tenue'} />}
                    alCambiar={() => setMarcadas(alternar(p.items, marcadas, l.cosa.key))}
                  />
                </View>
              ))}
            </View>
            {aviso ? (
              <Texto clase="nota" color="tenue">
                {`${aviso} ${V.aclaracionDeConsentimiento}`}
              </Texto>
            ) : null}
          </Seccion>
        );
      })}
      {yaCompartis}
      {falta ? <LoQueFalta falta={falta} /> : null}
      <Seccion style={estilos.cierre}>
        <Texto clase="nota" color="tenue">
          {`${C.nuncaSeComparte} ${C.podesRetirar}`}
        </Texto>
        {textos.length > 0 ? (
          <>
            <Texto clase="nota">{C.alTocar}</Texto>
            <TextosLegales textos={textos} />
            {hayPropuestas(textos) ? (
              <Texto clase="nota" color="tenue">
                {C.propuestos}
              </Texto>
            ) : null}
          </>
        ) : null}
        {rechazo ? (
          <Texto clase="nota" color="error" accessibilityRole="alert">
            {rechazo.mensaje}
          </Texto>
        ) : null}
        <View style={estilos.dos}>
          <Boton texto={C.ahoraNo} alto="grande" alTocar={() => ahoraNo(p)} deshabilitado={enviando} style={estilos.segunElTexto} />
          {rechazo?.actualizar ? (
            <Boton texto={C.actualizar} tipo="principal" alto="grande" alTocar={actualizar} style={estilos.segunElTexto} />
          ) : rechazo?.privacidad ? (
            <Boton texto="Ir a Privacidad" tipo="principal" alto="grande" alTocar={irAPrivacidad} style={estilos.segunElTexto} />
          ) : (
            <Boton
              texto={enviando ? C.compartiendo : rechazo?.reintentar ? COPY.reintentar : C.aceptarYCompartir}
              tipo="principal"
              alto="grande"
              alTocar={() => void compartir(p)}
              ocupado={enviando}
              deshabilitado={marcadas.size === 0}
              style={estilos.segunElTexto}
            />
          )}
        </View>
      </Seccion>
    </View>
  );
}

/** Lo que recién se hizo, dicho una vez y sin festejo. */
export function Listo({ texto }: { readonly texto: string }) {
  return (
    <View style={estilos.listo} accessible accessibilityLiveRegion="polite">
      <Icono nombre="tilde" tamano={20} color="exito" />
      <Texto clase="nombre">{texto}</Texto>
    </View>
  );
}

function LoQueFalta({ falta, children }: { readonly falta: Falta; readonly children?: ReactNode }) {
  return (
    <Aviso senal icono="aviso" titulo={falta.titulo} texto={falta.lineas.map((l) => (l === C.sinTrabajar.faltaLaSalud ? 'Falta tu permiso de datos de salud.' : l)).join(' ')}>
      {children}
    </Aviso>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  textos: { flex: 1, gap: 2 },
  listo: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  enElRenglon: { flexShrink: 1 },
  quedo: { gap: ESPACIO.chico },
  grupo: { gap: ESPACIO.chico },
  una: { borderTopWidth: 1, borderTopColor: K.suave },
  dada: { flexDirection: 'row', gap: ESPACIO.chico },
  cierre: { gap: ESPACIO.medio },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  segunElTexto: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
}));
