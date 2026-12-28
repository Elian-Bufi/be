'use client';

/**
 * Revisar y guardar la plantilla: su nombre, lo que lo impide (cada cosa lleva a su lugar), lo que va a quedar para completar con cada
 * persona y qué cambia frente a la versión de la que partió. Primero se guarda lo último, después BE revisa lo guardado.
 *
 * Guardar crea la plantilla la primera vez y una versión nueva las siguientes. Los planes que ya salieron de ella no cambian.
 */
import { COPY_GUARDADO, COPY_PLANTILLAS, COPY_PREPARACION_DE_PLANTILLA as P, sinCargasSugeridas, type PreparacionDePlantilla, type RevisionDePreparacion } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAntesDeSalir } from '../../../../../components/salida-segura';
import { api } from '../../../../../lib/api';
import { dejarAvisoPara } from '../../../../../lib/aviso-al-llegar';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../../lib/intento';
import { CAMBIOS_A_LA_VISTA, COPY_ANTES_DE_ACTIVAR as A } from '../../../../pro/advisees/antes-de-activar';
import { compararEntrenamiento, textoDeLosContadores } from '../../../../pro/advisees/comparar-versiones';
import { cargaDeTrabajo } from '../../../../pro/advisees/training/progresion-del-editor';
import { paraDejarElDetalle } from '../../../datos/plantillas';
import { useSigueAca } from '../../../datos/usar-estante';
import { Campo, Casilla } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { hrefDeUnaPropia, RUTA_DE_PLANTILLAS } from '../../../plantillas/rutas';
import { prescripcionesDe, type Bloques, type DatosDeLaPlantilla } from '../borrador';
import { useMesa } from '../contexto';
import { queDicen, queQueda, type ProblemaDicho } from '../problemas';
import { renglonDe } from '../series';
import { Cosas } from './activar';
import type { PropsDeUnaVentana } from './index';

