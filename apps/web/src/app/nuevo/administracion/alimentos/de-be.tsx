'use client';

/**
 * Un alimento de BE, al costado de la lista: lo que trae, de dónde sale, qué lo usa y su historia.
 * - **Dar de baja no borra:** deja de ofrecerse, y lo que ya lo usa sigue igual. Antes de hacerlo se dice qué pasa.
 * - El que viene de una tabla no cambia sus valores: se crea otro a partir de él.
 */
import { cambioDelAlimentoEnPalabras, COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C, ETIQUETA_DE_PROVEEDOR, NOMBRE_DE_LA_MEDIDA, type AlimentoDeBeAdministrado } from '@be/domain';
import { useState } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia } from '../../../../lib/formato';
import { cadaCuanto, conSuUnidad, loQueTrae, nombreDelGrupo, unidadDe } from '../../alimentos/lectura';
import { LoQueTrae } from '../../alimentos/lo-que-trae';
import { useUnoDeBe } from '../../datos/administracion';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Novedad } from '../../piezas/novedad';
import { Dato, Parte } from '../../piezas/parte';
import { Ventana } from '../../piezas/ventana';
import { DarDeBaja, useDarDeAlta } from '../disponibilidad';
import { useAvisar } from '../marco';
import { BotonQueManda } from '../piezas';
import { ALIMENTOS } from '../secciones';
import { AlimentoNuevo, CorregirAlimento } from './escribir';

const F = C.formulario;

function deDonde(a: AlimentoDeBeAdministrado): string | null {
  const e = a.source.external;
  if (!e) return a.source.citation;
  return e.provider === 'USDA_FDC_SR_LEGACY' ? F.tablaOficial(e.externalId) : e.provider === 'OPEN_FOOD_FACTS' ? F.producto(e.externalId) : ETIQUETA_DE_PROVEEDOR[e.provider];
}

export function DeBeAbierto({ id, alAbrir, alCerrar }: { id: string; alAbrir: (id: string) => void; alCerrar: () => void }) {
  const { lectura, releer } = useUnoDeBe(id);
  const avisar = useAvisar();
  const [encima, setEncima] = useState<'corregir' | 'desde' | 'baja' | null>(null);
  const [quedo, setQuedo] = useState<string | null>(null);
  const a = lectura.tipo === 'lista' ? lectura.valor : null;
  const alta = useDarDeAlta({
    mandar: (token, clave) => apiAdministrativa.disponibilidadDeAlimentoDeBe(token, id, { expectedVersion: a?.version ?? '', decision: 'REINSTATE' }, clave),
    que: [id, a?.version],
    repetido: { codigo: 'NAME_ALREADY_IN_CATALOG', dice: C.errores.nombreRepetidoAlReactivar },
    alQuedar: () => setQuedo(a ? C.hecho.reactivado(a.name) : null),
  });
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return <NoEsta que="ese alimento" puedeSer="que la dirección esté cortada" todos={`${ALIMENTOS}?ver=de-be`} reintentar={null} alCerrar={alCerrar} />;
  const seCorrige = a !== null && (a.editable.name || a.editable.composition || a.editable.details);
  const hecho = (dice: string) => {
    setEncima(null);
    setQuedo(dice);
  };
  return (
    <>
      <Ventana
        titulo={a?.name ?? 'Alimento'}
        bajada={a ? `${C.origen[a.origin]}${a.available ? '' : ` · ${C.dadoDeBaja}`}` : null}
        ancho="cajon"
        queMuestra={id}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          a === null ? null : a.available ? (
            <>
              <button type="button" className="be-boton be-boton--secundario be-admin-corta" aria-haspopup="dialog" onClick={() => setEncima('baja')}>
                {C.baja.dar}
              </button>
              {seCorrige ? (
                <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setEncima('corregir')}>
                  {C.editar}
                </button>
              ) : null}
            </>
          ) : (
            <BotonQueManda dice={C.baja.reactivar} mandandoDice={F.guardando} mandando={alta.mandando} alTocar={alta.dar} />
          )
        }
      >
        <Novedad dice={quedo} />
        {alta.falla ? <Falla texto={alta.falla} /> : null}
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'ese alimento')} reintentar={() => releer(true)} /> : null}
        {lectura.tipo === 'lista' && lectura.sinActualizar ? <Falla texto="No se pudo actualizar: puede haber cambiado." reintentar={() => releer(true)} /> : null}
        {a ? <LoQueSeSabe alimento={a} alCrearDesde={a.available && !a.editable.composition && a.origin !== 'DEMO' ? () => setEncima('desde') : null} /> : lectura.tipo === 'cargando' ? <span className="be-espera be-admin-que-viene" /> : null}
      </Ventana>
      {a && encima === 'corregir' ? <CorregirAlimento alimento={a} alCerrar={() => setEncima(null)} alGuardar={(b) => hecho(C.hecho.guardado(b.name))} /> : null}
      {a && encima === 'desde' ? (
        <AlimentoNuevo
          desde={a}
          alCerrar={() => setEncima(null)}
          alGuardar={(b) => {
            setEncima(null);
            avisar({ texto: `«${b.name}» ya lo ven todos los profesionales de Nutrición.` });
            alAbrir(b.catalogItemId);
          }}
        />
      ) : null}
      {a && encima === 'baja' ? (
        <DarDeBaja
          pregunta={C.baja.pregunta(a.name)}
          quePasa={[C.baja.explicacion, ...(a.equivalentOf ? [C.baja.equivalentes(a.equivalentOf)] : [])]}
          mandar={(motivo, mandar) => {
            const pedido = { expectedVersion: a.version, decision: 'RETIRE' as const, ...(motivo ? { reason: motivo } : {}) };
            return mandar([id, pedido], (token, clave) => apiAdministrativa.disponibilidadDeAlimentoDeBe(token, id, pedido, clave));
          }}
          alCerrar={() => setEncima(null)}
          alQuedar={() => hecho(C.hecho.dadoDeBaja(a.name))}
        />
      ) : null}
    </>
  );
}

