import { useEffect, useState } from "react";
import { TrashIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

type DetalleCarrito = {
  id_detalle: number;
  tipo: string;
  id_alojamiento: number | null;
  id_vuelo: number | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
};

type Carrito = {
  id_carrito: number;
  estado: string;
  total: number;
  detalles: DetalleCarrito[];
};

const API_URL = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

export default function CarritoCompras() {
  const user = getUserFromToken();

  const getSafeUserId = () => {
    if (!user?.id) return null;
    const raw = String(user.id);
    const main = raw.includes(":") ? raw.split(":")[0] : raw;
    const n = Number(main);
    return Number.isNaN(n) ? main : n;
  };

  const [carrito, setCarrito] = useState<Carrito | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [modalMensaje, setModalMensaje] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [cards, setCards] = useState<any[]>([]);
  const [paypals, setPaypals] = useState<any[]>([]);
  const [loadingMethods, setLoadingMethods] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<{
    type: "TARJETA" | "PAYPAL";
    id: number;
  } | null>(null);
  const [pinSent, setPinSent] = useState(false);
  const [pin, setPin] = useState("");
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [cupon, setCupon] = useState("");
  const [cuponInfo, setCuponInfo] = useState<any>(null);
  const [compraRealizada, setCompraRealizada] = useState<DetalleCarrito[]>([]);

  // ===============================
  // CARGAR CARRITO
  // ===============================
  const cargarCarrito = async () => {
    const uid = getSafeUserId();
    if (!uid) {
      setError("Usuario no autenticado");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/carrito/${uid}`);
      const data = await res.json();

      if (data.success) {
        setCarrito(data.carrito);
        setError(null);
      } else {
        setCarrito(null);
      }
    } catch {
      setError("Error al cargar el carrito");
    } finally {
      setLoading(false);
    }
  };

  // ===============================
  // ELIMINAR ITEM
  // ===============================
  const eliminarItem = async (idDetalle: number) => {
    await fetch(`${API_URL}/carrito/detalle/eliminar/${idDetalle}`, {
      method: "DELETE",
    });
    cargarCarrito();
  };

  // ===============================
  // PROCEDER AL PAGO
  // ===============================
  const loadPaymentMethods = async () => {
    const uid = getSafeUserId();
    if (!uid) return;
    setLoadingMethods(true);
    try {
      const [tRes, pRes] = await Promise.all([
        fetch(`${API_URL}/clientes/${uid}/tarjetas`),
        fetch(`${API_URL}/clientes/${uid}/paypal`),
      ]);

      const tJson = await tRes.json().catch(() => null);
      const pJson = await pRes.json().catch(() => null);

      setCards(Array.isArray(tJson?.data) ? tJson.data : []);
      setPaypals(Array.isArray(pJson?.data) ? pJson.data : []);
    } catch (e) {
      setCards([]);
      setPaypals([]);
    } finally {
      setLoadingMethods(false);
    }
  };

  const procederAlPago = async () => {
    const uid = getSafeUserId();
    if (!uid) return;
    await loadPaymentMethods();
    setSelectedPayment(null);
    setShowPaymentModal(true);
  };

  const confirmPayment = async () => {
    const uid = getSafeUserId();
    if (!uid || !selectedPayment)
      return setModalMensaje("Selecciona un método de pago");
    setProcesandoPago(true);
    // helper: intenta parsear JSON, si falla devuelve texto crudo
    const readBody = async (r: Response) => {
      try {
        return await r.json();
      } catch {
        try {
          return await r.text();
        } catch {
          return null;
        }
      }
    };

    try {
      if (selectedPayment.type === "TARJETA") {
        // Guardar items del carrito antes del pago
        const itemsComprados = carrito?.detalles ? [...carrito.detalles] : [];
        
        const res = await fetch(`${API_URL}/carrito/pagar/${uid}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            id_tarjeta: selectedPayment.id,
            cupon: cupon.trim() || undefined 
          }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setModalMensaje(data?.message || "Error al procesar el pago");
        } else {
          setCompraRealizada(itemsComprados);
          if (data?.cupon) {
            setCuponInfo(data.cupon);
          }
          setModalMensaje("Pago realizado con éxito");
          setShowPaymentModal(false);
          setCupon("");
          cargarCarrito();
        }
      } else {
        // PAYPAL: primero enviar PIN (si no enviado), luego verificar PIN y finalmente pagar
        const paypalObj = paypals.find(
          (p) => Number(p.id_paypal) === Number(selectedPayment.id)
        );
        const correo = paypalObj?.email_paypal;
        if (!pinSent) {
          if (!correo) {
            setModalMensaje("Email PayPal no disponible");
          } else {
            setPinLoading(true);
            await fetch(`${API_URL}/cliente/paypal/validar`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ correo }),
            })
              .then((r) => r.json().catch(() => null))
              .then(() => {
                setPinSent(true);
                setPinError(null);
                setModalMensaje(
                  "PIN enviado al correo de PayPal. Ingresa el PIN para continuar."
                );
              })
              .catch(() => setModalMensaje("Error enviando PIN"))
              .finally(() => setPinLoading(false));
          }
        } else {
          // verificar PIN
          if (!pin || pin.trim().length === 0) {
            setPinError("Ingresa el PIN");
            setProcesandoPago(false);
            return;
          }
          setPinLoading(true);
          const vres = await fetch(`${API_URL}/cliente/paypal/verificar`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ correo, pin }),
          });
          const vjson = await readBody(vres);
          setPinLoading(false);

          // Guardar items del carrito antes del pago
          const itemsComprados = carrito?.detalles ? [...carrito.detalles] : [];

          // PIN válido -> pagar con PayPal
          const payRes = await fetch(
            `${API_URL}/clientes/${uid}/pagar/paypal`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ 
                id_paypal: selectedPayment.id,
                cupon: cupon.trim() || undefined 
              }),
            }
          );
          const payJson = await readBody(payRes);
          if (!payRes.ok) {
            const serverMsg =
              (payJson && typeof payJson === "object" && payJson.message) ||
              (typeof payJson === "string" ? payJson : null);
            setModalMensaje(
              serverMsg || "Error al procesar el pago con PayPal"
            );
          } else {
            setCompraRealizada(itemsComprados);
            if (payJson && typeof payJson === "object" && payJson.cupon) {
              setCuponInfo(payJson.cupon);
            }
            setModalMensaje("✅ Pago con PayPal realizado con éxito");
            setShowPaymentModal(false);
            setPinSent(false);
            setPin("");
            setCupon("");
            cargarCarrito();
          }
        }
      }
    } catch (e) {
      setModalMensaje("Error de conexión con el servidor");
    } finally {
      setProcesandoPago(false);
    }
  };

  useEffect(() => {
    cargarCarrito();
  }, []);

  // ===============================
  // RENDER
  // ===============================
  if (loading) {
    return (
      <main className="min-h-screen bg-slate-900 text-white pt-28 px-6 text-center">
        Cargando carrito...
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-900 text-white pt-28 px-6 text-center text-red-400">
        {error}
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-900 text-white pt-28 px-6">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">🛒 Carrito de Compras</h1>

        {(!carrito || !carrito.detalles || carrito.detalles.length === 0) && (
          <div className="bg-white/5 p-10 rounded-xl text-center">
            Tu carrito está vacío
          </div>
        )}

        {carrito && carrito.detalles && carrito.detalles.length > 0 && (
          <>
            <div className="space-y-4">
              {carrito.detalles.map((detalle) => (
                <div
                  key={detalle.id_detalle}
                  className="flex justify-between bg-white/5 p-5 rounded-xl"
                >
                  <div>
                    <h2 className="font-semibold">
                      {detalle.tipo === "ALOJAMIENTO"
                        ? `Alojamiento #${detalle.id_alojamiento}`
                        : `Vuelo #${detalle.id_vuelo}`}
                    </h2>
                    <p className="text-sm text-slate-400">
                      Q{detalle.precio_unitario.toFixed(2)} c/u
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span>Q{detalle.subtotal.toFixed(2)}</span>
                    <button
                      onClick={() => eliminarItem(detalle.id_detalle)}
                      className="text-red-400"
                    >
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between bg-white/10 p-6 rounded-xl mt-6">
              <span>Total</span>
              <span className="text-2xl font-bold text-sky-400">
                Q{carrito.total.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={procederAlPago}
                disabled={procesandoPago}
                className="px-6 py-3 rounded-full bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
              >
                {procesandoPago ? "Procesando..." : "Proceder al pago"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* ===============================
           MODAL DE MENSAJES
         =============================== */}
      {modalMensaje && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-60">
          <div className="bg-slate-800 rounded-xl p-6 max-w-md w-full text-center">
            <h2 className="text-xl font-bold mb-4">Información de pago</h2>

            <p className="text-slate-300 mb-6">{modalMensaje}</p>

            {/* Mostrar items comprados */}
            {compraRealizada.length > 0 && (
              <div className="bg-white/5 rounded-lg p-4 mb-4 text-left">
                <h3 className="text-sky-400 font-semibold mb-3">Resumen de compra</h3>
                <div className="text-sm text-slate-300 space-y-2">
                  {compraRealizada.map((item) => (
                    <div key={item.id_detalle} className="flex justify-between py-1 border-b border-white/10">
                      <span>
                        {item.tipo === "ALOJAMIENTO" 
                          ? `Alojamiento #${item.id_alojamiento}` 
                          : `Vuelo #${item.id_vuelo}`}
                      </span>
                      <span className="font-semibold">Q{item.subtotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mostrar información del cupón aplicado */}
            {cuponInfo && (
              <div className="bg-white/5 rounded-lg p-4 mb-4 text-left">
                <h3 className="text-sky-400 font-semibold mb-3">Información del descuento</h3>
                <div className="text-sm text-slate-300 space-y-2">
                  {cuponInfo.item_con_descuento && (
                    <>
                      <div className="pb-2 border-b border-white/10">
                        <p className="text-slate-400 mb-1">Item con descuento:</p>
                        <p className="font-semibold">
                          {cuponInfo.item_con_descuento.tipo} ID: {" "}
                          {cuponInfo.item_con_descuento.id_alojamiento || cuponInfo.item_con_descuento.id_vuelo}
                        </p>
                      </div>
                      
                      <div className="pb-2 border-b border-white/10">
                        <p className="text-slate-400 mb-1">Cupón aplicado:</p>
                        <p className="font-semibold">{cuponInfo.codigo}</p>
                      </div>
                      
                      <div className="pb-2 border-b border-white/10">
                        <p className="text-slate-400 mb-1">Descuento:</p>
                        <p className="font-semibold">
                          {cuponInfo.item_con_descuento.porcentaje_descuento}% = Q{cuponInfo.descuento_aplicado?.toFixed(2)}
                        </p>
                      </div>
                      
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-slate-400">Total original:</span>
                          <span className="font-semibold">Q{cuponInfo.total_original?.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300 font-medium">Total con descuento:</span>
                          <span className="font-bold text-green-400 text-base">Q{(cuponInfo.total_original - cuponInfo.descuento_aplicado)?.toFixed(2)}</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setModalMensaje(null);
                setCuponInfo(null);
                setCompraRealizada([]);
              }}
              className="px-6 py-2 rounded-full bg-sky-600 hover:bg-sky-700"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}

      {/* PAYMENT METHODS MODAL */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-white/5 rounded-xl p-6 max-w-2xl w-full text-white">
            <h2 className="text-xl font-semibold mb-4">
              Selecciona método de pago
            </h2>

            {loadingMethods ? (
              <div>Cargando métodos...</div>
            ) : (
              <div className="grid gap-4">
                <div>
                  <h3 className="text-sm text-slate-300 mb-2">Tarjetas</h3>
                  {cards.length === 0 && (
                    <div className="text-sm">No hay tarjetas registradas</div>
                  )}
                  {cards.map((t) => (
                    <label
                      key={t.id_tarjeta}
                      className="flex items-center gap-3 p-3 rounded-md hover:bg-white/5"
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={
                          selectedPayment?.type === "TARJETA" &&
                          selectedPayment.id === Number(t.id_tarjeta)
                        }
                        onChange={() =>
                          setSelectedPayment({
                            type: "TARJETA",
                            id: Number(t.id_tarjeta),
                          })
                        }
                      />
                      <div className="flex-1">
                        <div className="text-sm font-semibold">
                          {t.marca} {t.numero_mask}
                        </div>
                        <div className="text-xs text-slate-400">
                          {t.nombre_titular} • Exp {t.fecha_expiracion}
                        </div>
                      </div>
                      <div className="text-sm text-slate-300">
                        Saldo: Q{Number(t.saldo).toFixed(2)}
                      </div>
                    </label>
                  ))}
                </div>

                <div>
                  <h3 className="text-sm text-slate-300 mb-2">PayPal</h3>
                  {paypals.length === 0 && (
                    <div className="text-sm">No hay cuentas PayPal</div>
                  )}
                  {paypals.map((p) => (
                    <label
                      key={p.id_paypal}
                      className="flex items-center gap-3 p-3 rounded-md hover:bg-white/5"
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={
                          selectedPayment?.type === "PAYPAL" &&
                          selectedPayment.id === Number(p.id_paypal)
                        }
                        onChange={() =>
                          setSelectedPayment({
                            type: "PAYPAL",
                            id: Number(p.id_paypal),
                          })
                        }
                      />
                      <div className="flex-1">
                        <div className="text-sm font-semibold">
                          {p.email_paypal}
                        </div>
                        <div className="text-xs text-slate-400">
                          PayPal ID: {p.id_paypal}
                        </div>
                      </div>
                    </label>
                  ))}
                  {selectedPayment?.type === "PAYPAL" && (
                    <div className="mt-3 p-3 bg-white/3 rounded-md">
                      {!pinSent ? (
                        <p className="text-sm text-slate-300">
                          Al confirmar, se enviará un PIN al correo PayPal
                          seleccionado. Luego deberás ingresarlo para verificar
                          y completar el pago.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          <label className="text-sm">
                            Ingresa el PIN recibido
                          </label>
                          <input
                            value={pin}
                            onChange={(e) => {
                              setPin(e.target.value);
                              setPinError(null);
                            }}
                            className="w-full rounded-md px-3 py-2 text-slate-900"
                            placeholder="PIN"
                          />
                          {pinError && (
                            <p className="text-xs text-rose-400">{pinError}</p>
                          )}
                          {pinLoading && (
                            <p className="text-xs text-slate-300">
                              Verificando...
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* CAMPO DE CUPÓN */}
                <div className="mt-4 p-4 bg-white/5 rounded-lg">
                  <label className="text-sm text-slate-300 mb-2 block">
                    Código de cupón (opcional)
                  </label>
                  <input
                    type="text"
                    value={cupon}
                    onChange={(e) => setCupon(e.target.value.toUpperCase())}
                    className="w-full rounded-md px-3 py-2 text-slate-900"
                    placeholder="Ej: DESC20"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    Si tienes un cupón de descuento, ingrésalo aquí
                  </p>
                </div>

                <div className="flex justify-end gap-3 mt-4">
                  <button
                    onClick={() => setShowPaymentModal(false)}
                    className="px-4 py-2 rounded-full bg-white/10"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmPayment}
                    disabled={procesandoPago}
                    className="px-4 py-2 rounded-full bg-sky-600"
                  >
                    {procesandoPago ? "Procesando..." : "Pagar"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
