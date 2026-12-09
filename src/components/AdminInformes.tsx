"use client";

import { useState, type FormEvent } from "react";
import { ApiError, apiFetchAdmin } from "@/lib/api";
import type { EstadoConsultaInforme, EventoInforme, FiltrosInforme, HistorialProducto, InformeComprasVentas } from "@/types/informe";

type Opcion = { id: number; nombre: string };
type Props = { productoIdInicial?: number; productos?: Opcion[]; variantes?: Opcion[]; proveedores: Opcion[] };
const moneda = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });
const fechaActual = new Intl.DateTimeFormat("en-US", { timeZone: "America/Argentina/Buenos_Aires",
  year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
const parteFecha = (tipo: "year" | "month" | "day") => fechaActual.find((parte) => parte.type === tipo)?.value ?? "";
const hoy = `${parteFecha("year")}-${parteFecha("month")}-${parteFecha("day")}`;
const comienzoMes = `${hoy.slice(0, 7)}-01`;
const mostrarFecha = (valor: string) => /^\d{4}-\d{2}-\d{2}$/.test(valor)
  ? valor.split("-").reverse().join("/") : new Date(valor).toLocaleDateString("es-AR");

function resumenVisible(informe: InformeComprasVentas, titulo: string) {
  const { resumen } = informe;
  const dinero = (valor: string) => moneda.format(Number(valor));
  const grupos = [
    { titulo: "Compras", datos: [["Mercadería", dinero(resumen.compras)], ["Ajustes", dinero(resumen.diferenciaCompras)],
      ["Gastos adicionales", dinero(resumen.gastosAdicionales)], ["Devoluciones a proveedor", dinero(resumen.devolucionesProveedor)]] },
    { titulo: "Ventas", datos: [["Importe vendido", dinero(resumen.importeVentaAtribuido)], ["Costo conocido", dinero(resumen.costoVendidoConocido)],
      ["Diferencia de costo", dinero(resumen.diferenciaCorrecciones)]] },
    { titulo: "Devoluciones", datos: [["Reintegros realizados", dinero(resumen.importeReintegrado)],
      ["Reintegros pendientes", dinero(resumen.importeReintegroPendiente)], ["Costo revertido", dinero(resumen.costoRevertido)]] },
  ];
  return <article className="rounded-lg border border-neutral-200 bg-white p-5 text-sm shadow-sm">
    <h4 className="font-epilogue text-lg font-bold">{titulo}</h4>
    <div className="mt-4 rounded bg-neutral-100 p-4">
      <p className="text-neutral-600">Margen bruto de mercadería</p>
      <p className="mt-1 text-2xl font-bold">{resumen.margenBruto === null ? "Indeterminado" : dinero(resumen.margenBruto)}</p>
      <p className="mt-1 text-xs text-neutral-600">No incluye gastos ni envío.</p>
    </div>
    {resumen.advertenciaCobertura && <p className="mt-3 rounded bg-amber-50 p-3 text-amber-900">{resumen.advertenciaCobertura}</p>}
    <div className="mt-4 space-y-4">{grupos.map((grupo) => <section key={grupo.titulo}>
      <h5 className="font-bold">{grupo.titulo}</h5>
      <dl className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-2">{grupo.datos.map(([etiqueta, valor]) => <div key={etiqueta}>
        <dt className="text-neutral-600">{etiqueta}</dt><dd className="font-semibold">{valor}</dd>
      </div>)}</dl>
    </section>)}</div>
    <p className="mt-4 border-t border-neutral-200 pt-3 text-neutral-600">{informe.totalResultados} hechos · {resumen.unidadesCostoDesconocido} unidades sin costo conocido · origen de proveedor desconocido: {dinero(informe.origenDesconocido)}</p>
  </article>;
}

const nombreHecho: Record<EventoInforme["tipo"], string> = {
  compra: "Compra", gasto_compra: "Gasto de compra", venta: "Venta",
  devolucion_cliente: "Devolución de cliente", reintegro: "Reintegro",
  correccion_ingreso: "Corrección de ingreso", devolucion_proveedor: "Devolución a proveedor",
  movimiento_inventario: "Movimiento de inventario",
};

