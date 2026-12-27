/**
 * Cuánto ocupa un nombre escrito con la letra de la versión nueva (Inter, peso medio), en puntos. Es la medida de cada
 * letra, no un promedio: así «Brazo relajado» va en un renglón cuando entra, y «Subescapular» no se parte.
 *
 * Los anchos son los de la fuente, en milésimas del tamaño, medidos letra por letra.
 */
const POR_LETRA: Readonly<Record<string, number>> = Object.fromEntries(
  (
    'a568 b618 c577 d618 e587 f379 g620 h602 i252 j252 k559 l252 m888 n602 ñ602 o604 p618 q618 r387 s539 t340 u602 v575 w829 x557 y575 z559 ' +
    'A709 B657 C733 D722 E603 F589 G748 H745 I272 J575 L565 M913 N756 O767 P642 R648 S646 T653 U740 V709'
  )
    .split(' ')
    .map((x) => [x[0]!, Number(x.slice(1))]),
);
const ESPACIO_ENTRE_PALABRAS = 267;
/** Una letra que no está en la tabla ocupa como una ancha: mejor que sobre. */
const OTRA = 700;
/** Un filo de sobra: el teléfono redondea cada letra a su manera. */
const SOBRA = 1.01;

export function anchoDelNombre(texto: string, tamano: number): number {
  // «í» ocupa lo mismo que «i»: el acento va arriba. La «ñ» queda como está.
  const letras = [...texto].map((l) => (l === 'ñ' ? l : l.normalize('NFD')[0]!));
  return (letras.reduce((s, l) => s + (l === ' ' ? ESPACIO_ENTRE_PALABRAS : (POR_LETRA[l] ?? OTRA)), 0) / 1000) * tamano * SOBRA;
}
