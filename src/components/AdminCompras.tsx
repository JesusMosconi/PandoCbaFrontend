"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiFetchAdmin } from "@/lib/api";
import type { BorradorCompraEntrada, CompraResumen, GastoCompraEntrada, LineaCompraEntrada, PaginaCompras } from "@/types/compra";
import type { PaginaProveedores } from "@/types/proveedor";
import type { Producto } from "@/types/producto";
import AdminInformes from "@/components/AdminInformes";

const campo = "w-full border border-neutral-400 bg-white px-3 py-2 text-sm";
const fechaHoy = () => {
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
};
const LIMITE_COMPRAS = 10;
const nuevaLinea = (): LineaCompraEntrada => ({ varianteId: 0, cantidad: "", cantidadEsperada: "", cantidadLlegada: "", cantidadFallada: "", costoUnitario: "" });
const nuevoGasto = (): GastoCompraEntrada => ({ concepto: "", importe: "" });

export default function AdminCompras() {
  const [proveedores, setProveedores] = useState<PaginaProveedores | null>(null);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<{ id: number; nombre: string }[]>([]);
  const [lista, setLista] = useState<PaginaCompras | null>(null);
  const [pagina, setPagina] = useState(1);
  const [cargandoPagina, setCargandoPagina] = useState(false);
  const [borradorId, setBorradorId] = useState<number | null>(null);
  const [entrada, setEntrada] = useState<BorradorCompraEntrada>({
    proveedorId: 0, fechaCompra: fechaHoy(), fechaEsperada: "", lineas: [nuevaLinea()], gastosAdicionales: [],
  });
  const [revision, setRevision] = useState<CompraResumen | null>(null);
  const [claveOperacion, setClaveOperacion] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [productoNuevo, setProductoNuevo] = useState({ nombre: "", precio: "", categoriaId: 0 });
  const [productoCreado, setProductoCreado] = useState("");
  const [gestion, setGestion] = useState<"correcciones" | "anulacion" | "devoluciones-proveedor">("correcciones");
  const [partidaId, setPartidaId] = useState(0);
  const [campoCorreccion, setCampoCorreccion] = useState<"cantidad" | "costoUnitario">("cantidad");
  const [valorGestion, setValorGestion] = useState("");
  const [motivoGestion, setMotivoGestion] = useState("");
  const [claveGestion, setClaveGestion] = useState("");
  const [mensajeGestion, setMensajeGestion] = useState("");
  const [vistaIngreso, setVistaIngreso] = useState<"lista" | "ingreso">("lista");
  const [etapaIngreso, setEtapaIngreso] = useState<"pedido" | "recepcion">("pedido");
  const [editandoPedido, setEditandoPedido] = useState(false);
  const [busquedasVariantes, setBusquedasVariantes] = useState<Record<number, string>>({});
  const [selectorVariante, setSelectorVariante] = useState<number | null>(null);
  const [modalResumen, setModalResumen] = useState(false);
  const tituloIngresoRef = useRef<HTMLHeadingElement>(null);
  const volverModalRef = useRef<HTMLButtonElement>(null);
  const posicionListaRef = useRef(0);
  const paginaActualRef = useRef(1);
  const rutaPagina = (numero: number) => `/compras?pagina=${numero}&limite=${LIMITE_COMPRAS}`;
  async function cargarPagina(numero: number) {
    if (cargandoPagina || numero < 1) return;
    setCargandoPagina(true);
    try {
      const respuesta = await apiFetchAdmin<PaginaCompras>(rutaPagina(numero));
      setLista(respuesta); setPagina(numero); paginaActualRef.current = numero;
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos cargar esa página. Reintentá.");
    } finally { setCargandoPagina(false); }
  }
  function volverIngresos() {
    setVistaIngreso("lista");
    window.setTimeout(() => window.scrollTo({ top: posicionListaRef.current }), 0);
  }
  useEffect(() => {
    if (vistaIngreso !== "ingreso") return;
    tituloIngresoRef.current?.scrollIntoView({ block: "start" });
    tituloIngresoRef.current?.focus({ preventScroll: true });
  }, [vistaIngreso, borradorId]);
  useEffect(() => {
    if (modalResumen) volverModalRef.current?.focus();
  }, [modalResumen]);

  async function cargar() {
    setCargando(true);
    setError("");
    try {
      const [paginaProveedores, catalogo, categoriasNuevas, paginaCompras] = await Promise.all([
        apiFetchAdmin<PaginaProveedores>("/proveedores?activo=true&pagina=1&limite=100"),
        apiFetchAdmin<Producto[]>("/productos?admin=true"),
        apiFetchAdmin<{ id: number; nombre: string }[]>("/categorias"),
        apiFetchAdmin<PaginaCompras>(rutaPagina(paginaActualRef.current)),
      ]);
      setProveedores(paginaProveedores);
      setProductos(catalogo);
      setCategorias(categoriasNuevas);
      setLista(paginaCompras);
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos cargar Compras. Reintentá.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    Promise.all([
      apiFetchAdmin<PaginaProveedores>("/proveedores?activo=true&pagina=1&limite=100"),
      apiFetchAdmin<Producto[]>("/productos?admin=true"),
      apiFetchAdmin<{ id: number; nombre: string }[]>("/categorias"),
       apiFetchAdmin<PaginaCompras>(rutaPagina(1)),
    ]).then(([p, prod, cat, compras]) => {
      setProveedores(p); setProductos(prod); setCategorias(cat); setLista(compras);
    }).catch((causa) => setError(causa instanceof ApiError ? causa.message : "No pudimos cargar Compras. Reintentá."))
      .finally(() => setCargando(false));
  }, []);

  function cambiarEntrada(cambios: Partial<BorradorCompraEntrada>) {
    setEntrada((anterior) => ({ ...anterior, ...cambios }));
    setRevision(null);
    setClaveOperacion("");
  }

  function cambiarLinea(indice: number, cambios: Partial<LineaCompraEntrada>) {
    cambiarEntrada({ lineas: entrada.lineas.map((linea, posicion) => posicion === indice ? { ...linea, ...cambios } : linea) });
  }

  function cambiarGasto(indice: number, cambios: Partial<GastoCompraEntrada>) {
    cambiarEntrada({ gastosAdicionales: (entrada.gastosAdicionales ?? []).map((gasto, posicion) => posicion === indice ? { ...gasto, ...cambios } : gasto) });
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    if (entrada.lineas.some((linea) => !linea.varianteId)) {
      setError("Seleccioná una variante para cada renglón."); return;
    }
    if (etapaIngreso === "recepcion" && entrada.lineas.some((linea) =>
      Number(linea.cantidadFallada || 0) > Number(linea.cantidadLlegada))) {
      setError("Las unidades falladas no pueden superar las unidades que llegaron.");
      return;
    }
    setOcupado(true);
    setError("");
    try {
      const datos = { ...entrada,
        fechaRecepcion: etapaIngreso === "recepcion" ? entrada.fechaRecepcion : undefined,
        lineas: entrada.lineas.map(({ cantidadLlegada, ...linea }) => ({ ...linea,
          cantidadEsperada: Number(linea.cantidadEsperada),
          cantidadLlegada: etapaIngreso === "recepcion" ? Number(cantidadLlegada) : 0,
          cantidad: etapaIngreso === "recepcion" ? Math.min(Number(linea.cantidadEsperada), Number(cantidadLlegada) - Number(linea.cantidadFallada || 0)) : 0,
          cantidadFallada: etapaIngreso === "recepcion" ? Number(linea.cantidadFallada || 0) : 0,
        })),
      };
      const guardado = await apiFetchAdmin<CompraResumen>(borradorId ? `/compras/${borradorId}` : "/compras", {
        method: borradorId ? "PUT" : "POST", body: JSON.stringify(datos),
      });
      setBorradorId(guardado.id);
      if (etapaIngreso === "recepcion") {
        const resumen = await apiFetchAdmin<CompraResumen>(`/compras/${guardado.id}/resumen`, { method: "POST", body: "{}" });
        setRevision(resumen);
        setClaveOperacion(crypto.randomUUID());
        setEditandoPedido(false);
      }
      setLista(await apiFetchAdmin<PaginaCompras>(rutaPagina(paginaActualRef.current)));
      if (etapaIngreso === "recepcion") setModalResumen(true);
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos guardar el borrador. Reintentá.");
    } finally {
      setOcupado(false);
    }
  }

  async function confirmar() {
    if (!revision || !borradorId || !claveOperacion || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      const confirmado = await apiFetchAdmin<CompraResumen>(`/compras/${borradorId}/confirmacion`, {
        method: "POST", body: JSON.stringify({ claveOperacion, resumenAceptado: revision.huellaResumen }),
      });
      setRevision(confirmado);
      setModalResumen(false);
      setLista(await apiFetchAdmin<PaginaCompras>(rutaPagina(paginaActualRef.current)));
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos confirmar. Consultá el estado y reintentá con la misma clave.");
    } finally {
      setOcupado(false);
    }
  }

  async function abrir(id: number) {
    if (vistaIngreso === "lista") posicionListaRef.current = window.scrollY;
    setError("");
    try {
      const ingreso = await apiFetchAdmin<CompraResumen>(`/compras/${id}`);
      setBorradorId(ingreso.id);
      setEntrada({
        proveedorId: ingreso.proveedorId,
        fechaCompra: ingreso.fechaCompra.slice(0, 10),
        fechaEsperada: ingreso.fechaEsperada.slice(0, 10),
         fechaRecepcion: ingreso.fechaRecepcion?.slice(0, 10) ?? fechaHoy(),
        lineas: ingreso.lineas.filter((linea) => linea.activo).map(({ varianteId, cantidad, cantidadEsperada, cantidadFallada, cantidadLlegada, costoUnitario }) => ({
          varianteId, cantidad: ingreso.fechaRecepcion ? cantidad : "", cantidadEsperada, cantidadFallada: ingreso.fechaRecepcion ? cantidadFallada : "",
          cantidadLlegada: ingreso.fechaRecepcion ? cantidadLlegada : "", costoUnitario,
        })),
        gastosAdicionales: ingreso.gastosCompra.filter((gasto) => gasto.activo).map(({ concepto, importe }) => ({ concepto, importe })),
      });
      setRevision(ingreso.estado === "confirmado" ? ingreso : null);
      setModalResumen(false); setEditandoPedido(false);
      setEtapaIngreso(ingreso.fechaRecepcion || ingreso.estado === "confirmado" ? "recepcion" : "pedido");
      setClaveOperacion("");
      setPartidaId(ingreso.partidas?.[0]?.id ?? 0);
      setValorGestion(""); setMotivoGestion(""); setClaveGestion(""); setMensajeGestion("");
      setVistaIngreso("ingreso");
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos abrir el ingreso. Reintentá.");
    }
  }

  async function ejecutarGestion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!borradorId || ocupado || !confirmado) return;
    const clave = claveGestion || crypto.randomUUID();
    setClaveGestion(clave);
    const valorNuevo = campoCorreccion === "cantidad" ? Number(valorGestion) : valorGestion;
    const body = gestion === "anulacion" ? { motivo: motivoGestion.trim(), claveOperacion: clave }
      : gestion === "correcciones" ? { partidaId, campo: campoCorreccion, valorNuevo,
        motivo: motivoGestion.trim(), claveOperacion: clave }
        : { partidaId, cantidad: Number(valorGestion), motivo: motivoGestion.trim(), claveOperacion: clave };
    if (!window.confirm(`¿Registrar ${gestion.replaceAll("-", " ")} en el ingreso #${borradorId}?`)) return;
    setOcupado(true); setError(""); setMensajeGestion("");
    try {
      await apiFetchAdmin(`/compras/${borradorId}/${gestion}`, { method: "POST", body: JSON.stringify(body) });
      const ingreso = await apiFetchAdmin<CompraResumen>(`/compras/${borradorId}`);
      setRevision(ingreso);
      setLista(await apiFetchAdmin<PaginaCompras>(rutaPagina(paginaActualRef.current)));
      setMensajeGestion("Operación registrada. Revisá los eventos y saldos actualizados.");
      setClaveGestion(crypto.randomUUID()); setValorGestion(""); setMotivoGestion("");
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos confirmar la operación. Revisá el ingreso y reintentá con la misma clave.");
    } finally { setOcupado(false); }
  }

  async function crearProducto(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    setError("");
    try {
      const creado = await apiFetchAdmin<Producto>("/compras/productos", {
        method: "POST",
        body: JSON.stringify({ nombre: productoNuevo.nombre, precio: Number(productoNuevo.precio), categoriaId: productoNuevo.categoriaId }),
      });
      setProductoCreado(`Ficha ${creado.nombre} creada sin publicar. Agregá una variante con stock cero desde Productos.`);
      setProductos(await apiFetchAdmin<Producto[]>("/productos?admin=true"));
      setProductoNuevo({ nombre: "", precio: "", categoriaId: 0 });
    } catch (causa) {
      setError(causa instanceof ApiError ? causa.message : "No pudimos crear la ficha. Reintentá.");
    } finally {
      setOcupado(false);
    }
  }

  const variantes = productos.flatMap((producto) => producto.talles.map((variante) => ({
    id: variante.id,
    etiqueta: `${producto.nombre} · ${variante.talle.valor} · ${variante.color.nombre}`,
    producto: producto.nombre,
    talle: variante.talle.valor,
    color: variante.color.nombre,
    hex: variante.color.hex,
  })));
  const confirmado = revision?.estado === "confirmado";
  const editando = etapaIngreso === "pedido" || editandoPedido;
  const paginas = Math.ceil((lista?.total ?? 0) / LIMITE_COMPRAS);

  return <div id="ingresos" className="space-y-6 scroll-mt-6">
    {error && <div role="alert" className="border border-red-700 bg-red-50 p-4 text-sm text-red-800">
      {error} <button type="button" className="ml-3 underline" onClick={cargar}>Reintentar carga</button>
    </div>}
    {vistaIngreso === "lista" && (cargando ? <p role="status">Cargando compras…</p> : <section className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="font-epilogue text-xl font-black uppercase">Pedidos e ingresos</h2>
          <p className="mt-1 text-sm text-neutral-600">Prepará pedidos y registrá la recepción cuando llegue la mercadería.</p></div>
        <button type="button" className="rounded bg-black px-4 py-2 text-sm font-semibold text-white" onClick={() => {
          posicionListaRef.current = window.scrollY;
           setBorradorId(null); setEntrada({ proveedorId: 0, fechaCompra: fechaHoy(), fechaEsperada: "", lineas: [nuevaLinea()], gastosAdicionales: [] });
           setRevision(null); setClaveOperacion(""); setEtapaIngreso("pedido"); setEditandoPedido(false);
           setModalResumen(false); setBusquedasVariantes({}); setSelectorVariante(null); setVistaIngreso("ingreso");
        }}>Nuevo pedido</button>
      </div>
      {lista?.datos.length === 0 ? <p className="mt-5 rounded bg-neutral-50 p-4 text-sm text-neutral-600">Aún no hay ingresos.</p> : <ul className="mt-5 divide-y divide-neutral-200 border-t border-neutral-200">
        {lista?.datos.map((ingreso) => <li key={ingreso.id}>
          <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 py-4 text-left text-sm hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black" onClick={() => abrir(ingreso.id)}>
            <span><strong>Ingreso #{ingreso.id}</strong><span className="ml-3 text-neutral-600">{ingreso.proveedor?.nombre ?? `Proveedor #${ingreso.proveedorId}`}</span></span>
            <span className="flex items-center gap-3"><span className="text-neutral-600">{ingreso.fechaRecepcion ? `Recibido ${ingreso.fechaRecepcion.slice(0, 10)}` : `Esperado ${ingreso.fechaEsperada.slice(0, 10)}`}</span>
              <span className="rounded-full bg-neutral-100 px-3 py-1 font-semibold">{ingreso.estado === "borrador" ? "Pendiente de recepción" : ingreso.estado}</span></span>
          </button>
        </li>)}
      </ul>}
      {paginas > 1 && <nav aria-label="Páginas de pedidos" className="mt-5 flex items-center justify-between border-t border-neutral-200 pt-4 text-sm">
        <button type="button" disabled={pagina <= 1 || cargandoPagina} onClick={() => void cargarPagina(pagina - 1)} className="font-semibold underline disabled:opacity-40">Anterior</button>
        <span>Página {pagina} de {paginas} · {lista?.total} pedidos</span>
        <button type="button" disabled={pagina >= paginas || cargandoPagina} onClick={() => void cargarPagina(pagina + 1)} className="font-semibold underline disabled:opacity-40">Siguiente</button>
      </nav>}
    </section>)}

    {vistaIngreso === "ingreso" && <><button type="button" className="text-sm font-semibold underline" onClick={volverIngresos}>Volver a ingresos</button>
    <section className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
      <h2 ref={tituloIngresoRef} tabIndex={-1} className="scroll-mt-24 font-epilogue text-xl font-black uppercase">{borradorId ? `Pedido #${borradorId}` : "Nuevo pedido"}</h2>
      <p className="mt-2 max-w-2xl text-sm text-neutral-600">Primero registrá lo encargado. Cuando llegue, completá la recepción y revisá qué ingresará al stock.</p>
      <ol className="mt-5 grid gap-2 text-sm sm:grid-cols-3" aria-label="Etapas de la compra">
        <li className={`rounded p-3 ${etapaIngreso === "pedido" ? "bg-black text-white" : "bg-neutral-100"}`}>1. Pedido al proveedor</li>
        <li className={`rounded p-3 ${etapaIngreso === "recepcion" && !confirmado ? "bg-black text-white" : "bg-neutral-100"}`}>2. Revisar recepción</li>
        <li className={`rounded p-3 ${confirmado ? "bg-black text-white" : "bg-neutral-100"}`}>3. Confirmado</li>
      </ol>
       {borradorId && !confirmado && etapaIngreso === "pedido" && <button type="button" className="mt-5 rounded border border-black px-4 py-2 text-sm font-semibold" onClick={() => {
         setEtapaIngreso("recepcion"); setEditandoPedido(false);
         if (!entrada.fechaRecepcion) cambiarEntrada({ fechaRecepcion: fechaHoy() });
       }}>Registrar llegada</button>}
       {etapaIngreso === "recepcion" && !confirmado && !editandoPedido && <button type="button" className="mt-5 text-sm font-semibold underline" onClick={() => setEditandoPedido(true)}>Editar pedido</button>}
       {!confirmado && <form onSubmit={guardar} className="mt-5 space-y-5">
         <section className="space-y-4 rounded-lg border border-neutral-200 bg-neutral-50 p-5">
         <h3 className="font-epilogue text-lg font-bold">Datos del pedido</h3>
         {editando ? <>
        <label className="block text-sm font-semibold">Proveedor
          <select className={`${campo} mt-1`} value={entrada.proveedorId || ""} onChange={(e) => cambiarEntrada({ proveedorId: Number(e.target.value) })} required disabled={confirmado}>
            <option value="">Seleccioná un proveedor</option>
            {proveedores?.datos.map((proveedor) => <option key={proveedor.id} value={proveedor.id}>{proveedor.nombre}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Fecha del pedido
            <input type="date" className={`${campo} mt-1`} value={entrada.fechaCompra} onChange={(e) => cambiarEntrada({ fechaCompra: e.target.value })} required disabled={confirmado} />
          </label>
           <label className="text-sm font-semibold">Fecha esperada de llegada
            <input type="date" className={`${campo} mt-1`} value={entrada.fechaEsperada} onChange={(e) => cambiarEntrada({ fechaEsperada: e.target.value })} required disabled={confirmado} />
          </label>
         </div>
         </> : <dl className="grid gap-4 text-sm sm:grid-cols-3">
           <div><dt className="text-neutral-500">Proveedor</dt><dd className="mt-1 font-semibold">{proveedores?.datos.find((p) => p.id === entrada.proveedorId)?.nombre ?? `Proveedor #${entrada.proveedorId}`}</dd></div>
           <div><dt className="text-neutral-500">Fecha del pedido</dt><dd className="mt-1 font-semibold">{entrada.fechaCompra.split("-").reverse().join("/")}</dd></div>
           <div><dt className="text-neutral-500">Llegada esperada</dt><dd className="mt-1 font-semibold">{entrada.fechaEsperada.split("-").reverse().join("/")}</dd></div>
         </dl>}
        </section>
        {etapaIngreso === "recepcion" && <label className="block max-w-sm text-sm font-semibold">Fecha real de recepción
          <input type="date" className={`${campo} mt-1`} value={entrada.fechaRecepcion ?? ""} onChange={(e) => cambiarEntrada({ fechaRecepcion: e.target.value })} required disabled={confirmado} />
        </label>}
        <section id="control-mercaderia" className="scroll-mt-24 rounded-lg border border-neutral-200 p-5">
          <h3 className="font-semibold">{etapaIngreso === "pedido" ? "Mercadería encargada" : "Control de mercadería recibida"}</h3>
          <p className="mt-1 text-sm text-neutral-600">{etapaIngreso === "pedido" ? "Indicá lo que pediste y su costo unitario; todavía no se modifica el stock." : "Contá lo que llegó y separá lo fallado. Solo las unidades aptas se sumarán al stock y al costo de mercadería."}</p>
           {entrada.lineas.map((linea, indice) => {
             const varianteElegida = variantes.find((variante) => variante.id === linea.varianteId);
             const opciones = variantes.filter((variante) => variante.etiqueta.toLocaleLowerCase("es").includes((busquedasVariantes[indice] ?? "").toLocaleLowerCase("es")));
             return <div key={indice} className="mt-3 rounded-lg border border-neutral-200 bg-white p-4">
             <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]">
             <div className="relative min-w-0 text-sm"><span className="block text-xs font-semibold">Variante</span>
               {editando ? <>
                 <button type="button" aria-expanded={selectorVariante === indice} onClick={() => setSelectorVariante(selectorVariante === indice ? null : indice)} className={`${campo} mt-1 flex min-h-10 items-center gap-2 text-left`}>
                   {varianteElegida && <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-neutral-400" style={{ backgroundColor: varianteElegida.hex }} />}
                   <span className="truncate">{varianteElegida?.etiqueta ?? "Seleccioná una variante"}</span><span aria-hidden="true" className="ml-auto">⌄</span>
                 </button>
                 {selectorVariante === indice && <div className="absolute z-20 mt-1 w-full rounded border border-neutral-300 bg-white p-2 shadow-lg">
                   <input autoFocus aria-label="Buscar variante" placeholder="Buscar producto, talle o color" className={campo} value={busquedasVariantes[indice] ?? ""} onChange={(e) => setBusquedasVariantes({ ...busquedasVariantes, [indice]: e.target.value })} />
                   <div className="mt-2 max-h-52 overflow-y-auto">{opciones.length ? opciones.map((variante) => <button key={variante.id} type="button" onClick={() => {
                     cambiarLinea(indice, { varianteId: variante.id }); setSelectorVariante(null);
                   }} className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-neutral-100 focus:bg-neutral-100">
                     <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-neutral-400" style={{ backgroundColor: variante.hex }} />
                     <span className="min-w-0"><strong>{variante.producto}</strong> · Talle {variante.talle} · {variante.color}</span>
                   </button>) : <p className="p-2 text-sm text-neutral-500">No hay variantes que coincidan.</p>}</div>
                 </div>}
               </> : <p className="mt-1 flex min-h-10 items-center gap-2 font-semibold">{varianteElegida && <span aria-hidden="true" className="h-4 w-4 rounded-full border border-neutral-400" style={{ backgroundColor: varianteElegida.hex }} />}{varianteElegida?.etiqueta ?? `Variante #${linea.varianteId}`}</p>}
             </div>
             {editando ? <label className="text-xs font-semibold">Cantidad encargada
               <input type="number" min={1} step={1} placeholder="Ej.: 5" className={`${campo} mt-1`} value={linea.cantidadEsperada} onChange={(e) => cambiarLinea(indice, { cantidadEsperada: e.target.value === "" ? "" : Number(e.target.value) })} required />
             </label> : <div className="text-sm"><span className="text-neutral-500">Encargadas</span><p className="mt-1 font-semibold">{linea.cantidadEsperada}</p></div>}
             {editando ? <label className="text-xs font-semibold">Costo unitario
               <input type="text" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" placeholder="Ej.: 100.00" className={`${campo} mt-1`} value={linea.costoUnitario} onChange={(e) => cambiarLinea(indice, { costoUnitario: e.target.value })} required />
             </label> : <div className="text-sm"><span className="text-neutral-500">Costo unitario</span><p className="mt-1 font-semibold">${linea.costoUnitario}</p></div>}
             </div>
             {etapaIngreso === "recepcion" && <div className="mt-4 grid gap-4 border-t border-neutral-200 pt-4 sm:grid-cols-2">
               <label className="text-xs font-semibold">Unidades que llegaron
                 <input type="number" min={0} step={1} placeholder="Ej.: 8" className={`${campo} mt-1`} value={linea.cantidadLlegada ?? ""} onChange={(e) => cambiarLinea(indice, { cantidadLlegada: e.target.value === "" ? "" : Number(e.target.value) })} required />
               </label>
               <label className="text-xs font-semibold">Unidades falladas
                 <input type="number" min={0} max={linea.cantidadLlegada === "" ? undefined : linea.cantidadLlegada} step={1} placeholder="0 si ninguna" className={`${campo} mt-1`} value={linea.cantidadFallada ?? ""} onChange={(e) => cambiarLinea(indice, { cantidadFallada: e.target.value === "" ? "" : Number(e.target.value) })} />
               </label>
             </div>}
             {editando && <button type="button" className="mt-3 text-xs underline disabled:opacity-40" disabled={entrada.lineas.length === 1} onClick={() => cambiarEntrada({ lineas: entrada.lineas.filter((_, posicion) => posicion !== indice) })}>Quitar variante</button>}
           </div>})}
           {editando && <button type="button" className="mt-4 text-sm font-semibold underline" onClick={() => cambiarEntrada({ lineas: [...entrada.lineas, nuevaLinea()] })}>Agregar variante</button>}
        </section>
        {editando ? <details className="rounded-lg border border-neutral-200 p-5">
          <summary className="cursor-pointer font-semibold">Gastos adicionales (opcional)</summary>
          {(entrada.gastosAdicionales ?? []).map((gasto, indice) => <div key={indice} className="mt-3 grid gap-3 sm:grid-cols-[2fr_1fr_auto]">
            <label className="text-xs font-semibold">Concepto
              <input className={`${campo} mt-1`} value={gasto.concepto} onChange={(e) => cambiarGasto(indice, { concepto: e.target.value })} required disabled={confirmado} />
            </label>
            <label className="text-xs font-semibold">Importe
              <input type="text" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" className={`${campo} mt-1`} value={gasto.importe} onChange={(e) => cambiarGasto(indice, { importe: e.target.value })} required disabled={confirmado} />
            </label>
            {!confirmado && <button type="button" className="self-end text-xs underline" onClick={() => cambiarEntrada({ gastosAdicionales: (entrada.gastosAdicionales ?? []).filter((_, posicion) => posicion !== indice) })}>Quitar</button>}
          </div>)}
          {!confirmado && <button type="button" className="mt-3 text-sm underline" onClick={() => cambiarEntrada({ gastosAdicionales: [...(entrada.gastosAdicionales ?? []), nuevoGasto()] })}>Agregar gasto</button>}
        </details> : (entrada.gastosAdicionales?.length ?? 0) > 0 && <div className="rounded-lg border border-neutral-200 p-5 text-sm">
          <h3 className="font-semibold">Gastos adicionales</h3>
          <ul className="mt-2 space-y-1">{entrada.gastosAdicionales?.map((gasto, indice) => <li key={indice}>{gasto.concepto}: ${gasto.importe}</li>)}</ul>
        </div>}
        <button disabled={ocupado} className="bg-black px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{ocupado ? "Guardando…" : etapaIngreso === "pedido" ? "Guardar pedido" : "Guardar y revisar recepción"}</button>
      </form>}
      {confirmado && revision && <div className="mt-6 space-y-5 rounded-lg border border-neutral-200 bg-neutral-50 p-5">
        <div><h3 className="font-epilogue text-lg font-bold">Recepción confirmada</h3><p className="mt-1 text-sm text-neutral-600">Solo las unidades aptas encargadas se incorporaron al stock.</p></div>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-neutral-500">Proveedor</dt><dd className="font-semibold">{proveedores?.datos.find((p) => p.id === revision.proveedorId)?.nombre ?? `Proveedor #${revision.proveedorId}`}</dd></div>
          <div><dt className="text-neutral-500">Pedido</dt><dd className="font-semibold">{revision.fechaCompra.slice(0, 10).split("-").reverse().join("/")}</dd></div>
          <div><dt className="text-neutral-500">Recibido</dt><dd className="font-semibold">{revision.fechaRecepcion?.slice(0, 10).split("-").reverse().join("/")}</dd></div>
        </dl>
        <ul className="divide-y border-y border-neutral-200 text-sm">{revision.lineas.filter((linea) => linea.activo).map((linea) => <li key={linea.id} className="flex flex-wrap justify-between gap-2 py-3">
          <span className="font-semibold">{variantes.find((v) => v.id === linea.varianteId)?.etiqueta ?? `Variante #${linea.varianteId}`}</span>
          <span>{linea.cantidad} a stock · {linea.cantidadLlegada} llegaron · {Math.max(0, linea.cantidadLlegada - linea.cantidadEsperada)} excedentes · {linea.cantidadFallada} falladas · {Math.max(0, linea.cantidadEsperada - linea.cantidadLlegada)} faltantes</span>
        </li>)}</ul>
        <p className="text-sm">Total desembolsado: <strong>${revision.totalDesembolso}</strong></p>
      </div>}
      {modalResumen && revision && !confirmado && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="presentation">
        <div role="dialog" aria-modal="true" aria-labelledby="titulo-resumen-recepcion" onKeyDown={(e) => { if (e.key === "Escape" && !ocupado) setModalResumen(false); }} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <h3 id="titulo-resumen-recepcion" className="font-epilogue text-lg font-black uppercase">Confirmar recepción</h3>
        <p className="mt-2 text-sm text-neutral-600">Revisá faltantes, falladas y excedentes antes de confirmar. Solo las unidades aptas encargadas aumentarán el stock y el importe de mercadería; el excedente se resuelve fuera de la aplicación.</p>
        <ul className="mt-4 divide-y border-y border-neutral-200 text-sm">
          {revision.lineas.filter((linea) => linea.activo).map((linea) => <li key={linea.id} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <span className="font-semibold">{variantes.find((variante) => variante.id === linea.varianteId)?.etiqueta ?? `Variante #${linea.varianteId}`}</span>
            <span>Encargadas: {linea.cantidadEsperada} · Llegaron: {linea.cantidadLlegada} · Faltan: {Math.max(0, linea.cantidadEsperada - linea.cantidadLlegada)} · Excedente: {Math.max(0, linea.cantidadLlegada - linea.cantidadEsperada)} · Falladas: {linea.cantidadFallada} · A stock: {linea.cantidad}{Math.max(0, linea.cantidadLlegada - linea.cantidadFallada - linea.cantidad) > 0 ? ` · Aptas fuera de stock: ${linea.cantidadLlegada - linea.cantidadFallada - linea.cantidad}` : ""}</span>
          </li>)}
        </ul>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt>Mercadería apta</dt><dd className="font-semibold">${revision.importeMercaderia}</dd></div>
          <div><dt>Gastos</dt><dd className="font-semibold">${revision.gastosAdicionales}</dd></div>
          <div><dt>Total desembolsado</dt><dd className="font-semibold">${revision.totalDesembolso}</dd></div>
        </dl>
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button ref={volverModalRef} type="button" disabled={ocupado} onClick={() => setModalResumen(false)} className="border border-neutral-400 px-5 py-2 text-sm font-semibold disabled:opacity-50">Volver a corregir</button>
          <button type="button" disabled={ocupado} onClick={confirmar} className="bg-black px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{ocupado ? "Confirmando…" : "Confirmar recepción"}</button>
        </div>
        </div>
      </div>}
      {confirmado && revision && !revision.partidas?.length && <p className="mt-6 rounded bg-neutral-50 p-4 text-sm text-neutral-600">No se generaron partidas aptas para ajustar o devolver desde inventario.</p>}
      {confirmado && revision && !!revision.partidas?.length && <details className="mt-8 rounded border border-neutral-200 bg-neutral-50 p-5" aria-label="Gestiones posteriores a la recepción">
        <summary className="cursor-pointer font-semibold">Ajustes excepcionales posteriores</summary>
        <h3 className="font-epilogue text-lg font-black uppercase">Gestiones de una recepción ya confirmada</h3>
        <p className="mt-2 text-sm">Los faltantes y falladas detectados al recibir ya quedaron registrados antes de confirmar. Esta sección solo ajusta partidas aptas confirmadas; las unidades comprometidas no pueden retirarse.</p>
        <form onSubmit={ejecutarGestion} className="mt-4 grid gap-3">
          <label className="text-sm">Operación
            <select className={`${campo} mt-1`} value={gestion} onChange={(e) => { setGestion(e.target.value as typeof gestion); setClaveGestion(""); setValorGestion(""); }}>
              <option value="correcciones">Ajustar registro confirmado</option><option value="devoluciones-proveedor">Devolver unidades aptas después</option><option value="anulacion">Anular ingreso</option>
            </select>
          </label>
          {gestion !== "anulacion" && <label className="text-sm">Partida
            <select className={`${campo} mt-1`} value={partidaId || ""} onChange={(e) => { setPartidaId(Number(e.target.value)); setClaveGestion(""); }} required>
              <option value="">Seleccioná una partida</option>
              {revision.partidas?.map((partida) => <option key={partida.id} value={partida.id}>#{partida.id} · variante #{partida.varianteId} · {partida.cantidadOriginal} unidades · costo ${partida.costoUnitario ?? "desconocido"}</option>)}
            </select>
          </label>}
          {gestion === "correcciones" && <label className="text-sm">Campo
            <select className={`${campo} mt-1`} value={campoCorreccion} onChange={(e) => { setCampoCorreccion(e.target.value as typeof campoCorreccion); setValorGestion(""); setClaveGestion(""); }}>
              <option value="cantidad">Cantidad original</option><option value="costoUnitario">Costo unitario</option>
            </select>
          </label>}
          {gestion !== "anulacion" && <label className="text-sm">{gestion === "correcciones" ? "Valor nuevo" : "Cantidad a devolver"}
            <input className={`${campo} mt-1`} type={gestion === "devoluciones-proveedor" || campoCorreccion === "cantidad" ? "number" : "text"}
              min={gestion === "devoluciones-proveedor" ? 1 : 0} step={1} value={valorGestion}
              onChange={(e) => { setValorGestion(e.target.value); setClaveGestion(""); }} required />
          </label>}
          <label className="text-sm">Motivo
            <textarea className={`${campo} mt-1`} value={motivoGestion} onChange={(e) => { setMotivoGestion(e.target.value); setClaveGestion(""); }} maxLength={500} required />
          </label>
          <button disabled={ocupado || !motivoGestion.trim() || (gestion !== "anulacion" && (!partidaId || !valorGestion))}
            className="w-fit border border-black px-4 py-2 text-sm font-bold disabled:opacity-40">{ocupado ? "Registrando…" : "Revisar y registrar"}</button>
        </form>
        {mensajeGestion && <p role="status" className="mt-3 text-sm">{mensajeGestion}</p>}
        {!!revision.correcciones?.length && <ul className="mt-4 text-sm">{revision.correcciones.map((item) => <li key={item.id}>Corrección #{item.id} · {item.campo} · {item.valorAnterior} → {item.valorNuevo} · {item.motivo}</li>)}</ul>}
        {!!revision.devolucionesProveedor?.length && <ul className="mt-4 text-sm">{revision.devolucionesProveedor.map((item) => <li key={item.id}>Devolución #{item.id} · partida #{item.partidaId} · {item.cantidad} unidades · {item.motivo}</li>)}</ul>}
      </details>}
    </section></>}

    <details className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
      <summary className="cursor-pointer font-epilogue text-lg font-black uppercase">Crear ficha desde Compras</summary>
      <p className="mt-2 text-sm text-neutral-600">La ficha nace sin publicar y sin stock. Luego agregá sus variantes con stock cero desde Productos.</p>
      <form onSubmit={crearProducto} className="mt-4 grid gap-3 sm:grid-cols-4">
        <label className="text-xs font-semibold">Nombre
          <input className={`${campo} mt-1`} value={productoNuevo.nombre} onChange={(e) => setProductoNuevo({ ...productoNuevo, nombre: e.target.value })} required />
        </label>
        <label className="text-xs font-semibold">Precio de venta
          <input type="number" min={0} step="0.01" className={`${campo} mt-1`} value={productoNuevo.precio} onChange={(e) => setProductoNuevo({ ...productoNuevo, precio: e.target.value })} required />
        </label>
        <label className="text-xs font-semibold">Categoría
          <select className={`${campo} mt-1`} value={productoNuevo.categoriaId || ""} onChange={(e) => setProductoNuevo({ ...productoNuevo, categoriaId: Number(e.target.value) })} required>
            <option value="">Seleccioná</option>
            {categorias.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>)}
          </select>
        </label>
        <button disabled={ocupado} className="self-end bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Crear ficha</button>
      </form>
      {productoCreado && <p role="status" className="mt-3 text-sm">{productoCreado} <Link href="/admin/productos" className="underline">Ir a Productos</Link></p>}
    </details>
    <AdminInformes proveedores={proveedores?.datos.map((proveedor) => ({ id: proveedor.id, nombre: proveedor.nombre })) ?? []} />
  </div>;
}
