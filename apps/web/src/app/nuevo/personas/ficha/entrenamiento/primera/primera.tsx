'use client';

/**
 * La primera sesión con alguien: qué va a hacer, lo que hace serie por serie y con qué arranca cada ejercicio. Al registrarla queda como
 * una evaluación suya; hasta entonces vive en la pestaña, y cerrar la ventana no la pierde.
 */
import { useMemo, useRef, useState } from 'react';
import { useElCatalogo } from '../../../../datos/catalogo';
import { useLosEjercicios } from '../../../../datos/plantillas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { Novedad } from '../../../../piezas/novedad';
import { Segmento } from '../../../../piezas/segmento';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Ventana } from '../../../../piezas/ventana';
import { useFicha } from '../../usar-ficha';
import { ConQueArranca } from './arranca';
import { Hacerla } from './hacerla';
import { delCatalogo, DE_MAS, losQueVan, PATRONES, type Ejercicio } from './movimientos';
import { Preparar } from './preparar';
import { loQueSigue } from './regla';
import { conSeries, sesionNueva, type Sesion } from './sesion';
import { useRegistrar } from './usar-registrar';
import { useLaSesion } from './usar-sesion';
import './primera.css';

type Vista = 'preparar' | 'hacerla' | 'arranca';
const NADIE: ReadonlySet<string> = new Set();

/** El que sigue por hacer, desde ese: el próximo que no tiene lo que hace falta. `null`: están todos. */
function elQueFalta({ camino, movimientos }: Sesion, desde: number): number | null {
  const orden = [...movimientos.keys()].filter((i) => !movimientos[i]!.salteado);
  return [...orden.filter((i) => i > desde), ...orden.filter((i) => i <= desde)].find((i) => i !== desde && !loQueSigue(camino, movimientos[i]!).alcanza) ?? null;
}

