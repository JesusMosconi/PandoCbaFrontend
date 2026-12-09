import Link from "next/link";
import AdminCompras from "@/components/AdminCompras";
import { exigirAdministrador } from "@/lib/autorizacion";

export default async function ComprasPage() {
  await exigirAdministrador();
  return <main className="min-h-screen bg-neutral-100 px-5 py-12 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <Link href="/admin" className="text-sm font-semibold underline">Volver al panel</Link>
      <h1 className="mt-8 font-epilogue text-4xl font-black uppercase">Pedidos y recepciones</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">Registrá lo encargado al proveedor. Cuando llegue, separá faltantes y falladas antes de confirmar las unidades aptas para stock.</p>
      <div className="mt-8"><AdminCompras /></div>
    </div>
  </main>;
}
