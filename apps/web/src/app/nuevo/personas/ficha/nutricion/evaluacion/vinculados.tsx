'use client';

/**
 * Los formularios vinculados a una evaluación ya registrada: verlos en la versión que se vinculó, soltarlos y sumar otro. Si la persona
 * respondió de nuevo, se ofrece la más nueva; hasta entonces queda la que se había vinculado. Lo que respondió no se copia en la evaluación.
 */
import { COPY_EVALUACION_Y_FORMULARIOS as C, fechaCivil, MAXIMO_DE_FORMULARIOS_VINCULADOS, renglonesDelFormulario, type FormularioEnElContexto, type FormularioVinculado, type FormulariosVinculadosResponse } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Resultado } from '../../../../../../lib/api';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../../../lib/intento';
import { useALaVista } from '../../../../../../lib/medios';
import { alternarElegido, formulariosParaVincular, vinculosAEnviar } from '../../../../../pro/advisees/evaluacion/formularios-vinculados';
import { useLoQueRespondio } from '../../../../datos/contexto';
import { porQueNo, textoDelPorQue, type PorQueNo } from '../../../../datos/usar-estante';
import { Casilla } from '../../../../piezas/campo';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Renglon } from '../../contexto/piezas';
import { useFicha } from '../../usar-ficha';

type Lectura<V> = { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly valor: V } | { readonly tipo: 'falla'; readonly motivo: PorQueNo };
type Links = readonly FormularioVinculado[];
const CARGANDO = { tipo: 'cargando' } as const;
const COMPACTO = 'be-boton be-boton--secundario be-boton--compacto';

function useElDia(): (instante: string) => string {
  const { hoy, zona } = useFicha();
  return (instante) => diaDelAnioEnCurso(fechaCivil(instante, zona), hoy);
}

/** El área de la evaluación, como la nombra la API. */
export type AreaDeLosVinculos = 'nutrition' | 'training';

export function Vinculados({ evaluationId, area }: { evaluationId: string; area: AreaDeLosVinculos }) {
  const { token, sesionPerdida } = useFicha();
  const { ref, aLaVista } = useALaVista<HTMLElement>(true);
  const titulo = useRef<HTMLHeadingElement>(null);
  const intento = useClaveDeIntento();
  const [lectura, setLectura] = useState<Lectura<Links>>(CARGANDO);
  const [sumando, setSumando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [dice, setDice] = useState<{ readonly texto: string; readonly mal: boolean } | null>(null);

  const leer = useCallback(async () => {
    const r = await api.formulariosVinculados(token, area, evaluationId);
    if (sesionPerdida(r)) return;
    setLectura(r.ok ? { tipo: 'lista', valor: r.datos.data.links } : { tipo: 'falla', motivo: porQueNo(r) });
  }, [token, area, evaluationId, sesionPerdida]);
  useEffect(() => {
    if (aLaVista) void leer();
  }, [aLaVista, leer]);
  const links = lectura.tipo === 'lista' ? lectura.valor : [];

  /** Lo que se tocó puede ya no estar: quien usa el teclado sigue desde el título. */
  const seguirDesdeElTitulo = () => requestAnimationFrame(() => titulo.current?.focus());
  /** Devuelve si quedó. La lista que contesta BE reemplaza a la que se veía. */
  const escribir = async (que: string, listo: string, pedir: (clave: string) => Promise<Resultado<FormulariosVinculadosResponse>>): Promise<boolean> => {
    if (ocupado) return false;
    setOcupado(true);
    setDice(null);
    const r = await pedir(intento.actual(`${evaluationId}|${que}`));
    intento.registrar(r);
    if (sesionPerdida(r)) return false;
    setOcupado(false);
    if (r.ok) {
      setLectura({ tipo: 'lista', valor: r.datos.data.links });
      setDice({ texto: listo, mal: false });
      seguirDesdeElTitulo();
      return true;
    }
    const cambio = r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT';
    setDice({ texto: cambio ? C.versionCambiada : mensajeDeFallo(r), mal: true });
    if (cambio) void leer();
    return false;
  };
  const vincular = (que: readonly { readonly formResponseId: string; readonly expectedVersion: string }[]) =>
    escribir(JSON.stringify(que), que.length === 1 ? C.vinculado : C.vinculadosVarios(que.length), (clave) => api.vincularFormularios(token, area, evaluationId, { links: [...que] }, clave));

  return (
    <section ref={ref} className="be-vinculados" aria-labelledby={`vinculados-${evaluationId}`}>
      <h4 ref={titulo} id={`vinculados-${evaluationId}`} tabIndex={-1}>
        {C.vinculados}
      </h4>
      <p className="be-nota" role="status">
        {dice && !dice.mal ? dice.texto : null}
      </p>
      {dice?.mal ? <Falla texto={dice.texto} alCerrar={() => setDice(null)} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'los formularios vinculados')} reintentar={() => void leer()} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-vinculados__espera" role="status" aria-label="Leyendo los formularios vinculados" /> : null}
      {lectura.tipo === 'lista' && links.length === 0 && !sumando ? <p className="be-nota">{C.sinVinculados}</p> : null}
      {links.length > 0 ? (
        <ul>
          {links.map((v) => (
            <Uno area={area}
              key={v.linkId}
              v={v}
              evaluationId={evaluationId}
              ocupado={ocupado}
              alSoltar={() => void escribir(`quitar-${v.linkId}`, C.desvinculado, (clave) => api.desvincularFormulario(token, area, evaluationId, v.linkId, clave))}
              alVincularLaMasNueva={(version) => void vincular([{ formResponseId: v.formResponseId, expectedVersion: version }])}
            />
          ))}
        </ul>
      ) : null}
      {sumando ? (
        <Sumar area={area}
          links={links}
          ocupado={ocupado}
          vincular={vincular}
          alCerrar={() => {
            setSumando(false);
            seguirDesdeElTitulo();
          }}
        />
      ) : lectura.tipo === 'lista' && links.length < MAXIMO_DE_FORMULARIOS_VINCULADOS ? (
        <button type="button" className={COMPACTO} onClick={() => setSumando(true)}>
          {C.vincularOtro}
        </button>
      ) : null}
    </section>
  );
}