function datosHecho(dato: EventoInforme) {
  const campos: Array<[string, string]> = [];
  if (dato.canal) campos.push(["Canal", dato.canal === "web" ? "Web" : "Local"]);
  if (dato.cantidad !== undefined) campos.push(["Unidades", String(dato.cantidad)]);
  if (dato.compras !== undefined) campos.push(["Importe de compra", moneda.format(Number(dato.compras))]);
  if (dato.gastosAdicionales !== undefined) campos.push(["Gasto adicional", moneda.format(Number(dato.gastosAdicionales))]);
  if (dato.importeVentaAtribuido !== undefined) campos.push(["Importe vendido", moneda.format(Number(dato.importeVentaAtribuido))]);
  if (dato.costoVendidoConocido !== undefined) campos.push(["Costo vendido conocido", moneda.format(Number(dato.costoVendidoConocido))]);
  if (dato.importeReintegrado !== undefined) campos.push(["Reintegro realizado", moneda.format(Number(dato.importeReintegrado))]);
  if (dato.importeReintegroPendiente !== undefined) campos.push(["Reintegro pendiente", moneda.format(Number(dato.importeReintegroPendiente))]);
  if (dato.costoRevertido !== undefined) campos.push(["Costo revertido", moneda.format(Number(dato.costoRevertido))]);
  if (dato.diferenciaCorrecciones !== undefined) campos.push(["Diferencia de costo", moneda.format(Number(dato.diferenciaCorrecciones))]);
  if (dato.diferenciaCompras !== undefined) campos.push(["Ajuste de compra", moneda.format(Number(dato.diferenciaCompras))]);
  if (dato.devolucionesProveedor !== undefined) campos.push(["Devolución a proveedor", moneda.format(Number(dato.devolucionesProveedor))]);
  if (dato.campo) campos.push(["Dato corregido", dato.campo.replaceAll("_", " ")]);
  if (dato.concepto) campos.push(["Concepto", dato.concepto]);
  if (dato.movimientoTipo) campos.push(["Movimiento", dato.movimientoTipo.replaceAll("_", " ")]);
  if (dato.motivo) campos.push(["Motivo", dato.motivo]);
  if (dato.costoDesconocido) campos.push(["Costo", "Desconocido"]);
  return campos;
}

