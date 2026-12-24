import type { Metadata } from "next";
import { CambiarContrasena } from "@/components/admin/cambiar-contrasena";
import { Seccion } from "@/components/admin/seccion";
import { Volver } from "@/components/admin/volver";

export const metadata: Metadata = { title: "Mi contraseña" };

// La guardia de admin la pone el layout del panel; la acción vuelve a chequear.
export default function PaginaContrasena() {
  return (
    <div className="flex flex-col gap-5">
      <Volver href="/admin/ajustes">Ajustes</Volver>
      <h1 className="text-2xl font-semibold tracking-tight">Mi contraseña</h1>
      <Seccion titulo="Cambiar la contraseña" descripcion="Es la que usás para entrar a este panel. Anotala en un lugar seguro: la vas a necesitar la próxima vez que entres.">
        <CambiarContrasena />
      </Seccion>
    </div>
  );
}
