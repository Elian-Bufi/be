'use client';

/**
 * Conectar un asistente: las claves con las que un asistente como Claude busca en el catálogo y en tus plantillas (DL-262).
 * - **La clave se ve una sola vez,** recién creada. Vive en esta ventana y se va con ella: cerrar sin copiarla pregunta antes.
 * - Quitar una se confirma en su renglón: el asistente que la usa deja de entrar enseguida.
 */
import { COPY_CONEXIONES as C, LARGO_DEL_NOMBRE_DE_LA_CLAVE, MAXIMO_DE_CLAVES_DE_CONEXION, type ClaveDeConexion } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Icono } from '../../../components/icono';
import { dia } from '../../../lib/formato';
import { crearLaClave, quitarLaClave, useTusClaves } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Campo, Casilla } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Listo, Ventana } from '../piezas/ventana';
import { Copiar } from './copiar';
import { VolverAEntrar } from './volver-a-entrar';

const SIN_COPIARLA = {
  preguntaAlCerrar: '¿Cerrar sin copiar la clave?',
  explicacionAlCerrar: 'No se vuelve a mostrar. Si la perdés, la quitás y creás otra.',
  seguirEditando: 'Volver',
  cerrarSinGuardar: 'Cerrar igual',
} as const;

export function ConectarUnAsistente({ token, sesionPerdida, alVolverAEntrar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alVolverAEntrar: () => void; alCerrar: () => void }) {
  const id = useId();
  const { lectura, releer } = useTusClaves(token, sesionPerdida);
  const [creando, setCreando] = useState(false);
  const [secreto, setSecreto] = useState<string | null>(null);
  const [copiada, setCopiada] = useState(false);
  const [nombre, setNombre] = useState('');
  const [guarda, setGuarda] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [hayQueEntrar, setHayQueEntrar] = useState(false);
  const [aQuitar, setAQuitar] = useState<string | null>(null);
  const [novedad, setNovedad] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const { guardando, guardar } = useGuardar();
  const claves = lectura.tipo === 'lista' ? lectura.valor : [];
  const llena = claves.filter((c) => c.state === 'ACTIVE').length >= MAXIMO_DE_CLAVES_DE_CONEXION;

  const alPrincipio = () => {
    setCreando(false);
    setSecreto(null);
    setCopiada(false);
    setNombre('');
    setGuarda(false);
    setError(null);
  };
  const crear = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setFalla(null);
    if (!nombre.trim()) {
      setError(C.nombreFalta);
      return campo.current?.focus();
    }
    const r = await guardar(() => crearLaClave(token, sesionPerdida, nombre.trim(), guarda));
    if (!r) return;
    if ('volverAEntrar' in r) return setHayQueEntrar(true);
    if ('noSePudo' in r) {
      setFalla(r.noSePudo);
      // Puede haber quedado creada sin que nadie la viera: se vuelve a la lista, donde se la puede quitar.
      if (r.enDuda) {
        alPrincipio();
        releer(true);
      }
      return;
    }
    setSecreto(r.secreto);
    releer(true);
  };
  const quitar = async (clave: ClaveDeConexion) => {
    setFalla(null);
    setNovedad(null);
    const r = await guardar(() => quitarLaClave(token, sesionPerdida, clave.keyId));
    if (!r) return;
    if ('noSePudo' in r) return setFalla(r.noSePudo);
    setAQuitar(null);
    setNovedad(C.quitada);
  };

  return (
    <Ventana
      titulo={secreto ? C.creadaTitulo : creando ? C.crear : C.titulo}
      bajada={secreto || creando ? null : C.queEs}
      ancho="chica"
      enviando={guardando}
      sinGuardar={secreto && !copiada ? 'la clave, que no se vuelve a mostrar' : creando && !secreto && nombre.trim() ? 'la clave nueva' : null}
      alPerderlo={secreto ? SIN_COPIARLA : undefined}
      queMuestra={secreto ? 'secreto' : hayQueEntrar ? 'entrar' : creando ? 'crear' : 'claves'}
      alCerrar={alCerrar}
      pie={
        secreto ? (
          <button type="button" className="be-boton be-boton--secundario" onClick={alPrincipio}>
            {C.yaLaGuarde}
          </button>
        ) : creando ? (
          <>
            <Cancelar />
            {hayQueEntrar ? null : (
              <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
                {guardando ? C.creando : C.confirmarCrear}
              </button>
            )}
          </>
        ) : (
          <Listo />
        )
      }
    >
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      <Novedad dice={novedad} />
      {secreto ? (
        <div className="be-formulario">
          <p>{C.creadaTexto}</p>
          <code className="be-cuenta2__codigo">{secreto}</code>
          <Copiar texto={secreto} dice={C.copiar} alCopiar={() => setCopiada(true)} />
        </div>
      ) : hayQueEntrar ? (
        <VolverAEntrar para="crear una clave" alTocar={alVolverAEntrar} />
      ) : creando ? (
        <form id={id} className="be-formulario" onSubmit={(e) => void crear(e)} noValidate>
          <Campo
            etiqueta={C.nombre}
            ayuda={C.nombrePista}
            error={error}
            valor={nombre}
            alCambiar={(v) => {
              setNombre(v);
              setError(null);
            }}
            maximo={LARGO_DEL_NOMBRE_DE_LA_CLAVE}
            referencia={campo}
            deshabilitado={guardando}
          />
          <Casilla marcada={guarda} alCambiar={setGuarda} detalle={C.puedeGuardarPista} deshabilitada={guardando}>
            {C.puedeGuardar}
          </Casilla>
        </form>
      ) : (
        <>
          <p>{C.queNo}</p>
          {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, C.cargando)} reintentar={releer} /> : null}
          {lectura.tipo === 'cargando' ? <span className="be-cuenta2__lugar be-espera" /> : null}
          {claves.length > 0 ? (
            <ul className="be-cuenta2__renglones be-cuenta2__claves">
              {claves.map((c) => (
                <li key={c.keyId}>
                  <p>
                    {aQuitar === c.keyId ? C.quitarPregunta(c.name) : c.name}
                    {aQuitar === c.keyId ? null : (
                      <small>
                        {[c.canSave ? C.consultaYGuarda : C.soloConsulta, C.termina(c.ending).toLowerCase(), c.state === 'EXPIRED' ? C.vencioEl(dia(c.expiresAt)).toLowerCase() : C.venceEl(dia(c.expiresAt)).toLowerCase(), c.lastUsedAt ? C.usadaEl(dia(c.lastUsedAt)).toLowerCase() : C.sinUsar.toLowerCase()].join(' · ')}
                      </small>
                    )}
                  </p>
                  {aQuitar === c.keyId ? (
                    <span className="be-cuenta2__pregunta">
                      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(guardando, () => setAQuitar(null))}>
                        Dejarla
                      </button>
                      <button type="button" className="be-boton be-boton--compacto" {...siNoEspera(guardando, () => void quitar(c))}>
                        {guardando ? C.quitando : C.quitar}
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(guardando, () => setAQuitar(c.keyId))}>
                      {C.quitar}
                      <span className="visualmente-oculto"> «{c.name}»</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {lectura.tipo === 'lista' ? (
            <div className="be-cuenta2__crear">
              {llena ? (
                <p>{C.maximo}</p>
              ) : (
                <button
                  type="button"
                  className="be-boton"
                  onClick={() => {
                    setNovedad(null);
                    setFalla(null);
                    setCreando(true);
                  }}
                >
                  <Icono nombre="mas" tamano={18} />
                  {C.crear}
                </button>
              )}
              <p className="be-nota">{C.cuandoDejan}</p>
            </div>
          ) : null}
        </>
      )}
    </Ventana>
  );
}
