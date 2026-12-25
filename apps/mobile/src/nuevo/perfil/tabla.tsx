/**
 * La tabla de «Quién ve qué»: tus profesionales arriba, tus datos al costado y, en cada cruce, si lo ve.
 *
 * - **Se lee de un vistazo y se cambia donde se lee.** Cada cruce se toca y abre la hoja de esa cosa para esa persona; el
 *   nombre de arriba abre todo lo de ese profesional.
 * - **Tres señales, sin depender del color:** lleno con un ojo, lo ve; con borde, está compartido y hoy no lo ve; punteado,
 *   no lo ve. Donde no corresponde nada (las fotos de tus comidas para quien no lleva Nutrición) no hay círculo.
 * - **Entran hasta cuatro profesionales por tabla;** si hay más, sigue abajo con otra. Nada queda detrás de un costado.
 * - Para el lector de pantalla cada cruce es una frase entera: «Entrenamiento, Julieta: lo ve desde el 2 de septiembre».
 */
import { Pressable, View } from 'react-native';
import { Icono } from '../icono';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { Avatar } from './avatar';
import { enFrases } from './llaves';
import { estadoDeLaMarca, Marca, type EstadoDeLaMarca } from './marca';
import { caminoPara, deACuatro, filasDeLaTabla, iconoDeLaFila, nombreDeLaFila, nombresDeLasColumnas, type FilaDeDatos, type LoQueVe, type Profesional, unSoloPunto } from './quien-ve';

export function Tabla({
  token,
  profesionales,
  conSalud,
  abrir,
  verProfesional,
}: {
  readonly token: string;
  readonly profesionales: readonly Profesional[];
  readonly conSalud: boolean;
  readonly abrir: (c: LoQueVe, p: Profesional) => void;
  readonly verProfesional: (p: Profesional) => void;
}) {
  const filas = filasDeLaTabla(profesionales);
  const nombres = nombresDeLasColumnas(profesionales);
  const conNombre = profesionales.map((p, i) => ({ p, corto: nombres[i]! }));
  return (
    <View style={estilos.tablas}>
      {deACuatro(conNombre).map((tanda) => (
        <View key={tanda[0]!.p.id}>
          <View style={[estilos.fila, estilos.primera]}>
            <View style={estilos.rotulo} />
            {tanda.map(({ p, corto }) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={unSoloPunto(`${p.nombre}. Abre todo lo que ve`)} onPress={() => verProfesional(p)} style={({ pressed }) => [estilos.celda, pressed && estilos.apretada]}>
                <Avatar token={token} identidad={p.id} nombre={p.nombre} diametro={40} />
                <Texto clase="zona" numberOfLines={1} style={estilos.corto}>
                  {corto}
                </Texto>
              </Pressable>
            ))}
          </View>
          {filas.map((f) => (
            <View key={f} style={estilos.fila}>
              <View style={estilos.rotulo} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Icono nombre={iconoDeLaFila(f)} tamano={20} color="tenue" />
                <Texto clase="nota" style={estilos.crece}>
                  {nombreDeLaFila(f)}
                </Texto>
              </View>
              {tanda.map(({ p }) => (
                <Cruce key={p.id} fila={f} p={p} conSalud={conSalud} abrir={abrir} />
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function Cruce({ fila, p, conSalud, abrir }: { readonly fila: FilaDeDatos; readonly p: Profesional; readonly conSalud: boolean; readonly abrir: (c: LoQueVe, p: Profesional) => void }) {
  const c = p.cosas.find((x) => x.fila === fila);
  if (!c) return <View style={estilos.celda} accessible accessibilityLabel={`${nombreDeLaFila(fila)}, ${p.nombre}: no corresponde`} />;
  const seAbre = c.accion !== null || c.sumar !== null || caminoPara(c, p, conSalud) !== null;
  const dibujo = (
    <>
      <Marca fila={fila} estado={estadoDeLaMarca(c)} diametro={30} enPausa={c.porQueNoSeVe === 'pausa'} sePuede={c.accion === 'dar'} queDice="si-lo-ve" />
      {c.enCorto && c.compartido ? (
        <Texto clase="zona" color="tenue" numberOfLines={1} style={estilos.corto}>
          {c.enCorto}
        </Texto>
      ) : null}
    </>
  );
  const etiqueta = `${c.titulo}, ${p.nombre}: ${enFrases([c.estado, c.porQueNo])}`;
  if (!seAbre) {
    return (
      <View style={estilos.celda} accessible accessibilityLabel={etiqueta}>
        {dibujo}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} accessibilityHint="Abre para cambiarlo" onPress={() => abrir(c, p)} style={({ pressed }) => [estilos.celda, pressed && estilos.apretada]}>
      {dibujo}
    </Pressable>
  );
}

/** Qué quiere decir cada círculo. Lo que no está en la tabla no se explica. */
export function Referencia({ profesionales }: { readonly profesionales: readonly Profesional[] }) {
  const cosas = profesionales.flatMap((p) => p.cosas);
  const SENALES: readonly { readonly estado: EstadoDeLaMarca; readonly enPausa: boolean; readonly texto: string }[] = [
    { estado: 'lo-ve', enPausa: false, texto: 'Lo ve' },
    { estado: 'compartido', enPausa: true, texto: 'En pausa: hoy no lo ve' },
    { estado: 'compartido', enPausa: false, texto: 'Compartido, pero falta un permiso' },
    { estado: 'no', enPausa: false, texto: 'No lo ve' },
  ];
  return (
    <View style={estilos.referencia}>
      {SENALES.filter((s) => cosas.some((c) => estadoDeLaMarca(c) === s.estado && (s.estado !== 'compartido' || (c.porQueNoSeVe === 'pausa') === s.enPausa))).map((s) => (
        <View key={s.texto} style={estilos.senal}>
          <Marca fila="HABITOS" estado={s.estado} diametro={20} enPausa={s.enPausa} queDice="si-lo-ve" />
          <Texto clase="nota" color="tenue">
            {s.texto}
          </Texto>
        </View>
      ))}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  tablas: { gap: ESPACIO.grande },
  fila: { flexDirection: 'row', alignItems: 'stretch', minHeight: 60, borderTopWidth: 1, borderTopColor: C.suave },
  primera: { borderTopWidth: 0 },
  rotulo: { width: 132, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, paddingVertical: ESPACIO.chico, paddingRight: ESPACIO.chico },
  crece: { flex: 1 },
  celda: { flex: 1, minHeight: TOQUE, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: ESPACIO.minimo },
  corto: { textAlign: 'center' },
  apretada: { opacity: 0.6 },
  referencia: { flexDirection: 'row', flexWrap: 'wrap', columnGap: ESPACIO.normal, rowGap: ESPACIO.chico },
  senal: { flexDirection: 'row', alignItems: 'center', gap: 6 },
}));
