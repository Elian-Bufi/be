'use client';

/**
 * Estimar una comida que escribió con sus palabras. Lo que anotó queda como está y a la vista mientras se estima; cada estimación nueva
 * se suma a la historia y vale la última. No entra en lo que sumó el día: eso es lo que registró.
 */
import { iconoDelAlimento, type ElementoEncontrado } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../../../../lib/intento';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../../../../pro/advisees/nutrition/opcion-en-un-cuadro';
import { totalEnUnaLinea } from '../../../../../pro/advisees/nutrition/rangos';
import { porQueNo } from '../../../../datos/usar-estante';
import { Buscar } from '../../../../piezas/buscar';
import { Campo } from '../../../../piezas/campo';
import { conElOtroNombre } from '../../../../piezas/como-se-busca';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { usePausa } from '../../../../piezas/usar-pausa';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { LoQueTrae } from '../../../../plantillas/habituales/alimentos';
import { useFicha } from '../../usar-ficha';
import { elPrimeroMal, enQueSeMide, laEstimacion, loQueSuma, queTieneLaCantidad, sumarUno, TOPE_DE_ALIMENTOS, type LoEstimado } from './estimar';
import './estimar.css';

const SE_MUESTRAN = 6;
type Hallados = { readonly texto: string; readonly alimentos: readonly ElementoEncontrado[] } | { readonly texto: string; readonly falla: string } | null;