function Uno({ v, evaluationId, area, ocupado, alSoltar, alVincularLaMasNueva }: { v: FormularioVinculado; evaluationId: string; area: AreaDeLosVinculos; ocupado: boolean; alSoltar: () => void; alVincularLaMasNueva: (version: string) => void }) {
  const { token, sesionPerdida } = useFicha();
  const elDia = useElDia();
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState<Lectura<FormularioEnElContexto> | null>(null);
  const leer = async () => {
    setForm(CARGANDO);
    const r = await api.formularioVinculado(token, area, evaluationId, v.linkId);
    if (sesionPerdida(r)) return;
    setForm(r.ok ? { tipo: 'lista', valor: r.datos.data.form } : { tipo: 'falla', motivo: porQueNo(r) });
  };
  const alternar = () => {
    if (!abierto && form?.tipo !== 'lista') void leer();
    setAbierto(!abierto);
  };
  return (
    <li>
      <p>
        <strong>{v.templateName}</strong>
        <small>
          {C.respondido(elDia(v.answeredAt))}, {C.vinculadoEl(elDia(v.linkedAt))}
        </small>
      </p>
      {v.laterVersion ? (
        <div className="be-aparte">
          <p>{C.hayUnaMasNueva(elDia(v.laterVersion.answeredAt))}</p>
          <button type="button" className={COMPACTO} {...siNoEspera(ocupado, () => alVincularLaMasNueva(v.laterVersion!.version))}>
            {C.vincularLaMasNueva}
          </button>
        </div>
      ) : null}
      <div className="be-vinculados__acciones">
        <button type="button" className={COMPACTO} aria-expanded={abierto} onClick={alternar}>
          {abierto ? C.ocultarRespuestas : C.verRespuestas}
          <span className="visualmente-oculto"> de «{v.templateName}»</span>
        </button>
        <button type="button" className={COMPACTO} {...siNoEspera(ocupado, alSoltar)}>
          {C.desvincular}
          <span className="visualmente-oculto"> «{v.templateName}»</span>
        </button>
      </div>
      {abierto && form?.tipo === 'cargando' ? <span className="be-espera be-vinculados__espera" role="status" aria-label="Leyendo sus respuestas" /> : null}
      {abierto && form?.tipo === 'falla' ? <Falla texto={textoDelPorQue(form.motivo, 'sus respuestas')} reintentar={() => void leer()} /> : null}
      {abierto && form?.tipo === 'lista' ? <LoQueRespondio form={form.valor} /> : null}
    </li>
  );
}

