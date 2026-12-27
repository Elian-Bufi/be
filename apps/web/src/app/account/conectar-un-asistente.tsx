'use client';

/**
 * DL-262 · «Conectar un asistente», en la cuenta de un profesional: crear, ver y quitar sus claves de conexión.
 * - **La clave se ve una sola vez,** recién creada. Vive en la memoria de esta pantalla hasta que se toca «Ya la guardé».
 * - **Crear pide una entrada reciente** (API-CNX-02): si no lo es, lo dice y lleva a entrar otra vez.
 * - **Si la respuesta no llega,** la clave pudo haberse creado sin que nadie la viera: se dice, y se quita desde la lista.
 * - **Quitar se confirma,** porque el asistente que la usa deja de entrar enseguida.
 */
import { COPY, COPY_CONEXIONES as C, LARGO_DEL_NOMBRE_DE_LA_CLAVE, type ClaveDeConexion } from '@be/domain';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { Cargando, ErrorConReintento } from '../../components/estados';
import { Aviso, Campo } from '../../components/formulario';
import { Icono } from '../../components/icono';
import { api } from '../../lib/api';
import { dia } from '../../lib/formato';
import { useSesionPerdida } from '../../lib/sesion-requerida';

type Paso = { readonly tipo: 'lista' } | { readonly tipo: 'crear' } | { readonly tipo: 'creada'; readonly secreto: string } | { readonly tipo: 'quitar'; readonly clave: ClaveDeConexion };
type Mensaje = { readonly tipo: 'exito' | 'error'; readonly texto: string; readonly volverAEntrar?: boolean };

