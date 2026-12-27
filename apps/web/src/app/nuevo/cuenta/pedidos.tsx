'use client';

/** Pedir algo sobre tus datos (saber cuáles hay, corregir uno, suprimirlos) y lo que se respondió. */
import { COPY_DERECHOS as D, TIPOS_DE_PEDIDO_DE_DERECHO, type PedidoDeDerecho, type TipoDePedidoDeDerecho } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { dia, diaCivil } from '../../../lib/formato';
import { pedirSobreTusDatos, useTusPedidos } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { textoDelPorQue } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { Elegir } from './elegir';

const LARGO_DE_LA_NOTA = 1000;

export function PedirSobreTusDatos({ token, sesionPerdida, alMandar, alCerrarLaCuenta, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alMandar: (aviso: string) => void; alCerrarLaCuenta: () => void; alCerrar: () => void }) {
  const id = useId();
  const [tipo, setTipo] = useState<TipoDePedidoDeDerecho | null>(null);
  const [nota, setNota] = useState('');
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const { guardando, guardar } = useGuardar();

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!tipo) return setFalta(true);
    setFalla(null);
    const r = await guardar(() => pedirSobreTusDatos(token, sesionPerdida, tipo, nota));
    if (!r) return;
    if ('campo' in r) return setError(r.campo);
    if ('noSePudo' in r) return setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
    alMandar(D.pedir.enviado(diaCivil(r.deadline)));
  };

  return (
    <Ventana
      titulo={D.pedir.titulo}
      bajada="Lo responde Administración, dentro del plazo de la ley."
      ancho="chica"
      enviando={guardando}
      sinGuardar={tipo || nota.trim() ? 'tu pedido' : null}
      enDuda={falla?.enDuda ?? false}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? D.pedir.enviando : D.pedir.enviar}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        {falla ? <Falla texto={falla.texto} alCerrar={() => setFalla(null)} /> : null}
        <Elegir
          titulo={D.pedir.tipo}
          opciones={TIPOS_DE_PEDIDO_DE_DERECHO.map((t) => ({ valor: t, texto: D.pedir.tipos[t] }))}
          elegida={tipo}
          alElegir={(t) => {
            setTipo(t);
            setFalta(false);
          }}
          error={falta ? 'Elegí qué querés pedir.' : null}
          quieto={guardando}
        />
        {tipo === 'SUPPRESSION' ? (
          <div className="be-aparte">
            <p>{D.pedir.supresionAyuda}</p>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(guardando, alCerrarLaCuenta)}>
              Cerrar mi cuenta
            </button>
          </div>
        ) : null}
        <Campo
          etiqueta="Contanos qué necesitás"
          opcional
          ayuda={tipo === 'RECTIFICATION' ? 'Qué dato está mal y cuál es el correcto.' : null}
          error={error}
          valor={nota}
          alCambiar={(v) => {
            setNota(v);
            setError(null);
          }}
          maximo={LARGO_DE_LA_NOTA}
          renglones={3}
          deshabilitado={guardando}
        />
        <p className="be-nota">{D.plazos}</p>
      </form>
    </Ventana>
  );
}

export function TusPedidos({ token, sesionPerdida, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alCerrar: () => void }) {
  const { lectura, releer } = useTusPedidos(token, sesionPerdida);
  return (
    <Ventana titulo={D.pedidos.titulo} bajada="Sobre tus datos, el último primero." ancho="cajon" enLaDireccion alCerrar={alCerrar}>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tus pedidos')} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-cuenta2__lugar be-espera" /> : null}
      {lectura.tipo === 'lista' && lectura.valor.length === 0 ? <p className="be-vacio">{D.pedidos.vacio}</p> : null}
      {lectura.tipo === 'lista' ? (
        <ul className="be-cuenta2__historia">
          {lectura.valor.map((p) => (
            <UnPedido key={p.requestId} pedido={p} />
          ))}
        </ul>
      ) : null}
    </Ventana>
  );
}

function UnPedido({ pedido: p }: { pedido: PedidoDeDerecho }) {
  return (
    <li>
      <h3>{D.pedir.tipos[p.type]}</h3>
      <p className="be-nota">
        {[D.pedidos.estado[p.state], `lo mandaste el ${dia(p.createdAt)}`, p.state === 'RECEIVED' ? `se responde a más tardar el ${diaCivil(p.deadline)}` : p.resolvedAt ? `se respondió el ${dia(p.resolvedAt)}` : null].filter(Boolean).join(' · ')}
      </p>
      {p.note ? <p className="be-cuenta2__escrito">{p.note}</p> : null}
      {p.response ? (
        <blockquote>
          <span>{D.pedidos.respuesta}</span>
          {p.response}
        </blockquote>
      ) : null}
    </li>
  );
}