function LoQueRespondio({ form }: { form: FormularioEnElContexto }) {
  return (
    <div className="be-vinculados__respuestas">
      {renglonesDelFormulario(form).map((s) => (
        <section key={s.titulo} aria-label={s.titulo}>
          <h5>{s.titulo}</h5>
          <dl className="be-evaluar__respuestas">
            {s.renglones.map((x) => (
              <Renglon key={x.clave} pregunta={x.pregunta} respuesta={x.respuesta} sensible={x.sensible} />
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function Sumar({ links, area, ocupado, vincular, alCerrar }: { links: Links; area: AreaDeLosVinculos; ocupado: boolean; vincular: (que: readonly { readonly formResponseId: string; readonly expectedVersion: string }[]) => Promise<boolean>; alCerrar: () => void }) {
  const ficha = useFicha();
  const elDia = useElDia();
  const { lectura, releer } = useLoQueRespondio(ficha);
  const cual = useRef<HTMLHeadingElement>(null);
  const [elegidos, setElegidos] = useState<readonly string[]>([]);
  const [tope, setTope] = useState(false);
  // Pudo haber respondido algo desde que se leyó.
  useEffect(() => {
    releer(true);
    cual.current?.focus();
  }, [releer]);
  const sinPermiso = lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA';
  const hay = lectura.tipo === 'lista' ? formulariosParaVincular(lectura.valor, area, links) : [];
  const van = vinculosAEnviar(hay, elegidos);
  const mandar = async () => {
    if (await vincular(van)) return alCerrar();
    releer(true);
  };
  return (
    <div className="be-vinculados__sumar">
      <h5 ref={cual} tabIndex={-1}>
        {C.vincularOtro}
      </h5>
      {lectura.tipo === 'falla' && !sinPermiso ? <Falla texto={textoDelPorQue(lectura.motivo, 'lo que respondió')} reintentar={() => releer(true)} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-vinculados__espera" role="status" aria-label="Leyendo lo que respondió" /> : null}
      {(lectura.tipo === 'lista' || sinPermiso) && hay.length === 0 ? <p className="be-nota">{links.length > 0 ? C.todosVinculados : C.ningunoParaVincular}</p> : null}
      {hay.map((f) => (
        <Casilla
          key={f.formResponseId}
          marcada={elegidos.includes(f.formResponseId)}
          deshabilitada={ocupado}
          detalle={f.rectified ? C.corregido(elDia(f.answeredAt)) : C.respondido(elDia(f.answeredAt))}
          alCambiar={() => {
            const r = alternarElegido(elegidos, f.formResponseId, links.length);
            setElegidos(r.elegidos);
            setTope(r.tope);
          }}
        >
          {f.templateName}
        </Casilla>
      ))}
      {tope ? (
        <p className="be-nota" role="status">
          {C.tope(MAXIMO_DE_FORMULARIOS_VINCULADOS)}
        </p>
      ) : null}
      <div className="be-vinculados__acciones">
        {hay.length > 0 ? (
          <button type="button" className={COMPACTO} {...siNoEspera(ocupado || van.length === 0, () => void mandar())}>
            {ocupado ? 'Vinculando…' : van.length > 0 ? C.vincularElegidos(van.length) : C.vincular}
          </button>
        ) : null}
        <button type="button" className={COMPACTO} {...siNoEspera(ocupado, alCerrar)}>
          {hay.length > 0 ? C.cancelar : 'Cerrar'}
        </button>
      </div>
    </div>
  );
}