export function ConectarUnAsistente({ token, alReautenticar }: { token: string; alReautenticar: () => void }) {
  const id = useId();
  const { sesionPerdida } = useSesionPerdida(usePathname() ?? '/account');
  const [claves, setClaves] = useState<readonly ClaveDeConexion[] | 'falla' | null>(null);
  const [paso, setPaso] = useState<Paso>({ tipo: 'lista' });
  const [nombre, setNombre] = useState('');
  const [faltaElNombre, setFaltaElNombre] = useState(false);
  const [puedeGuardar, setPuedeGuardar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [copiada, setCopiada] = useState<'no' | 'si' | 'falla'>('no');

  const leer = useCallback(async () => {
    const r = await api.clavesDeConexion(token);
    if (!r.ok && sesionPerdida(r)) return;
    setClaves(r.ok ? r.datos.data : 'falla');
  }, [token, sesionPerdida]);
  useEffect(() => {
    void leer();
  }, [leer]);

  const ir = (a: Paso) => {
    setMensaje(null);
    setPaso(a);
  };

  async function crear(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setMensaje(null);
    if (!nombre.trim()) return setFaltaElNombre(true);
    setEnviando(true);
    const r = await api.crearClaveDeConexion(token, { name: nombre.trim(), canSave: puedeGuardar });
    setEnviando(false);
    if (r.ok) {
      setNombre('');
      setPuedeGuardar(false);
      setCopiada('no');
      setPaso({ tipo: 'creada', secreto: r.datos.data.secret });
      return void leer();
    }
    if (r.tipo !== 'API') {
      setPaso({ tipo: 'lista' });
      setMensaje({ tipo: 'error', texto: C.quedoEnDuda });
      return void leer();
    }
    if (sesionPerdida(r)) return;
    if (r.codigo === 'STEP_UP_REQUIRED') return setMensaje({ tipo: 'error', texto: C.entradaReciente, volverAEntrar: true });
    setMensaje({ tipo: 'error', texto: r.issues.some((i) => i.code === 'TOO_MANY_CONNECTION_KEYS') ? C.maximo : COPY.noDisponible });
  }

  async function quitar(clave: ClaveDeConexion) {
    if (enviando) return;
    setEnviando(true);
    setMensaje(null);
    const r = await api.quitarClaveDeConexion(token, clave.keyId);
    setEnviando(false);
    if (r.ok) {
      setClaves(r.datos.data);
      setPaso({ tipo: 'lista' });
      return setMensaje({ tipo: 'exito', texto: C.quitada });
    }
    if (sesionPerdida(r)) return;
    setMensaje({ tipo: 'error', texto: r.tipo === 'API' ? COPY.noDisponible : COPY.resultadoIncierto });
  }

  async function copiar(secreto: string) {
    try {
      await navigator.clipboard.writeText(secreto);
      setCopiada('si');
    } catch {
      setCopiada('falla');
    }
  }

  const cuando = (c: ClaveDeConexion): string => (c.state === 'EXPIRED' ? C.vencioEl(dia(c.expiresAt)) : C.venceEl(dia(c.expiresAt)));

  return (
    <section className="seccion" aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>{C.titulo}</h3>
      <p>{C.queEs}</p>
      <p className="nota">{C.queNo}</p>
      {mensaje ? (
        <Aviso tipo={mensaje.tipo} enfocar>
          <p>{mensaje.texto}</p>
          {mensaje.volverAEntrar ? (
            <div className="acciones">
              <button type="button" className="boton boton--secundario" onClick={alReautenticar}>
                {C.volverAEntrar}
              </button>
            </div>
          ) : null}
        </Aviso>
      ) : null}

      {paso.tipo === 'creada' ? (
        <Aviso tipo="info" enfocar>
          <p className="aviso__titulo">{C.creadaTitulo}</p>
          <p>{C.creadaTexto}</p>
          <p>
            <code className="identificador" data-clave-de-conexion>
              {paso.secreto}
            </code>
          </p>
          <div className="acciones">
            <button type="button" className="boton boton--primario" onClick={() => void copiar(paso.secreto)}>
              {C.copiar}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => ir({ tipo: 'lista' })}>
              {C.yaLaGuarde}
            </button>
          </div>
          <p role="status" className="nota">
            {copiada === 'si' ? C.copiada : copiada === 'falla' ? C.noSeCopio : ''}
          </p>
        </Aviso>
      ) : null}

      {claves === null ? <Cargando forma="renglones" filas={1} que={C.cargando} /> : null}
      {claves === 'falla' ? (
        <ErrorConReintento
          mensaje={C.sinLeer}
          onReintentar={() => {
            setClaves(null);
            void leer();
          }}
        />
      ) : null}
      {claves && claves !== 'falla' ? (
        <>
          {claves.length === 0 && paso.tipo === 'lista' ? <p className="nota">{C.ninguna}</p> : null}
          {claves.length > 0 ? (
            <ul className="claves-de-conexion">
              {claves.map((c) => (
                <li key={c.keyId}>
                  <p>
                    <strong>{c.name}</strong> · {C.termina(c.ending)}
                  </p>
                  <p className="nota">
                    {c.canSave ? C.consultaYGuarda : C.soloConsulta} · {cuando(c)} · {c.lastUsedAt ? C.usadaEl(dia(c.lastUsedAt)) : C.sinUsar}
                  </p>
                  {paso.tipo === 'lista' ? (
                    <div className="acciones">
                      <button type="button" className="boton boton--secundario" aria-label={`${C.quitar}: ${c.name}`} onClick={() => ir({ tipo: 'quitar', clave: c })}>
                        {C.quitar}
                      </button>
                    </div>
                  ) : null}
                  {paso.tipo === 'quitar' && paso.clave.keyId === c.keyId ? (
                    <div className="formulario" role="group" aria-label={`${C.quitar}: ${c.name}`}>
                      <p>{C.quitarPregunta(c.name)}</p>
                      <div className="acciones">
                        <button type="button" className="boton boton--peligro" autoFocus onClick={() => void quitar(c)} disabled={enviando} aria-busy={enviando}>
                          {enviando ? C.quitando : C.confirmarQuitar}
                        </button>
                        <button type="button" className="boton boton--secundario" onClick={() => ir({ tipo: 'lista' })} disabled={enviando}>
                          {COPY.cancelar}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {paso.tipo === 'lista' ? (
            <div className="acciones">
              <button type="button" className="boton boton--secundario" onClick={() => ir({ tipo: 'crear' })}>
                {C.crear}
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {paso.tipo === 'crear' ? (
        <form className="formulario" onSubmit={(e) => void crear(e)} noValidate>
          <Campo
            id={`${id}-nombre`}
            etiqueta={C.nombre}
            ayuda={C.nombrePista}
            error={faltaElNombre ? C.nombreFalta : null}
            value={nombre}
            maxLength={LARGO_DEL_NOMBRE_DE_LA_CLAVE}
            autoComplete="off"
            autoFocus
            onChange={(e) => {
              setNombre(e.target.value);
              setFaltaElNombre(false);
            }}
          />
          <label className={`casilla-grande${puedeGuardar ? ' casilla-grande--marcada' : ''}`}>
            <input type="checkbox" checked={puedeGuardar} onChange={(e) => setPuedeGuardar(e.target.checked)} />
            <span className="casilla-grande__icono">
              <Icono nombre="guardar" tamano={24} />
            </span>
            <span className="casilla-grande__texto">
              <span className="casilla-grande__nombre">{C.puedeGuardar}</span>
              <span className="casilla-grande__ayuda">{C.puedeGuardarPista}</span>
            </span>
          </label>
          <div className="acciones">
            <button type="submit" className="boton boton--primario" disabled={enviando} aria-busy={enviando}>
              {enviando ? C.creando : C.confirmarCrear}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => ir({ tipo: 'lista' })} disabled={enviando}>
              {C.volver}
            </button>
          </div>
        </form>
      ) : null}
      <p className="nota">{C.cuandoDejan}</p>
    </section>
  );
}
