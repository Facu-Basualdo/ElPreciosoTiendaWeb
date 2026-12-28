// Los textos de "¿Cómo funciona?" del panel: los usa cada pantalla (ComoFunciona) y la
// página /admin/ayuda, que los junta todos. Para quien no es técnica: frases cortas, el
// nombre exacto del botón entre «», y qué pasa después de tocarlo. Si cambia un botón o
// un comportamiento, cambia acá. Ver claude/web/dashboard.md#ayuda

export type TemaAyuda = {
  titulo: string;
  /** Una línea: para qué sirve la pantalla. También es la descripción bajo el título. */
  para: string;
  /** Dónde se hace (el link de la página de ayuda). */
  href: string;
  pasos: { titulo: string; texto: string }[];
};

export const AYUDA = {
  productos: {
    titulo: "Productos",
    para: "Todos tus prendedores y accesorios: los que se ven en la tienda y los que están ocultos.",
    href: "/admin/productos",
    pasos: [
      { titulo: "Agregar uno", texto: "Tocá «Agregar producto». Sacale la foto, ponele nombre y precio y tocá «Guardar cambios»: aparece solo en la tienda. Después podés agregar otro." },
      { titulo: "Subir varias fotos juntas", texto: "Con «Subir varias fotos» elegís muchas de una vez y se arma un producto por foto. Quedan ocultos hasta que les pongas nombre y precio y los guardes." },
      { titulo: "Cambiar algo", texto: "Tocá el producto, cambiá lo que quieras y tocá «Guardar cambios», abajo de todo. Volvés solo a la lista." },
      { titulo: "Sacarlo de la tienda", texto: "Apagá el interruptor «En la tienda». No se borra: lo prendés de nuevo cuando quieras." },
      { titulo: "Si no tiene precio", texto: "En la tienda dice «Precio a consultar» y la gente no lo puede agregar al carrito." },
    ],
  },
  fotos: {
    titulo: "Las fotos de los productos",
    para: "Sacás la foto con el celular y queda lista con un fondo de la marca.",
    href: "/admin/productos",
    pasos: [
      { titulo: "Sacá la foto", texto: "Entrá al producto y tocá el botón «Foto con fondo de El Precioso». Apoyalo sobre una tela lisa bordó (no blanca, gris ni celeste) y con buena luz: lo de atrás y la sombra se borran solos." },
      { titulo: "Si no la recorta bien", texto: "En la misma pantalla tocá «Abrir Photoroom», recortala ahí y bajala como PNG con el fondo transparente. Después volvé, tocá «Ya la tengo recortada» y elegila: queda con el fondo de la marca." },
      { titulo: "Elegí el fondo", texto: "Bandera, Cinta, Cinta blanca o Corazones. Tocá cada uno para ver cómo queda; el que elijas queda puesto para la próxima foto." },
      { titulo: "Acomodala", texto: "Arrastrá con un dedo para moverlo y usá dos dedos para agrandar o girar. Cuando te guste, tocá «Guardar foto»." },
      { titulo: "La foto principal", texto: "La primera es la que se ve en el catálogo. Para cambiarla, tocá «Usar como principal» en otra." },
      { titulo: "Si ya tenés la foto lista", texto: "Subila en el recuadro de abajo: va tal cual, sin cambiarle el fondo. No uses capturas de pantalla: salen los bordes negros del celular." },
    ],
  },
  bases: {
    titulo: "Las bases (cómo se prende)",
    para: "Si un modelo se ofrece con gancho, alfiler u otra base, el cliente elige cuál quiere.",
    href: "/admin/productos",
    pasos: [
      { titulo: "Elegirlas", texto: "En el producto, bajá hasta «Cómo se prende» y tocá todas las que ofrecés para ese modelo." },
      { titulo: "El precio de cada una", texto: "Si una base cuesta distinto, escribí su precio al lado. Si lo dejás vacío, vale el precio de arriba." },
      { titulo: "Dejar de ofrecer una", texto: "Apagá «Se ofrece» y el cliente ya no la puede elegir." },
      { titulo: "Si no elegís ninguna", texto: "Está bien: el producto se vende con un solo precio, sin opciones." },
    ],
  },
  pedidos: {
    titulo: "Pedidos",
    para: "Lo que te piden desde la tienda. Acá ves qué quiere cada persona y en qué está.",
    href: "/admin/pedidos",
    pasos: [
      { titulo: "Cómo llega", texto: "La persona arma el carrito y te lo manda por WhatsApp. El mismo pedido queda anotado acá, con su número." },
      { titulo: "Pendiente", texto: "Recién llegó. Respondele por WhatsApp para arreglar el pago y la entrega." },
      { titulo: "Confirmado", texto: "Ya arreglaron y lo estás preparando." },
      { titulo: "Entregado", texto: "Ya lo tiene. La venta se suma sola en «Ventas y gastos»." },
      { titulo: "Cancelado", texto: "Al final no se hizo. No cuenta en tus ventas." },
      { titulo: "Si te equivocás", texto: "No pasa nada: tocá «Deshacer» en el aviso, o volvé a elegir el estado que corresponde." },
    ],
  },
  finanzas: {
    titulo: "Ventas y gastos",
    para: "Cuánto entró, cuánto gastaste y cuánto te quedó cada mes.",
    href: "/admin/finanzas",
    pasos: [
      { titulo: "Lo que se suma solo", texto: "Cada pedido que marcás como «Entregado» cuenta como ingreso en el mes de la entrega." },
      { titulo: "Lo que anotás vos", texto: "Los gastos (materiales, envíos…) y lo que vendés fuera de la tienda: en mano o en una feria." },
      { titulo: "Te quedó", texto: "Es lo que entró menos lo que gastaste. Si no anotás los gastos, va a dar de más." },
      { titulo: "Ver otro mes", texto: "Con las flechas que están al lado del mes." },
      { titulo: "Pasarlo a Excel", texto: "«Descargar para Excel» baja un archivo con todo lo del mes." },
    ],
  },
  caracteristicas: {
    titulo: "Bases, dijes y colores",
    para: "Las opciones que elegís al cargar un producto. En la tienda, la gente las usa para filtrar.",
    href: "/admin/etiquetas",
    pasos: [
      { titulo: "Agregar una opción", texto: "Tocá una lista (por ejemplo, «Dije»), escribí la opción nueva abajo y tocá «Agregar». También podés crearla mientras cargás un producto." },
      { titulo: "Cambiarle el nombre", texto: "Escribí encima y tocá «Guardar». Se cambia en todos los productos que la usan." },
      { titulo: "El orden", texto: "Las flechas suben o bajan. Es el mismo orden que ve la gente en la tienda." },
      { titulo: "Con precio propio", texto: "Las que tienen esa marca (como la base) las elige el cliente al comprar, y cada una puede tener su precio." },
    ],
  },
  categorias: {
    titulo: "Categorías",
    para: "Los grupos en que se ordena la tienda: Escarapelas, Prendedores, Personalizados…",
    href: "/admin/categorias",
    pasos: [
      { titulo: "Crear una", texto: "Tocá «Nueva categoría» y ponele nombre. Después elegila en cada producto." },
      { titulo: "El orden", texto: "Las flechas suben o bajan. Es el orden en que aparecen en la tienda." },
      { titulo: "Borrar una", texto: "Sus productos no se borran: quedan sin categoría y siguen en la tienda." },
    ],
  },
  carteles: {
    titulo: "Carteles de la portada",
    para: "Imágenes grandes en la portada de la tienda, para anunciar una fecha patria o una novedad.",
    href: "/admin/banners",
    pasos: [
      { titulo: "Crear uno", texto: "Tocá «Nuevo cartel», subí la imagen y, si querés, sumale un título y un botón. Abajo ves cómo queda." },
      { titulo: "Con fechas", texto: "Si le ponés «Desde» y «Hasta», aparece y desaparece solo. Sirve para preparar el 25 de Mayo con tiempo." },
      { titulo: "Si hay varios", texto: "Van pasando solos, en el orden de la lista." },
      { titulo: "Si no hay ninguno", texto: "No pasa nada: la portada se ve igual, sin ese espacio." },
    ],
  },
  personas: {
    titulo: "Personas con acceso",
    para: "Quiénes pueden entrar a este panel.",
    href: "/admin/usuarios",
    pasos: [
      { titulo: "Qué pueden hacer", texto: "Todo lo mismo que vos: cambiar productos, precios y pedidos. Agregá sólo a gente de confianza." },
      { titulo: "Agregar a alguien", texto: "Escribí su email y su nombre. Esa persona ya tiene que tener una cuenta creada con ese email; si no, el panel te avisa." },
      { titulo: "Sacarle el acceso", texto: "Apagá «Puede entrar». Lo prendés de nuevo cuando quieras." },
    ],
  },
} satisfies Record<string, TemaAyuda>;

export type ClaveAyuda = keyof typeof AYUDA;