export function VentanaDeEstimar({ registroId, escribio, cuanto, releer, alGuardar, alCerrar }: { registroId: string; /** Con sus palabras. */ escribio: string | null; /** «Un plato lleno». */ cuanto: string | null; /** Vuelve a leer ese día. */ releer: () => void; alGuardar: () => void; alCerrar: () => void }) {
  const { token, nombre, sesionPerdida, avisarSinAcceso } = useFicha();
  const intento = useClaveDeIntento();
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [vez, setVez] = useState(0);
  const [hallados, setHallados] = useState<Hallados>(null);
  const [van, setVan] = useState<readonly LoEstimado[]>([]);
  const [revisado, setRevisado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  const buscado = usePausa(texto.trim(), PAUSA_DEL_BUSCADOR);
  useEffect(() => {
    if (!hayQueBuscar(buscado)) return setHallados(null);
    let vigente = true;
    void api.buscarEnCatalogo(token, buscado).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setHallados(r.ok ? { texto: buscado, alimentos: r.datos.data } : { texto: buscado, falla: mensajeDeFallo(r) });
    });
    return () => {
      vigente = false;
    };
  }, [buscado, vez, token, sesionPerdida]);

  const sumar = (alimento: LoEstimado['alimento'], que: string) => {
    const siguen = sumarUno(van, alimento, que);
    setVan(siguen);
    setTexto('');
    setHallados(null);
    /* Ya hay uno: el aviso de que faltaba se va. El de un envío en duda queda. */
    setError((e) => (e?.duda ? e : null));
    const { clave } = siguen[siguen.length - 1]!;
    requestAnimationFrame(() => document.getElementById(`estimar-${clave}`)?.focus());
  };
  const cambiar = (clave: number, cuanto: string) => setVan((x) => x.map((y) => (y.clave === clave ? { ...y, cuanto } : y)));
  const lleno = van.length >= TOPE_DE_ALIMENTOS;
  const { total, afuera } = loQueSuma(van);

  const guardar = async () => {
    if (enviando) return;
    if (van.length === 0) {
      setError({ texto: 'Falta qué alimentos eran.', duda: false });
      return campo.current?.focus();
    }
    const mal = elPrimeroMal(van);
    if (mal) {
      setRevisado(true);
      return document.getElementById(`estimar-${mal.clave}`)?.focus();
    }
    const cuerpo = laEstimacion(van);
    setEnviando(true);
    setError(null);
    const r = await api.corregirIngesta(token, registroId, cuerpo, intento.actual(JSON.stringify(cuerpo)));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    setEnviando(false);
    if (!r.ok) return porQueNo(r) === 'NO_ESTA' ? avisarSinAcceso() : setError({ texto: mensajeDeFallo(r), duda: esIncierto(r) });
    releer();
    alGuardar();
  };

  return (
    <Ventana
      titulo="Estimar esta comida"
      bajada={`Lo que anotó ${nombre} queda como está, y tu estimación no se suma a su día.`}
      ancho="media"
      enfocar={campo}
      enviando={enviando}
      enDuda={error?.duda ?? false}
      sinGuardar={van.length > 0 ? 'la estimación' : null}
      alCerrar={() => {
        if (error?.duda) releer();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(enviando, () => void guardar())}>
            {enviando ? 'Guardando…' : 'Guardar la estimación'}
          </button>
        </>
      }
    >
      <div className="be-estimar">
        <blockquote>
          {escribio ? `«${escribio}»` : 'No escribió qué era.'}
          {cuanto ? <small>Cantidad aproximada: {cuanto}</small> : null}
        </blockquote>
        {van.length > 0 ? (
          <ul className="be-estimar__van" aria-label="Lo que estimás">
            {van.map((x) => {
              const suyo = loQueSuma([x]).total;
              const unidad = enQueSeMide(x);
              return (
                <li key={x.clave}>
                  <span>
                    {x.que}
                    <small>{x.alimento ? (suyo ? totalEnUnaLinea(suyo) : `Escribí los ${unidad === 'ml' ? 'mililitros' : 'gramos'} para ver qué aporta`) : 'No está en el catálogo: sin calcular'}</small>
                  </span>
                  <Campo id={`estimar-${x.clave}`} etiqueta={<>{unidad === 'ml' ? 'Mililitros' : 'Gramos'}<span className="visualmente-oculto"> de {x.que}</span></>} unidad={unidad} valor={x.cuanto} maximo={6} deshabilitado={enviando} error={revisado ? queTieneLaCantidad(x.cuanto, unidad) : null} alCambiar={(v) => cambiar(x.clave, v)} />
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(enviando, () => setVan(van.filter((y) => y.clave !== x.clave)))}>
                    Quitar<span className="visualmente-oculto"> {x.que}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        {van.length > 0 ? (
          <p className="be-estimar__suma" role="status">
            {total ? (
              <>
                <b>{afuera > 0 ? 'Al menos ' : ''}{totalEnUnaLinea(total)}</b>
                {afuera > 0 ? <small>{afuera === 1 ? 'Falta contar uno' : `Falta contar ${afuera}`}, sin cantidad o fuera del catálogo.</small> : null}
              </>
            ) : (
              <small>Con la cantidad de un alimento del catálogo ves cuánto suma.</small>
            )}
          </p>
        ) : null}
        {lleno ? (
          <p className="be-nota">Una estimación lleva hasta {TOPE_DE_ALIMENTOS} alimentos.</p>
        ) : (
          <>
            <Buscar etiqueta="Buscar un alimento" ayuda={van.length > 0 ? 'Sumar otro alimento' : 'Qué había en el plato'} texto={texto} alEscribir={setTexto} referencia={campo} />
            {hallados && 'falla' in hallados ? <Falla texto={hallados.falla} reintentar={() => setVez((v) => v + 1)} /> : null}
            {hallados && 'alimentos' in hallados ? (
              <>
                {hallados.alimentos.length > 0 ? (
                  <ul className="be-alimentos be-alimentos--para-elegir">
                    {hallados.alimentos.slice(0, SE_MUESTRAN).map((a) => (
                      <li key={a.catalogItemId}>
                        <button type="button" onClick={() => sumar(a, a.name)}>
                          <LoQueTrae nombre={conElOtroNombre(a.name, a.matchedAlternativeName)} composicion={a.composition} icono={iconoDelAlimento(a.foodGroup)} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="be-nota">No hay ninguno con «{hallados.texto}».</p>
                )}
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-estimar__a-mano" onClick={() => sumar(null, hallados.texto)}>
                  Sumar «{hallados.texto}» sin calcular
                </button>
              </>
            ) : null}
          </>
        )}
        {error ? <Falla texto={error.texto} alCerrar={() => setError(null)} /> : null}
      </div>
    </Ventana>
  );
}
