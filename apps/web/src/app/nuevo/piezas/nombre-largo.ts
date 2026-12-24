/** «Vegetariana · descenso gradual»: si el nombre se parte, el punto queda con lo de antes y no abre el renglón. */
export const sinAbrirConElPunto = (nombre: string): string => nombre.replaceAll(' · ', ' · ');