function LoQueSeSabe({ alimento: a, alCrearDesde }: { alimento: AlimentoDeBeAdministrado; alCrearDesde: (() => void) | null }) {
  const usos = a.recipeBookUses ?? [];
  const historia = a.history ?? [];
  return (
    <>
      <Parte titulo={cadaCuanto(a.composition).replace(/^c/, 'C')}>
        <LoQueTrae valores={loQueTrae(a)} cantidad={100} unidad={unidadDe(a.composition)} />
        {alCrearDesde ? (
          <div className="be-abierto__acciones">
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={alCrearDesde}>
              Crear uno a partir de este
            </button>
          </div>
        ) : null}
      </Parte>
      <dl className="be-datos be-admin-suelto">
        <Dato nombre="Grupo" valor={a.foodGroup ? nombreDelGrupo(a.foodGroup) : null} falta={C.sinGrupo} />
        <Dato nombre="Fuente" valor={deDonde(a)} />
        <Dato nombre="Medidas caseras" valor={a.householdMeasures.length > 0 ? a.householdMeasures.map((m) => `1 ${NOMBRE_DE_LA_MEDIDA[m.kind].una}: ${conSuUnidad(m.amount, 'grasas').replace(/g$/, unidadDe(a.composition))}`).join(' · ') : null} falta="Ninguna" />
        <Dato nombre={F.alternativos} valor={a.alternativeNames.length > 0 ? a.alternativeNames.map((n) => (n.region ? `${n.name} (${n.region})` : n.name)).join(' · ') : null} falta="Ninguno" />
      </dl>
      <Parte titulo={C.loUsan.titulo} bajada="Lo que ya lo usa conserva la versión que citaba: un cambio acá no lo toca.">
        {a.equivalentOf ? <p>{C.loUsan.equivalenteDe(a.equivalentOf)}</p> : null}
        {usos.length === 0 ? (
          <p className="be-nota">{C.loUsan.ningunaReceta}</p>
        ) : (
          <ul className="be-admin-cargas">
            {usos.map((u) => (
              <li key={u.recipeId}>
                <strong>{u.name}</strong>
                <small>{[u.current ? 'Con la versión de hoy' : 'Con una versión anterior', u.available ? null : 'dada de baja'].filter(Boolean).join(' · ')}</small>
              </li>
            ))}
          </ul>
        )}
      </Parte>
      <Parte titulo={C.historia.titulo}>
        {historia.length === 0 ? (
          <p className="be-nota">{C.historia.vacia}</p>
        ) : (
          <ol className="be-admin-historia">
            {historia.map((h, i) => (
              <li key={`${h.at}-${i}`}>
                <p>{cambioDelAlimentoEnPalabras(h)}</p>
                <p className="be-nota">
                  {dia(h.at)} · {C.historia.quien(h.by)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Parte>
    </>
  );
}