const DEL_NOMBRE: readonly string[] = ['TEMPLATE_NAME_REQUIRED', 'TEMPLATE_NAME_TAKEN'];
const conMayuscula = (t: string): string => `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
const enLista = (bloques: Bloques) => bloques.map((b) => ({ ...b, sessions: b.sessions ?? [], microcycles: b.microcycles ?? [] }));

type Revision = { readonly version: string; readonly como: 'revisando' | 'no-se-pudo' } | { readonly version: string; readonly como: 'lista'; readonly dice: Pick<RevisionDePreparacion, 'issues' | 'toComplete'> };
type Base = 'leyendo' | 'no-se-pudo' | { readonly bloques: Bloques; readonly nombres: Readonly<Record<string, string>> };

/** La versión de la que partió. Si la vigente ya es otra, no se compara con esa: al guardar, BE lo dice. */
function useLaBase({ templateId, baseVersionId }: PreparacionDePlantilla): Base | null {
  const { token, sesionPerdida } = useMesa();
  const sigueAca = useSigueAca();
  const [base, setBase] = useState<Base>('leyendo');
  useEffect(() => {
    if (!templateId) return;
    void api.consultarPlantillaDeEntrenamiento(token, templateId).then((r) => {
      if (!sigueAca() || sesionPerdida(r)) return;
      const p = r.ok && r.datos.data.versionId === baseVersionId ? r.datos.data : null;
      setBase(p ? { bloques: p.structure.blocks, nombres: Object.fromEntries(Object.entries(p.exercises).map(([id, e]) => [id, e.exerciseName])) } : 'no-se-pudo');
    });
  }, [templateId, baseVersionId, token, sesionPerdida, sigueAca]);
  return templateId ? base : null;
}

/** Las plantillas a las que se les sacaron los kilos a propósito, mientras dure la pestaña. Solo sus identificadores. */
const LAS_SACO = new Set<string>();

export function VentanaDeGuardarPlantilla({ preparacion, datos, alCerrar }: PropsDeUnaVentana & { preparacion: PreparacionDePlantilla; datos: DatosDeLaPlantilla }) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const { token, sesionPerdida, borrador, cambiar, mirar, abrir, nombreDe } = useMesa();
  const { estado, guardado, sucio, guardando, fallo, impide, choque, yaNoEsta, guardarYa } = borrador;
  const { draftId, baseVersionNumber } = preparacion;
  const { version } = guardado;
  const { nueva } = datos;
  const intento = useClaveDeIntento();
  const [revision, setRevision] = useState<Revision | null>(null);
  /** Se pidió guardarla: primero se guarda lo último, y recién con eso en BE se manda. */
  const [pedido, setPedido] = useState(false);
  const [mandando, setMandando] = useState(false);
  const [seIntento, setSeIntento] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nombreTomado, setNombreTomado] = useState<string | null>(null);
  const base = useLaBase(preparacion);
  const conCarga = useMemo(() => prescripcionesDe(estado.bloques).filter((p) => cargaDeTrabajo(p) !== null).length, [estado.bloques]);
  // Los kilos escritos en una plantilla son de la plantilla, no de una persona: van, salvo que se los saque acá. BE la empieza sin
  // ellos (DL-108, D-2), y así se perdían al guardarla. Se le dice recién al guardar: abrir para mirar no cambia nada.
  const conCargas = datos.conCargas || (conCarga > 0 && !LAS_SACO.has(draftId));
  const faltaDecirlo = conCargas !== datos.conCargas;
  const noSeGuarda = impide.length > 0 || choque !== null || yaNoEsta;
  const ocupada = pedido || mandando;

  const revisar = useCallback(async () => {
    setRevision({ version, como: 'revisando' });
    const r = await api.revisarPreparacionDePlantilla(token, draftId, version);
    if (!sigueAca() || sesionPerdida(r)) return;
    setRevision((x) => (x?.version !== version ? x : r.ok ? { version, como: 'lista', dice: r.datos.data } : { version, como: 'no-se-pudo' }));
  }, [draftId, version, token, sesionPerdida, sigueAca]);
  const pedida = useRef<string | null>(null);
  useEffect(() => {
    if (sucio || guardando || pedida.current === version) return;
    pedida.current = version;
    void revisar();
  }, [sucio, guardando, version, revisar]);

  const lista = revision?.como === 'lista' ? revision : null;
  const alDia = lista !== null && lista.version === version && !sucio;
  // Mientras se escribe el nombre se sigue viendo lo último que dijo BE: la lista no parpadea con cada letra.
  const issues = useMemo(() => (lista ? lista.dice.issues.filter((i) => !DEL_NOMBRE.includes(i.code) && !(faltaDecirlo && i.code === 'TEMPLATE_UNCHANGED')) : []), [lista, faltaDecirlo]);
  const impiden = useMemo<readonly ProblemaDicho[]>(
    () => [
      ...queDicen([...impide, ...issues.filter((i) => !P.problema[i.code])], estado.bloques, nombreDe),
      ...issues.filter((i) => P.problema[i.code]).map((i) => ({ clave: i.code, texto: conMayuscula(P.problema[i.code]!), lugar: null, ejercicio: null })),
    ],
    [impide, issues, estado.bloques, nombreDe],
  );
  const quedan = useMemo(() => (lista ? queQueda(lista.dice.toComplete, estado.bloques, nombreDe) : []), [lista, estado.bloques, nombreDe]);
  // Sin las cargas marcadas, la plantilla no las lleva: que cambien no es un cambio.
  const queVan = useMemo(() => (conCargas ? estado.bloques : sinCargasSugeridas({ blocks: estado.bloques }).blocks), [conCargas, estado.bloques]);
  const cambios = useMemo(
    () =>
      base === null || base === 'leyendo' || base === 'no-se-pudo'
        ? null
        : compararEntrenamiento(enLista(base.bloques), enLista(queVan), { nombreDelEjercicio: (v) => base.nombres[v] ?? nombreDe(v), renglon: (p) => renglonDe(p, estado.notacion) }),
    [base, queVan, estado.notacion, nombreDe],
  );

  const poner = (d: Partial<DatosDeLaPlantilla>, junta?: string) => cambiar((e) => (e.plantilla ? { ...e, plantilla: { ...e.plantilla, ...d } } : e), junta ? { junta: `plantilla|${junta}` } : undefined);
  const ir = (p: ProblemaDicho) => {
    if (!p.lugar) return;
    mirar(p.lugar);
    if (p.ejercicio === null) alCerrar();
    else abrir({ que: 'ejercicio', ejercicio: p.ejercicio });
  };

  const mandar = useCallback(async () => {
    setMandando(true);
    const dejarElDetalle = paraDejarElDetalle();
    const r = await api.publicarPreparacionDePlantilla(token, draftId, version, intento.actual(`${draftId}:${version}`));
    intento.registrar(r);
    if (!sigueAca() || sesionPerdida(r)) return;
    if (r.ok) {
      const p = r.datos.data;
      dejarElDetalle(p);
      dejarAvisoPara(RUTA_DE_PLANTILLAS, nueva ? P.guardadaPrimera : P.guardadaVersion(p.versionNumber));
      // Sigue «guardando» hasta que la página cambia: un segundo toque en el medio no manda otra.
      return antesDeSalir(() => router.push(hrefDeUnaPropia(p.templateId)));
    }
    setMandando(false);
    if (r.tipo !== 'API') return setError(mensajeDeFallo(r));
    switch (r.codigo) {
      case 'TEMPLATE_NAME_TAKEN':
        return setNombreTomado(estado.plantilla?.nombre.trim() ?? '');
      case 'TEMPLATE_ARCHIVED':
        return setError(conMayuscula(P.problema.TEMPLATE_ARCHIVED!));
      case 'OPERATION_NOT_READY':
        setRevision({ version, como: 'lista', dice: { issues: [...r.issues], toComplete: [] } });
        return setError('Hay algo para corregir antes de guardarla.');
      case 'VERSION_CONFLICT':
        return setError(COPY_GUARDADO.conflicto);
      case 'RESOURCE_NOT_FOUND':
        return setError(P.noDisponible);
      default:
        return setError(mensajeDeFallo(r));
    }
  }, [token, draftId, version, nueva, intento, sesionPerdida, sigueAca, antesDeSalir, router, estado.plantilla]);

  useEffect(() => {
    if (!pedido || guardando) return;
    if (noSeGuarda) return setPedido(false);
    if (sucio) {
      void guardarYa().then((quedo) => {
        if (!quedo && sigueAca()) setPedido(false);
      });
      return;
    }
    setPedido(false);
    void mandar();
  }, [pedido, guardando, noSeGuarda, sucio, guardarYa, mandar, sigueAca]);

  const nombre = datos.nombre.trim();
  const delNombre = seIntento && !nombre ? 'Escribile un nombre.' : nombreTomado !== null && nombreTomado === nombre ? COPY_PLANTILLAS.nombreTomado : null;
  const guardar = () => {
    setSeIntento(true);
    setError(null);
    if (!nombre) return;
    if (faltaDecirlo) poner({ conCargas });
    setPedido(true);
  };
  const sePuede = !ocupada && !noSeGuarda && impiden.length === 0 && lista !== null;
  return (
    <Ventana
      titulo={nueva || baseVersionNumber === null ? P.tituloNueva : P.tituloVersion(baseVersionNumber)}
      bajada={nueva || baseVersionNumber === null ? P.consecuenciaNueva : P.consecuenciaVersion(baseVersionNumber)}
      ancho="grande"
      enviando={ocupada}
      alCerrar={alCerrar}
      pie={
        <>
          {!noSeGuarda && !fallo && revision?.como === 'revisando' ? (
            <p className="be-nota" role="status">
              {P.revisando}
            </p>
          ) : null}
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(!sePuede, guardar)}>
            {ocupada ? P.guardando : nueva ? P.guardarPlantilla : P.guardarNuevaVersion}
          </button>
        </>
      }
    >
      <div className="be-mesaent-activar">
        <div className="be-formulario">
          {error ? <Falla texto={error} /> : null}
          {choque || yaNoEsta ? <Falla texto={yaNoEsta ? P.noDisponible : COPY_GUARDADO.conflicto} /> : null}
          {fallo && !choque && !yaNoEsta ? <Falla texto="No se pudo guardar lo último." reintentar={() => void guardarYa()} /> : null}
          {revision?.como === 'no-se-pudo' ? <Falla texto={P.noSePudoRevisar} reintentar={() => void revisar()} /> : null}
          {nueva ? (
            <>
              <Campo etiqueta={P.nombre} maximo={120} valor={datos.nombre} deshabilitado={ocupada} error={delNombre} alCambiar={(v) => poner({ nombre: v }, 'nombre')} />
              <Campo etiqueta={P.descripcion} opcional maximo={1000} renglones={2} valor={datos.descripcion} deshabilitado={ocupada} alCambiar={(v) => poner({ descripcion: v }, 'descripcion')} />
            </>
          ) : null}
          {conCarga > 0 ? (
            <Casilla marcada={conCargas} deshabilitada={ocupada} alCambiar={(si) => {
              if (si) LAS_SACO.delete(draftId);
              else LAS_SACO.add(draftId);
              poner({ conCargas: si });
            }} detalle={conCargas ? P.cargasVan(conCarga) : P.cargasEscritasNoVan(conCarga)}>
              Guardar también las cargas
            </Casilla>
          ) : null}
          <section>
            <h3>{P.loQueImpide}</h3>
            {impiden.length > 0 ? <Cosas cosas={impiden} ir={ir} /> : <p className="be-nota">{lista ? P.nadaImpide : P.revisando}</p>}
          </section>
        </div>
        <div className="be-formulario">
          {base !== null && baseVersionNumber !== null ? (
            <section>
              <h3>{P.loQueCambia(baseVersionNumber)}</h3>
              {base === 'leyendo' ? <p className="be-nota">Leyendo esa versión…</p> : null}
              {base === 'no-se-pudo' ? <p className="be-nota">{P.sinLaBase}</p> : null}
              {cambios && cambios.lista.length === 0 ? <p className="be-nota">Las sesiones son las mismas.</p> : null}
              {cambios && cambios.lista.length > 0 ? (
                <>
                  <p className="be-nota">{textoDeLosContadores(cambios)}</p>
                  <ul className="be-mesaent-renglones">
                    {cambios.lista.slice(0, CAMBIOS_A_LA_VISTA).map((c, n) => (
                      <li key={n}>{c}</li>
                    ))}
                  </ul>
                  {cambios.lista.length > CAMBIOS_A_LA_VISTA ? <p className="be-nota">{A.yMas(cambios.lista.length - CAMBIOS_A_LA_VISTA)}</p> : null}
                </>
              ) : null}
            </section>
          ) : null}
          <section>
            <h3>{P.paraCompletar}</h3>
            <p className="be-nota">{quedan.length > 0 ? P.paraCompletarAyuda : alDia ? P.nadaParaCompletar : P.revisando}</p>
            {quedan.length > 0 ? <Cosas cosas={quedan} ir={ir} /> : null}
          </section>
        </div>
      </div>
    </Ventana>
  );
}