/** `enSuPlan`: los nombres de los ejercicios de su plan, que se proponen primero. */
export function VentanaDeLaPrimeraSesion({ enSuPlan, alGuardar, alCerrar }: { enSuPlan?: readonly string[]; alGuardar: () => void; alCerrar: () => void }) {
  const { token, id, nombre, sesionPerdida } = useFicha();
  const { lectura, releer } = useElCatalogo(token, sesionPerdida);
  const [guardada, dejar] = useLaSesion(id);
  const porNombre = useMemo(() => new Map<string, Ejercicio>((lectura.tipo === 'lista' ? lectura.valor.ejercicios : []).map((e) => [e.name, delCatalogo(e)])), [lectura]);
  const suyos = useMemo(() => (enSuPlan ? new Set(enSuPlan.flatMap((n) => porNombre.get(n)?.exerciseId ?? [])) : NADIE), [enSuPlan, porNombre]);
  const sesion = useMemo(() => guardada ?? sesionNueva(porNombre, suyos), [guardada, porNombre, suyos]);
  const ids = useMemo(
    () => [...new Set([...sesion.movimientos.map((m) => m.ejercicio.exerciseId), ...PATRONES.flatMap(([p]) => losQueVan(p, 'gimnasio', porNombre).map((v) => v.ejercicio.exerciseId)), ...DE_MAS.flatMap((n) => porNombre.get(n)?.exerciseId ?? [])])],
    [sesion.movimientos, porNombre],
  );
  const fichas = useLosEjercicios(token, ids, sesionPerdida);
  const empezada = conSeries(sesion).length;
  const [vista, setVista] = useState<Vista>(empezada > 0 ? 'hacerla' : 'preparar');
  const [cual, setCual] = useState(0);
  const [quedoLaDeAntes, setQuedoLaDeAntes] = useState(false);
  const cabeza = useRef<HTMLDivElement>(null);
  const { enviando, error, olvidarElError, yaQuedo, mandar } = useRegistrar(({ conLoDeAntes }) => {
    if (conLoDeAntes) return setQuedoLaDeAntes(true);
    dejar(null);
    alGuardar();
  });

  const lista = lectura.tipo === 'lista';
  const n = Math.min(cual, sesion.movimientos.length - 1);
  const ir = (a: Vista, i?: number) => {
    setVista(a);
    if (i !== undefined) setCual(i);
    cabeza.current?.parentElement?.scrollTo(0, 0);
  };
  const cambiar = (s: Sesion) => {
    setQuedoLaDeAntes(false);
    dejar(s);
  };
  const falta = elQueFalta(sesion, vista === 'hacerla' ? n : -1);
  const quietos = enviando || yaQuedo;

  return (
    <Ventana
      titulo={`Primera sesión de ${nombre}`}
      bajada={`${nombre} no la ve. Queda en esta pestaña hasta que la registres.`}
      ancho="grande"
      className="be-primera"
      enviando={enviando}
      enDuda={error?.duda ?? false}
      queMuestra={vista}
      alCerrar={() => {
        // La evaluación ya quedó: seguir con lo mismo la registraría otra vez.
        if (yaQuedo) {
          dejar(null);
          return alGuardar();
        }
        alCerrar();
      }}
      pie={
        lista && sesion.movimientos.length > 0 ? (
          <>
            {vista === 'arranca' ? null : (
              <p className="be-nota be-primera__cuenta" role="status">
                {empezada === 0 ? '' : `${empezada} de ${sesion.movimientos.filter((m) => !m.salteado).length} con series`}
              </p>
            )}
            {vista === 'preparar' ? (
              <button type="button" className="be-boton" {...siNoEspera(falta === null && empezada === 0, () => ir('hacerla', falta ?? 0))}>
                {empezada > 0 ? 'Seguir' : 'Empezar'}
              </button>
            ) : null}
            {vista === 'hacerla' && falta !== null ? (
              <button type="button" className="be-boton be-boton--secundario" onClick={() => ir('hacerla', falta)}>
                {`Seguir con ${sesion.movimientos[falta]!.ejercicio.nombre}`}
              </button>
            ) : null}
            {vista === 'hacerla' && falta === null && empezada > 0 ? (
              <button type="button" className="be-boton" onClick={() => ir('arranca')}>
                Ver con qué arranca
              </button>
            ) : null}
            {vista === 'arranca' ? (
              <>
                {falta !== null && !quietos ? (
                  <button type="button" className="be-boton be-boton--secundario" onClick={() => ir('hacerla', falta)}>
                    Hacer lo que falta
                  </button>
                ) : null}
                <button type="button" className="be-boton" {...siNoEspera(enviando || empezada === 0, () => void mandar(sesion))}>
                  {enviando ? 'Registrando…' : yaQuedo ? 'Reintentar' : 'Registrar la sesión'}
                </button>
              </>
            ) : null}
          </>
        ) : null
      }
    >
      <div ref={cabeza}>
        <Segmento<Vista>
          etiqueta="La sesión, por partes"
          valor={vista}
          opciones={[
            { valor: 'preparar', texto: 'Preparar' },
            { valor: 'hacerla', texto: 'Hacerla' },
            { valor: 'arranca', texto: 'Con qué arranca' },
          ]}
          alElegir={(v) => ir(v)}
        />
      </div>
      {error ? <Falla texto={error.texto} alCerrar={olvidarElError} /> : null}
      <Novedad dice={quedoLaDeAntes ? 'Quedó registrada la que habías mandado antes del corte. Lo que cambiaste después sigue acá: si la registrás, es otra evaluación.' : null} />
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'los ejercicios')} reintentar={() => releer(true)} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-primera__espera" role="status" aria-label="Leyendo los ejercicios" /> : null}
      {lista && vista === 'preparar' ? <Preparar sesion={sesion} catalogo={porNombre} fichas={fichas} enSuPlan={suyos} quieto={quietos} alCambiar={cambiar} /> : null}
      {lista && vista === 'hacerla' && sesion.movimientos[n] ? <Hacerla key={sesion.movimientos[n].ejercicio.exerciseId} sesion={sesion} cual={n} fichas={fichas} quieto={quietos} alCambiar={cambiar} alIr={(i) => ir('hacerla', i)} /> : null}
      {lista && vista === 'arranca' ? <ConQueArranca sesion={sesion} fichas={fichas} quieto={quietos} alCambiar={cambiar} alVerLasSeries={(i) => ir('hacerla', i)} /> : null}
    </Ventana>
  );
}
