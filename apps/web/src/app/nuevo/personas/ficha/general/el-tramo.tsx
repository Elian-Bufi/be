'use client';

/** Un tramo marcado sobre las bandas: cuánto dura, qué se hace con él y la ventana para llevarlo al borrador de una revisión. */
import { DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO, diasEntreFechas, LARGO_DEL_TITULO_DEL_HALLAZGO, MAXIMO_DE_GRAFICOS_ALINEADOS } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { useAntesDeSalir } from '../../../../../components/salida-segura';
import { useBorrador, useElInforme } from '../../../datos/borradores-de-revisiones';
import { useElSeguimiento, type DeQuien } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Campo, Casilla } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { AREA } from '../../lectura';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { AREAS_CON_REVISION, comienzoDe, juntas, type AreaConRevision, type Seguimiento } from '../revisiones/lectura';
import { elPeriodoEnPalabras, enBlanco, HASTA_CUANTOS, noEntraEnUnGrafico, periodoDeEntrada, sumarVisto, vistoEn } from '../revisiones/mesa/reglas';
import { elDiaCorto } from '../revisiones/tiempo';
import { hrefDePrepararRevision } from '../rutas';
import { useFicha } from '../usar-ficha';
import { lasFechas } from './dia';
import type { Rango } from './mirada';
import { paraEsaRevision, type ParaLlevar } from './tramo';

const enDias = ({ desde, hasta }: Rango): string => {
  const n = diasEntreFechas(desde, hasta) + 1;
  return n === 1 ? '1 día' : `${n} días`;
};

/** En el lugar de la vista, mientras hay un tramo. */
export function ElTramo({ dias, bandas, como, soltar, llevar, verSoloEso }: { dias: Rango; /** En cuántas bandas se marcó. */ bandas: number; como: 'marcado' | 'arrastrando' | 'eligiendo'; soltar: () => void; llevar: (() => void) | null; verSoloEso: () => void }) {
  const { hoy } = useFicha();
  return (
    <div className="be-general__del-dia" role="group" aria-label="El tramo que se mira">
      <p className="be-general__tramo">
        <strong>{como === 'eligiendo' && dias.desde === dias.hasta ? `Desde el ${elDiaCorto(dias.desde, hoy)}` : lasFechas(dias)}</strong>
        <span className="be-nota">{como === 'eligiendo' ? 'Elegí el otro día en una banda' : `${enDias(dias)}${bandas > 1 ? `, ${bandas} bandas` : ''}`}</span>
      </p>
      <button type="button" className="be-redondo" aria-label="Soltar el tramo" onClick={soltar}>
        <Icono nombre="cerrar" tamano={18} />
      </button>
      {como === 'marcado' ? (
        <div className="be-general__que-hacer">
          {llevar ? (
            <button type="button" className="be-boton be-boton--compacto" aria-haspopup="dialog" onClick={llevar}>
              A la revisión
            </button>
          ) : null}
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-label="Acercar: ver solo esos días" onClick={verSoloEso}>
            Acercar
          </button>
        </div>
      ) : null}
    </div>
  );
}

interface ParaLaVentana {
  readonly dias: Rango;
  readonly van: readonly ParaLlevar[];
  readonly noVan: readonly string[];
  readonly alLlevar: () => void;
  readonly alCerrar: () => void;
}
const TITULO = 'Llevarlo a la revisión';

