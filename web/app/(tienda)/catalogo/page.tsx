import { metadataCatalogo, PaginaCatalogo } from "@/components/tienda/catalogo";

// El catálogo completo, con filtros y búsqueda. La portada (/) es la landing con una
// vidriera de los últimos modelos. Ver claude/web/catalogo.md
export function generateMetadata(props: PageProps<"/catalogo">) {
  return metadataCatalogo(props.searchParams);
}

export default function Catalogo(props: PageProps<"/catalogo">) {
  return <PaginaCatalogo searchParams={props.searchParams} />;
}
