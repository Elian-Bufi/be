'use client';

/**
 * Las versiones de una plantilla tuya: cuándo se guardó cada una, qué lleva y en cuántos planes se usó. Ninguna se pierde: de
 * cualquiera se puede sacar otra plantilla, y así se vuelve a una anterior sin pisar la de ahora.
 */
import { COPY_PREPARACION_DE_PLANTILLA as PLT } from '@be/domain';
import { useState } from 'react';
import { fecha } from '../../../lib/formato';
import type { AbrirElEditor } from '../datos/las-tuyas';
import { useLasVersiones } from '../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Ventana } from '../piezas/ventana';
import { enSesiones } from './lectura';

export function VentanaDeVersiones({ token, sesionPerdida, editor, templateId, nombre, alCerrar }: { token: string; sesionPerdida: SesionPerdida; editor: AbrirElEditor; templateId: string; nombre: string; alCerrar: () => void }) {
  const { lectura, releer } = useLasVersiones(token, templateId, sesionPerdida);
  const [error, setError] = useState<string | null>(null);
  const abrirDesde = (versionId: string) => {
    setError(null);
    void editor.nueva(versionId, setError);
  };
  return (
    <Ventana titulo="Versiones" bajada={nombre} enviando={editor.abriendo} alCerrar={alCerrar}>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'las versiones de esta plantilla')} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? (
        <div className="be-versiones" role="status">
          <span className="visualmente-oculto">Leyendo las versiones…</span>
          {[0, 1].map((i) => (
            <span key={i} className="be-espera be-versiones__espera" aria-hidden="true" />
          ))}
        </div>
      ) : null}
      {lectura.tipo === 'lista' ? (
        <>
          <ol className="be-versiones" reversed>
            {lectura.valor.map((v, i) => (
              <li key={v.versionId}>
                <div>
                  <h3>
                    {PLT.version(v.versionNumber)}
                    {i === 0 ? <span className="be-sello">Vigente</span> : null}
                  </h3>
                  <p className="be-nota">{[`Guardada el ${fecha(v.createdAt)}`, enSesiones(v.sessionCount), v.copiedLoads ? 'con cargas de referencia' : 'sin cargas', PLT.planesCreados(v.plansCreated)].join(' · ')}</p>
                </div>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(editor.abriendo, () => abrirDesde(v.versionId))}>
                  Crear otra desde esta<span className="visualmente-oculto">: {PLT.version(v.versionNumber)}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="be-nota">{PLT.planesCreadosAyuda}</p>
        </>
      ) : null}
    </Ventana>
  );
}
