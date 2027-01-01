'use client';

/**
 * Una máquina: su código, cómo se llama, dónde está y qué se hace en ella. El código no cambia nunca, aunque cambie todo lo demás: el que
 * está pegado sigue sirviendo.
 */
import { codigoALaVista, enlaceDeLaMaquina, RUTA_DE_LA_MAQUINA, seLeeEnLaMaquina, TOPES_DE_LAS_MAQUINAS, type CambiarMaquinaRequest, type EjercicioEncontrado, type Gimnasio, type Maquina } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { CodigoQr } from '../../../components/codigo-qr';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { SIN_CONTAR } from '../../abrir/maquina/lectura';
import { useLoQueNoSePudo } from '../datos/guardar';
import { useCambiarGimnasios } from '../datos/maquinas';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';
import { CatalogoParaMarcar } from '../plantillas/habituales/agregar';
import { GrabarEtiqueta } from './etiqueta';
import { cuantoSeAbrio, loQueCambio, sePuedePoner } from './lectura';
import { rutaDelSalon } from './salon/reglas';

export function UnaMaquina({ token, sesionPerdida, gimnasio, maquina, desdeElSalon = false, alCerrar, alQuedar }: { token: string; sesionPerdida: SesionPerdida; gimnasio: Gimnasio; maquina: Maquina; /** Ya se la está viendo ahí. */ desdeElSalon?: boolean; alCerrar: (enDuda: boolean) => void; alQuedar: (dice: string) => void }) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState(maquina.name);
  const [lugar, setLugar] = useState(maquina.spot ?? '');
  const [ejercicios, setEjercicios] = useState(maquina.exercises);
  const [eligiendo, setEligiendo] = useState(false);
  const [falta, setFalta] = useState<'nombre' | 'lugar' | 'ejercicios' | null>(null);
  // Contra lo que había al abrir la ventana: si mientras tanto alguien cambió otra cosa, acá no se lo pisa.
  const [antes] = useState(maquina);
  /** Lo último que se mandó: con la duda en pie se reintenta eso, y no otra cosa. */
  const ultimo = useRef<{ readonly como: CambiarMaquinaRequest; readonly dice: string } | null>(null);
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);
  const { guardando, cambiar } = useCambiarGimnasios(token, sesionPerdida);
  const { falla, enDuda, anotar, decir, ocultar, aclarar } = useLoQueNoSePudo();
  const marcadas = useMemo(() => new Set(ejercicios.map((e) => e.exerciseId)), [ejercicios]);
  const quieto = guardando || enDuda;
  const enUso = maquina.state === 'ACTIVE';
  const enlace = enlaceDeLaMaquina(window.location.origin, maquina.code);
  const cambio = loQueCambio(antes, { nombre, lugar, ejercicios });

  const mandar = async (como: CambiarMaquinaRequest, dice: string) => {
    if (guardando) return;
    ocultar();
    ultimo.current = { como, dice };
    const r = await cambiar(gimnasio.gymId, maquina.machineId, como);
    if (!r) return;
    if ('noSePudo' in r) return anotar(r);
    aclarar();
    // Sacarla de uso no guarda lo que estaba a medio escribir, y tampoco lo tira.
    if (cambio && como.state) return;
    alQuedar(dice);
  };
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (enDuda && ultimo.current) return void mandar(ultimo.current.como, ultimo.current.dice);
    if (!cambio) return alCerrar(false);
    if (cambio.name !== undefined && !seLeeEnLaMaquina(cambio.name)) {
      setFalta('nombre');
      return campo.current?.focus();
    }
    if (cambio.spot && !seLeeEnLaMaquina(cambio.spot)) return setFalta('lugar');
    if (ejercicios.length === 0) return setFalta('ejercicios');
    void mandar(cambio, `Guardaste «${nombre.trim()}».`);
  };
  const tocar = (e: Pick<EjercicioEncontrado, 'exerciseId' | 'name'>) => {
    if (quieto) return;
    setFalta(null);
    if (marcadas.has(e.exerciseId)) return setEjercicios(ejercicios.filter((x) => x.exerciseId !== e.exerciseId));
    if (ejercicios.length >= TOPES_DE_LAS_MAQUINAS.ejercicios) return decir(`En una máquina entran hasta ${TOPES_DE_LAS_MAQUINAS.ejercicios} ejercicios.`);
    ocultar();
    setEjercicios([...ejercicios, { exerciseId: e.exerciseId, name: e.name }]);
  };
  const copiar = () =>
    navigator.clipboard.writeText(enlace).then(
      () => setCopiado('si'),
      () => setCopiado('no'),
    );

  return (
    <Ventana
      titulo={maquina.name}
      bajada={enUso ? cuantoSeAbrio(maquina.openings.last30Days) : 'Fuera de uso: su código no abre.'}
      ancho="grande"
      enviando={guardando}
      sinGuardar={cambio || enDuda ? 'lo que cambiaste' : null}
      enDuda={enDuda}
      alCerrar={() => alCerrar(enDuda)}
      pie={
        <>
          <button
            type="button"
            className="be-boton be-boton--secundario be-maquina-abierta__estado"
            aria-disabled={quieto || undefined}
            onClick={() => (quieto ? undefined : void mandar({ state: enUso ? 'RETIRED' : 'ACTIVE' }, enUso ? `«${maquina.name}» quedó fuera de uso.` : `«${maquina.name}» está de nuevo en uso.`))}
          >
            {enUso ? 'Sacar de uso' : 'Volver a ponerla'}
          </button>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : enDuda ? 'Reintentar' : 'Guardar'}
          </button>
        </>
      }
    >
      <div className="be-maquina-abierta">
        <figure className="be-maquina-abierta__codigo">
          <CodigoQr texto={enlace} etiqueta={`Código QR de ${maquina.name}`} tamano={184} />
          <figcaption translate="no">{codigoALaVista(maquina.code)}</figcaption>
          {enUso && !desdeElSalon ? (
            <Enlace className="be-boton be-boton--secundario be-boton--compacto" href={rutaDelSalon(gimnasio.gymId, maquina.machineId)}>
              <Icono nombre="ver" tamano={15} />
              Verla en el salón
            </Enlace>
          ) : null}
          {enUso ? (
            <a className="be-boton be-boton--secundario be-boton--compacto" href={`${RUTA_DE_LA_MAQUINA}?c=${maquina.code}&${SIN_CONTAR}=1`} target="_blank" rel="noopener">
              Ver lo que se abre
              <Icono nombre="abrir" tamano={15} />
            </a>
          ) : null}
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => void copiar()}>
            <Icono nombre={copiado === 'si' ? 'tilde' : 'duplicar'} tamano={15} />
            Copiar la dirección
          </button>
          <p className="be-nota" role="status">
            {copiado === 'si' ? 'Copiada.' : copiado === 'no' ? 'El navegador no dejó copiarla.' : 'Es la que se graba en una etiqueta NFC.'}
          </p>
          {enUso ? <GrabarEtiqueta enlace={enlace} /> : null}
        </figure>
        <form id={id} className="be-formulario" onSubmit={guardar} noValidate>
          {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
          <Campo
            etiqueta="Nombre"
            valor={nombre}
            alCambiar={(v) => {
              setNombre(v);
              setFalta(null);
            }}
            maximo={TOPES_DE_LAS_MAQUINAS.nombre}
            error={falta === 'nombre' ? 'Escribí cómo se llama, con letras o números.' : null}
            referencia={campo}
            deshabilitado={quieto}
          />
          <Campo etiqueta="Número o lugar" opcional ayuda="Como se la encuentra en el salón: «12», «Al lado de las poleas»." valor={lugar} alCambiar={(v) => { setLugar(v); setFalta(null); }} maximo={TOPES_DE_LAS_MAQUINAS.lugar} error={falta === 'lugar' ? 'Usá letras o números.' : null} deshabilitado={quieto} />
          <div className="be-maquina-abierta__ejercicios">
            <h3>Qué se hace en ella</h3>
            {falta === 'ejercicios' ? <Falla texto="Dejá al menos un ejercicio." /> : null}
            <ul>
              {ejercicios.map((e) => (
                <li key={e.exerciseId}>
                  <span>{e.name}</span>
                  <button type="button" className="be-redondo" aria-label={`Sacar «${e.name}»`} aria-disabled={quieto || undefined} onClick={() => tocar(e)}>
                    <Icono nombre="cerrar" tamano={15} />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={eligiendo} onClick={() => setEligiendo(!eligiendo)}>
              <Icono nombre={eligiendo ? 'arriba' : 'mas'} tamano={15} />
              {eligiendo ? 'Cerrar el catálogo' : 'Sumar un ejercicio'}
            </button>
          </div>
        </form>
      </div>
      {eligiendo ? <Elegir token={token} sesionPerdida={sesionPerdida} marcadas={marcadas} alTocar={tocar} /> : null}
    </Ventana>
  );
}

function Elegir({ token, sesionPerdida, marcadas, alTocar }: { token: string; sesionPerdida: SesionPerdida; marcadas: ReadonlySet<string>; alTocar: (e: EjercicioEncontrado) => void }) {
  const campo = useRef<HTMLInputElement>(null);
  return (
    <div className="be-maquina-abierta__catalogo">
      <CatalogoParaMarcar token={token} sesionPerdida={sesionPerdida} campo={campo} marcadas={marcadas} alTocar={alTocar} cuales={sePuedePoner} />
    </div>
  );
}
