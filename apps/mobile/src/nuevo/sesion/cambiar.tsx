/**
 * «Cambiar»: el ejercicio que se hizo en lugar del planificado. Antes de buscar, ofrece los que trabajan el mismo músculo
 * principal. Con series ya registradas, pregunta adentro de la hoja antes de reasignarlas. Las reglas son las de siempre
 * (`sustitucion-de-ejercicio.ts`); no es una equivalencia de carga ni una recomendación.
 */
import { nombreConAlternativo, type EjercicioEncontrado } from '@be/domain';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { SesionParaDibujar } from '../../dibujo-de-la-sesion';
import { useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { estadoParaElLector } from '../../para-el-lector';
import { zonaPrincipalDe } from '../../pantallas/sustituir-ejercicio';
import { recordarEjercicioDeLaVersion, sustitutosPosibles, textoDeLaConfirmacion, TEXTOS_DE_LA_SUSTITUCION, type EjercicioNombrado } from '../../sustitucion-de-ejercicio';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { FotoEnElEscenario } from './foto';
import { musculosDe } from './musculos';

export function HojaDeCambiar({ s, alCerrar }: { readonly s: SesionParaDibujar; readonly alCerrar: () => void }) {
  const t = TEXTOS_DE_LA_SUSTITUCION;
  const visible = s.hoja?.tipo === 'sustituir';
  const { sustitucion, token, sesionPerdida, ocupado } = s;
  const buscar = s.hacer.buscarEjercicios;
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<readonly EjercicioEncontrado[] | null>(null);
  const [fallo, setFallo] = useState<'sin-conexion' | 'otro' | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [sugeridos, setSugeridos] = useState<readonly EjercicioEncontrado[] | null>(null);
  const [porConfirmar, setPorConfirmar] = useState<{ readonly elegido: EjercicioNombrado; readonly texto: string } | null>(null);
  // Cada vez que se abre empieza de cero; mientras está abierta, un fallo no borra lo escrito.
  useEffect(() => {
    if (visible) return;
    setTexto('');
    setResultados(null);
    setFallo(null);
    setSugeridos(null);
    setPorConfirmar(null);
  }, [visible]);
  const delPlanificado = useFichasDeEjercicios(token, [sustitucion.ejercicioDelPlanificado], sesionPerdida, visible);
  const zona = delPlanificado.tipo === 'listas' ? zonaPrincipalDe(delPlanificado.fichas.get(sustitucion.ejercicioDelPlanificado)?.muscleZones) : null;
  useEffect(() => {
    if (!visible || zona === null) return;
    let vigente = true;
    void buscar('', zona).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setSugeridos(r.ok ? r.datos.data : []);
    });
    return () => {
      vigente = false;
    };
    // `buscar` y `sesionPerdida` llegan nuevas en cada dibujo: se pide una vez por apertura y por zona.
  }, [visible, zona]);
  const encontrados = sustitutosPosibles(sustitucion, resultados ?? sugeridos ?? []);
  const fichas = useFichasDeEjercicios(token, [...new Set(encontrados.map((e) => e.exerciseId))].slice(0, 50), sesionPerdida, visible && encontrados.length > 0);

  async function hacerLaBusqueda() {
    if (buscando) return;
    setBuscando(true);
    const r = await buscar(texto.trim());
    setBuscando(false);
    if (sesionPerdida(r)) return;
    setFallo(r.ok ? null : r.tipo === 'RED' ? 'sin-conexion' : 'otro');
    setResultados(r.ok ? r.datos.data : null);
  }
  function elegir(elegido: EjercicioNombrado) {
    const pregunta = textoDeLaConfirmacion(sustitucion, elegido);
    if (pregunta) setPorConfirmar({ elegido, texto: pregunta });
    else s.hacer.sustituir(s.prescripcion, elegido);
  }

  const noSePudo = s.falloDeSustitucion ? (
    <Texto clase="nota" color="error" accessibilityRole="alert">
      {s.falloDeSustitucion}
    </Texto>
  ) : null;

  if (porConfirmar) {
    return (
      <Hoja visible={visible} titulo="Cambiar el ejercicio" nota={porConfirmar.texto} alCerrar={ocupado ? () => undefined : alCerrar}>
        {noSePudo}
        <Boton texto="Sí, cambiarlo" tipo="principal" ocupado={ocupado} alTocar={() => s.hacer.sustituir(s.prescripcion, porConfirmar.elegido)} />
        <Boton texto={t.cancelar} deshabilitado={ocupado} alTocar={() => setPorConfirmar(null)} />
      </Hoja>
    );
  }
  const { planificado, ejecutado, registradas } = sustitucion;
  return (
    <Hoja visible={visible} titulo="Cambiar el ejercicio" nota={`En el plan: ${planificado.nombre}. Vale para todas sus series de hoy; el plan no cambia.`} alCerrar={ocupado ? () => undefined : alCerrar}>
      {/* El campo va arriba: con el teclado abierto se ve lo que se escribe. */}
      <Campo etiqueta={t.campo} value={texto} onChangeText={setTexto} autoCorrect={false} returnKeyType="search" onSubmitEditing={() => void hacerLaBusqueda()} />
      <Boton texto={t.buscar} icono="buscar" ocupado={buscando} deshabilitado={ocupado} alTocar={() => void hacerLaBusqueda()} />
      {registradas > 0 ? (
        <Texto clase="nota" color="tenue">
          {t.yaRegistradas(registradas)}
        </Texto>
      ) : null}
      {ejecutado ? <Boton texto={t.volverAlPlanificado(planificado.nombre)} icono="volver" deshabilitado={ocupado} alTocar={() => elegir(planificado)} /> : null}
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo === 'sin-conexion' ? t.sinConexionAlBuscar : t.noSePudoBuscar}
        </Texto>
      ) : null}
      {noSePudo}
      {resultados && encontrados.length === 0 ? (
        <Texto clase="nota" color="tenue">
          {t.sinResultados}
        </Texto>
      ) : null}
      {!resultados && encontrados.length > 0 ? (
        <Texto clase="notaFuerte" color="tenue" accessibilityRole="header">
          {t.sugeridos}
        </Texto>
      ) : null}
      <View>
        {encontrados.map((e) => {
          const ficha = fichas.tipo === 'listas' ? fichas.fichas.get(e.exerciseId) : undefined;
          const nombre = nombreConAlternativo(e.name, e.matchedAlternativeName);
          const musculos = musculosDe(ficha);
          return (
            <Pressable
              key={e.versionId}
              accessibilityRole="button"
              accessibilityLabel={`${t.sustituirPor(nombre)}${musculos ? `. Trabaja ${musculos.texto}` : ''}`}
              {...estadoParaElLector({ disabled: ocupado }, 'button')}
              disabled={ocupado}
              onPress={() => {
                recordarEjercicioDeLaVersion(e.versionId, e.exerciseId);
                elegir({ versionId: e.versionId, nombre: e.name });
              }}
              style={({ pressed }) => [estilos.resultado, pressed && estilos.apretado]}
            >
              <FotoEnElEscenario token={token} mediaId={ficha?.image?.mediaId ?? e.didacticResources[0]?.resourceId ?? null} sesionPerdida={sesionPerdida} diametro={52} />
              <View style={estilos.textos}>
                <Texto clase="nombre">{nombre}</Texto>
                {musculos ? (
                  <Texto clase="nota" color="tenue">
                    {musculos.texto}
                  </Texto>
                ) : null}
              </View>
              <Icono nombre="derecha" tamano={18} color="tenue" />
            </Pressable>
          );
        })}
      </View>
    </Hoja>
  );
}

const estilos = estilosPorTema((C) => ({
  resultado: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: 68, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.linea },
  textos: { flex: 1, gap: 1 },
  apretado: { opacity: 0.7 },
}));