export function VentanaDeLlevar(props: ParaLaVentana) {
  const { token, sesionPerdida, id, zona, hoy, areas } = useFicha();
  const quien = useMemo<DeQuien>(() => ({ token, sesionPerdida, id, zona }), [token, sesionPerdida, id, zona]);
  const informe = useElInforme(quien);
  const nutricion = useElSeguimiento(quien, 'nutricion', areas.includes('nutricion'));
  const entrenamiento = useElSeguimiento(quien, 'entrenamiento', areas.includes('entrenamiento'));
  const suyas = AREAS_CON_REVISION.filter((a) => areas.includes(a)).map((area) => ({ area, de: area === 'nutricion' ? nutricion : entrenamiento }));
  const bajada = `${lasFechas(props.dias)}, ${enDias(props.dias)}`;
  const seguimientos = suyas.flatMap(({ de }) => (de.lectura.tipo === 'lista' ? [de.lectura.valor] : []));
  const falla = suyas.flatMap(({ area, de }) => (de.lectura.tipo === 'falla' ? [{ texto: textoDelPorQue(de.lectura.motivo, `las revisiones de ${AREA[area].nombre}`), reintentar: () => de.releer() }] : []))[0];
  const delInforme = informe.lectura.tipo === 'falla' ? { texto: textoDelPorQue(informe.lectura.motivo, 'cómo se guarda la revisión'), reintentar: () => informe.releer() } : null;
  const abiertos = seguimientos.filter((s) => s.estado === 'abierto');
  const leyendo = suyas.some(({ de }) => de.lectura.tipo === 'cargando') || informe.lectura.tipo === 'cargando';
  if (noEntraEnUnGrafico(props.dias)) {
    return (
      <Ventana titulo={TITULO} bajada={bajada} ancho="chica" alCerrar={props.alCerrar}>
        <p>Un gráfico de la revisión muestra hasta {DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO} días. Marcá un tramo más corto, donde se vea lo que querés contar.</p>
      </Ventana>
    );
  }
  if (!leyendo && informe.lectura.tipo === 'lista' && abiertos.length > 0) return <Escribir {...props} quien={quien} hoy={hoy} bajada={bajada} abiertos={abiertos} todos={seguimientos} conInforme={informe.lectura.valor} />;
  const sinLeer = delInforme ?? falla;
  return (
    <Ventana titulo={TITULO} bajada={bajada} ancho="chica" alCerrar={props.alCerrar}>
      {leyendo ? (
        <span className="be-espera be-general__llevar-espera" role="status" aria-label="Leyendo sus revisiones" />
      ) : sinLeer ? (
        <Falla texto={sinLeer.texto} reintentar={sinLeer.reintentar} />
      ) : (
        <p>No tiene un seguimiento abierto, y una revisión es de un seguimiento. Empieza al activar un plan de {suyas.map(({ area }) => AREA[area].nombre).join(' o de ')}.</p>
      )}
    </Ventana>
  );
}