export default function AdminInformes({ productoIdInicial, productos = [], variantes = [], proveedores }: Props) {
  const modoProducto = Boolean(productoIdInicial);
  const [desde, setDesde] = useState(comienzoMes);
  const [hasta, setHasta] = useState(hoy);
  const [compararDesde, setCompararDesde] = useState("");
  const [compararHasta, setCompararHasta] = useState("");
  const [productoId, setProductoId] = useState(productoIdInicial ?? 0);
  const [varianteId, setVarianteId] = useState(0);
  const [proveedorId, setProveedorId] = useState(0);
  const [canal, setCanal] = useState<"" | "web" | "local">("");
  const [estado, setEstado] = useState<EstadoConsultaInforme>("vacio");
  const [resultado, setResultado] = useState<InformeComprasVentas | HistorialProducto | null>(null);
  const [comparacion, setComparacion] = useState<InformeComprasVentas | null>(null);
  const [error, setError] = useState("");

  async function consultar(evento?: FormEvent<HTMLFormElement>, pagina = 1) {
    evento?.preventDefault();
    if (desde > hasta || (modoProducto && (Boolean(compararDesde) !== Boolean(compararHasta)
      || (compararDesde && compararDesde > compararHasta)))) {
      setEstado("error"); setError("Revisá las fechas del período y la comparación."); return;
    }
    setEstado("cargando"); setError("");
    const filtros: FiltrosInforme = { desde, hasta, pagina, limite: 20,
      ...(proveedorId ? { proveedorId } : {}),
      ...(modoProducto && varianteId ? { varianteId } : {}),
      ...(modoProducto && canal ? { canal } : {}) };
    const parametros = new URLSearchParams(Object.entries(filtros).map(([clave, valor]) => [clave, String(valor)]));
    const rutaBase = productoId ? `/productos/${productoId}/historial` : "/informes/compras-ventas";
    const ruta = `${rutaBase}?${parametros}`;
    try {
      const [principal, segunda] = await Promise.all([
        apiFetchAdmin<InformeComprasVentas | HistorialProducto>(ruta),
        modoProducto && compararDesde ? apiFetchAdmin<InformeComprasVentas>(`${rutaBase}?${new URLSearchParams({ ...Object.fromEntries(parametros), desde: compararDesde, hasta: compararHasta, pagina: "1" })}`) : Promise.resolve(null),
      ]);
      setResultado(principal); setComparacion(segunda);
      setEstado(principal.totalResultados === 0 && !segunda ? "vacio" : "listo");
    } catch (causa) {
      setEstado(causa instanceof ApiError && [401, 403].includes(causa.status) ? "denegado" : "error");
      setError(causa instanceof ApiError ? causa.message : "No pudimos cargar el informe. Reintentá con los mismos filtros.");
    }
  }

  return <details id="informes" open={modoProducto} className="scroll-mt-6 rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
    <summary className="cursor-pointer font-epilogue text-lg font-black uppercase">Historial e informes</summary>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">Consultá los movimientos por período y proveedor.</p>
    <form onSubmit={(evento) => void consultar(evento)} className="mt-6 grid gap-4 rounded-lg bg-neutral-50 p-4 sm:grid-cols-2">
      <label className="text-sm">Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} required className="mt-1 block w-full border border-black p-2" /></label>
      <label className="text-sm">Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} required className="mt-1 block w-full border border-black p-2" /></label>
      {modoProducto && <>
        <label className="text-sm">Producto<select value={productoId || ""} onChange={(e) => { setProductoId(Number(e.target.value)); setVarianteId(0); }} className="mt-1 block w-full border border-black p-2"><option value="">Todos</option>{productos.map((producto) => <option key={producto.id} value={producto.id}>{producto.nombre}</option>)}</select></label>
        <label className="text-sm">Variante<select value={varianteId || ""} onChange={(e) => setVarianteId(Number(e.target.value))} className="mt-1 block w-full border border-black p-2"><option value="">Todas</option>{variantes.map((variante) => <option key={variante.id} value={variante.id}>{variante.nombre}</option>)}</select></label>
      </>}
      <label className="text-sm">Proveedor
        <select value={proveedorId || ""} onChange={(e) => setProveedorId(Number(e.target.value))} className="mt-1 block w-full border border-black p-2">
          <option value="">Todos</option>{proveedores.map((proveedor) => <option key={proveedor.id} value={proveedor.id}>{proveedor.nombre}</option>)}
        </select>
      </label>
      {modoProducto && <>
        <label className="text-sm">Canal<select value={canal} onChange={(e) => setCanal(e.target.value as typeof canal)} className="mt-1 block w-full border border-black p-2"><option value="">Todos</option><option value="web">Web</option><option value="local">Local</option></select></label>
        <label className="text-sm">Comparar desde<input type="date" value={compararDesde} onChange={(e) => setCompararDesde(e.target.value)} className="mt-1 block w-full border border-black p-2" /></label>
        <label className="text-sm">Comparar hasta<input type="date" value={compararHasta} onChange={(e) => setCompararHasta(e.target.value)} className="mt-1 block w-full border border-black p-2" /></label>
      </>}
      <button disabled={estado === "cargando"} className="w-fit bg-black px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Consultar</button>
    </form>
    {estado === "cargando" && <p role="status" className="mt-4">Cargando informe…</p>}
    {estado === "denegado" && <p role="alert" className="mt-4 text-red-700">Acceso denegado. {error}</p>}
    {estado === "error" && <div role="alert" className="mt-4 text-red-700"><p>{error}</p><button type="button" onClick={() => void consultar()} className="underline">Reintentar</button></div>}
    {estado === "vacio" && resultado && <p role="status" className="mt-4">No hay hechos para esos filtros. Los precios publicados pueden tener vigencias en el período.</p>}
    {(estado === "listo" || (estado === "vacio" && resultado)) && resultado && <div className="mt-5 space-y-4">
      {resumenVisible(resultado, "Resumen del período")}{comparacion && resumenVisible(comparacion, "Comparación")}
      {"precios" in resultado && <div className="rounded border border-neutral-200 p-4 text-sm">
        <h3 className="font-bold">Precios publicados · {resultado.producto.nombre}</h3>
        <p>Stock físico actual: {resultado.producto.stockFisicoActual}.</p>
        <ul className="mt-2 space-y-1">{resultado.precios.map((precio, indice) => <li key={`${precio.clase}-${precio.inicio}-${indice}`}>{precio.clase} · {moneda.format(Number(precio.importe))} · {mostrarFecha(precio.inicio)} a {precio.fin ? mostrarFecha(precio.fin) : "actual"}</li>)}</ul>
      </div>}
      <div><h3 className="font-epilogue text-lg font-bold">Detalle de hechos</h3>
        <p className="mt-1 text-sm text-neutral-600">Cada tarjeta explica un hecho del período consultado.</p></div>
      <ul className="grid gap-3">{resultado.datos.map((dato) => <li key={dato.id} className="rounded-lg border border-neutral-200 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold">{nombreHecho[dato.tipo]}</h4>
          <time className="text-neutral-600" dateTime={dato.fecha}>{mostrarFecha(dato.fecha)}</time>
        </div>
        <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">{datosHecho(dato).map(([etiqueta, valor]) => <div key={etiqueta}>
          <dt className="text-neutral-600">{etiqueta}</dt><dd className="font-medium">{valor}</dd>
        </div>)}</dl>
      </li>)}</ul>
      {resultado.paginas > 1 && <div className="flex gap-4 text-sm">
        <button type="button" disabled={resultado.pagina <= 1} onClick={() => void consultar(undefined, resultado.pagina - 1)} className="underline disabled:opacity-40">Anterior</button>
        <span>Página {resultado.pagina} de {resultado.paginas}</span>
        <button type="button" disabled={resultado.pagina >= resultado.paginas} onClick={() => void consultar(undefined, resultado.pagina + 1)} className="underline disabled:opacity-40">Siguiente</button>
      </div>}
    </div>}
  </details>;
}