function Escribir({ dias, van, noVan, alLlevar, alCerrar, quien, hoy, bajada, abiertos, todos, conInforme }: ParaLaVentana & { quien: DeQuien; hoy: string; bajada: string; abiertos: readonly Seguimiento[]; todos: readonly Seguimiento[]; conInforme: boolean }) {
  const { avisar, persona, zona, id } = useFicha();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const formulario = useId();
  const [area, setArea] = useState<AreaConRevision>(() => {
    const ese = van.find((x) => x.esEse && x.area !== null)?.area;
    return abiertos.find((s) => s.area === ese)?.area ?? abiertos[0]!.area;
  });
  const seguimiento = abiertos.find((s) => s.area === area)!;
  const comienzo = useMemo(() => comienzoDe(persona.conVosDesde, zona, juntas(todos)), [persona.conVosDesde, zona, todos]);
  const inicial = useCallback(() => enBlanco(periodoDeEntrada(seguimiento.revisiones, comienzo, hoy)), [seguimiento.revisiones, comienzo, hoy]);
  const { borrador, foto, abrir } = useBorrador(quien, area, conInforme, hoy, inicial);
  useEffect(abrir, [abrir]);
  const { escrito } = foto;

  const [frase, setFrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [noSePudo, setNoSePudo] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const hay = paraEsaRevision(van, area);
  /** Los que se eligieron a mano; sin tocar nada, los de las bandas donde se marcó. */
  const [elegidos, setElegidos] = useState<ReadonlySet<string> | null>(null);
  const con = hay.filter((x) => (elegidos ? elegidos.has(x.clave) : x.esEse || hay.length === 1)).slice(0, MAXIMO_DE_GRAFICOS_ALINEADOS);
  /** Los que se marcaron y van en la otra revisión. */
  const deLaOtra = van.filter((x) => x.esEse && x.area !== null && x.area !== area);
  const entran = con.length < MAXIMO_DE_GRAFICOS_ALINEADOS;
  const nombre = AREA[area].nombre;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (mandando || !escrito) return;
    const titulo = frase.trim();
    if (!titulo) {
      setError('Contá qué viste en esos días.');
      campo.current?.focus();
      return;
    }
    if (con.length === 0) return setNoSePudo('Elegí al menos un gráfico: es donde se ve lo que contás.');
    if (foto.registrando !== 'no') return setNoSePudo(`La revisión de ${nombre} se está registrando: esperá a que termine.`);
    if (escrito.vistos.length >= HASTA_CUANTOS) return setNoSePudo(`Esa revisión ya tiene ${HASTA_CUANTOS} cosas que viste, lo más que entra. Para sumar otra, sacá una.`);
    setNoSePudo(null);
    borrador.cambiar((b) => sumarVisto(b, { ...vistoEn(con.map((x) => x.grafico), b.periodo, dias), title: titulo }));
    setMandando(true);
    const quedo = await borrador.guardarYa();
    const { como, rechazo } = borrador.ver();
    const texto = !conInforme
      ? `Quedó en la revisión de ${nombre}. Se guarda al registrarla: si recargás la página antes, se pierde.`
      : quedo
        ? `Quedó en el borrador de la revisión de ${nombre}.`
        : como === 'choque'
          ? `Se sumó a la revisión de ${nombre}, pero ese borrador cambió en otra pestaña: abrila para elegir con cuál seguir.`
          : `Se sumó a la revisión de ${nombre}, pero no se pudo guardar. ${rechazo ?? 'Se vuelve a intentar solo.'}`;
    avisar({ texto, accion: { texto: 'Abrir la revisión', alTocar: () => antesDeSalir(() => router.push(hrefDePrepararRevision(id, area))) } });
    alLlevar();
  };

  const cuantas = escrito?.vistos.length ?? 0;
  return (
    <Ventana
      titulo={TITULO}
      bajada={bajada}
      ancho="chica"
      enviando={mandando}
      sinGuardar={frase.trim() ? 'lo que escribiste' : null}
      enfocar={campo}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={formulario} className="be-boton" aria-disabled={mandando || !escrito || undefined}>
            {mandando ? 'Guardando…' : 'Sumarlo'}
          </button>
        </>
      }
    >
      <form id={formulario} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        {abiertos.length > 1 ? <Segmento etiqueta="A qué revisión va" valor={area} opciones={abiertos.map((s) => ({ valor: s.area, texto: AREA[s.area].nombre }))} alElegir={(a) => (setArea(a), setElegidos(null), setNoSePudo(null))} /> : null}
        <Campo etiqueta="Qué viste" valor={frase} renglones={2} maximo={LARGO_DEL_TITULO_DEL_HALLAZGO} referencia={campo} error={error} deshabilitado={mandando} alCambiar={(v) => (setFrase(v), setError(null))} ayuda="En una frase. En la revisión lo contás con más detalle." />
        {hay.length > 0 ? (
          <fieldset className="be-general__llevar">
            <legend>Con qué gráficos</legend>
            {hay.map((x) => {
              const marcada = con.includes(x);
              return (
                <Casilla key={x.clave} marcada={marcada} deshabilitada={mandando || (!marcada && !entran)} alCambiar={(si) => (setNoSePudo(null), setElegidos(new Set([...con.map((c) => c.clave).filter((c) => c !== x.clave), ...(si ? [x.clave] : [])])))}>
                  {x.nombre}
                </Casilla>
              );
            })}
            {!entran && hay.length > con.length ? <p className="be-nota">Entran hasta {MAXIMO_DE_GRAFICOS_ALINEADOS} juntos.</p> : null}
          </fieldset>
        ) : (
          <p>Ninguna de las bandas que se ven va en una revisión de {nombre}.</p>
        )}
        {deLaOtra.length > 0 ? <p className="be-nota">{enUnaLista(deLaOtra.map((x) => x.nombre))} {deLaOtra.length === 1 ? 'va' : 'van'} en la revisión de {AREA[deLaOtra[0]!.area!].nombre}.</p> : null}
        {noVan.length > 0 ? <p className="be-nota">Sin gráfico en la revisión, por ahora: {enUnaLista(noVan)}.</p> : null}
        {foto.lectura.tipo === 'falla' ? (
          <Falla texto={foto.lectura.motivo ? textoDelPorQue(foto.lectura.motivo, 'el borrador de esa revisión') : 'Se cortó la conexión y no pudimos ver si esa revisión ya estaba empezada.'} reintentar={abrir} />
        ) : escrito ? (
          <p className="be-nota">
            {nombre}, {elPeriodoEnPalabras(escrito.periodo, hoy)}. {cuantas === 0 ? 'Es lo primero que se suma.' : cuantas === 1 ? 'Ya tiene 1 cosa que viste.' : `Ya tiene ${cuantas} cosas que viste.`}
          </p>
        ) : null}
        {noSePudo ? <Falla texto={noSePudo} alCerrar={() => setNoSePudo(null)} /> : null}
      </form>
    </Ventana>
  );
}
