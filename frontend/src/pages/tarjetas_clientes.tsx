import React, { useEffect, useState } from "react";
import Input from "../components/input";
import { Button } from "../components/Button";
import Modal from "../components/Modal";
import { TrashIcon, PencilIcon, PlusIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

type Card = {
  id: string;
  nombre: string;
  numeroMask: string;
  mes: string;
  ano: string;
  saldo: number;
  brand?: string;
};
const luhnCheck = (num: string) => {
  const s = num.replace(/\D/g, "");
  let sum = 0;
  let shouldDouble = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let digit = parseInt(s[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

const currencyFormat = (n: number) => `Q${n.toFixed(2)}`;

const TarjetasClientes: React.FC = () => {
  const [cards, setCards] = useState<Card[]>([]);
  const [nombre, setNombre] = useState("");
  const [numero, setNumero] = useState("");
  const [mes, setMes] = useState("");
  const [ano, setAno] = useState("");
  const [cvc, setCvc] = useState("");
  const [saldoInicial, setSaldoInicial] = useState<number>(1000);
  const [brand, setBrand] = useState<string>("VISA");
  const [methodType, setMethodType] = useState<"TARJETA" | "PAYPAL">("TARJETA");
  const brandOptions = [
    { value: "VISA", label: "VISA" },
    { value: "MASTERCARD", label: "MASTERCARD" },
    { value: "AMERICAN_EXPRESS", label: "AMERICAN EXPRESS" },
  ];
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [showEdit, setShowEdit] = useState<boolean>(false);
  const [editCardId, setEditCardId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState<string>("");
  const [editMes, setEditMes] = useState<string>("");
  const [editAno, setEditAno] = useState<string>("");
  const [editBrand, setEditBrand] = useState<string>("VISA");
  const [showRecharge, setShowRecharge] = useState<boolean>(false);
  const [rechargeCardId, setRechargeCardId] = useState<string | null>(null);
  const [rechargeAmount, setRechargeAmount] = useState<string>("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteTargetType, setDeleteTargetType] = useState<
    "TARJETA" | "PAYPAL"
  >("TARJETA");
  const [showRegister, setShowRegister] = useState<boolean>(false);
  const [paypalEmail, setPaypalEmail] = useState("");
  const [paypals, setPaypals] = useState<any[]>([]);

  const loadCards = async () => {
    const user = getUserFromToken();
    if (!user?.id) {
      setCards([]);
      return;
    }
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/clientes/${user.id}/tarjetas`
      );
      const txt = await resp.text();
      let data: any = null;
      try {
        data = txt ? JSON.parse(txt) : null;
      } catch {
        data = txt;
      }

      const items = Array.isArray(data?.data) ? data.data : [];
      const normalized = items.map((item: any) => {
        let month = "";
        let year = "";
        if (item?.fecha_expiracion) {
          try {
            const d = new Date(String(item.fecha_expiracion));
            if (!isNaN(d.getTime())) {
              month = String(d.getMonth() + 1).padStart(2, "0");
              year = String(d.getFullYear());
            }
          } catch {}
        }

        return {
          id: String(item.id ?? item.id_tarjeta ?? Math.random()),
          nombre: item.nombre_titular ?? item.nombre ?? "",
          numeroMask:
            item.numero_mask ??
            item.numeroMask ??
            item.numero ??
            "**** **** **** 0000",
          mes: month || String(item.mes ?? ""),
          ano: year || String(item.ano ?? ""),
          saldo: Number(item.saldo ?? 0),
          brand: item.marca ?? item.brand ?? "",
        } as Card;
      });

      setCards(normalized);
    } catch (err: any) {
      setCards([]);
    }
  };

  const loadPaypals = async () => {
    const user = getUserFromToken();
    if (!user?.id) return setPaypals([]);
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/clientes/${user.id}/paypal`
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success)
        throw new Error(data?.message || "No se pudieron obtener Paypals");
      setPaypals(Array.isArray(data.data) ? data.data : []);
    } catch (e) {
      setPaypals([]);
    }
  };

  useEffect(() => {
    loadCards();
    loadPaypals();
  }, []);

  const resetMessages = () => {
    setError(null);
    setMensaje(null);
  };

  const handleAddCard = async (e?: React.FormEvent) => {
    e?.preventDefault();
    resetMessages();
    let monthValue = 0;
    let fullYear = "";

    if (methodType === "TARJETA") {
      if (!nombre.trim()) return setError("Ingrese el nombre del titular");
      if (!numero.trim()) return setError("Ingrese el número de tarjeta");
      if (!mes.trim()) return setError("Ingrese el mes de expiración");
      if (!ano.trim()) return setError("Ingrese el año de expiración");
      monthValue = Number(mes);
      if (Number.isNaN(monthValue) || monthValue < 1 || monthValue > 12)
        return setError("Mes inválido - debe estar entre 01 y 12");
      fullYear = ano.length === 2 ? `20${ano}` : ano;
      const yearValue = Number(fullYear);
      if (Number.isNaN(yearValue) || fullYear.length !== 4)
        return setError("Año inválido - debe tener 4 dígitos");
      if (!cvc.trim()) return setError("Ingresa el CVC (usamos como PIN)");
      if (!luhnCheck(numero)) return setError("Número de tarjeta inválido");
    } else {
      // PAYPAL
      if (!paypalEmail.trim()) return setError("Ingresa el correo de PayPal");
      if (!paypalEmail.includes("@"))
        return setError("Ingresa un correo válido");
    }

    const user = getUserFromToken();
    if (!user?.id)
      return setError("Necesitas iniciar sesión para registrar tarjetas");

    const payload: Record<string, unknown> & { tipo: string } = {
      id_cliente: Number(user.id),
      tipo: methodType,
    };
    if (methodType === "TARJETA") {
      const formattedMonth = monthValue.toString().padStart(2, "0");
      const formattedYear = fullYear || (ano.length === 2 ? `20${ano}` : ano);
      Object.assign(payload, {
        numero: numero.replace(/\s+/g, ""),
        nombre_titular: nombre.trim(),
        fecha_expiracion: `${formattedYear}-${formattedMonth}-01`,
        marca: brand,
        saldo: Number(saldoInicial) || 0,
        pin: cvc.trim(),
      });
    } else {
      Object.assign(payload, {
        email_paypal: paypalEmail.trim(),
        saldo: Number(saldoInicial) || 0,
      });
    }

    try {
      let resp;
      let data: any = null;
      if (methodType === "TARJETA") {
        resp = await fetch(`${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/cliente/tarjetas`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const respText = await resp.text();
        try {
          data = JSON.parse(respText);
        } catch {
          data = respText;
        }
        if (!resp.ok || !data?.success)
          throw new Error(data?.message || "No se pudo registrar la tarjeta");

        setMensaje("Tarjeta registrada correctamente.");
        setShowRegister(false);
        setNombre("");
        setNumero("");
        setMes("");
        setAno("");
        setCvc("");
        setSaldoInicial(1000);
        setBrand("VISA");
        await loadCards();
      } else {
        // PAYPAL: antes de crear, verificar que el correo no exista en la lista local
        const emailClean = paypalEmail.trim().toLowerCase();
        const exists = paypals.some(
          (p) => (p.email_paypal || p.email || "").toLowerCase() === emailClean
        );
        if (exists) return setError("El correo PayPal ya está registrado");

        resp = await fetch(`${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/cliente/paypal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const respJson = await resp.json();
        if (!resp.ok || !respJson?.success)
          throw new Error(respJson?.message || "No se pudo registrar PayPal");

        setMensaje("PayPal registrado correctamente");
        // limpiar campos del modal de registro
        setPaypalEmail("");
        setShowRegister(false);
        await loadPaypals();
      }
    } catch (err: any) {
      setError(err.message ?? "Error al registrar la tarjeta");
    } finally {
    }
  };

  const handleDelete = async (id: string) => {
    resetMessages();
    const user = getUserFromToken();
    if (!user?.id) return setError("Necesitas iniciar sesión");
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/clientes/${user.id}/tarjetas/${id}`,
        { method: "DELETE" }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success)
        throw new Error(data?.message || "Error al eliminar");
      const next = cards.filter((c) => c.id !== id);
      setCards(next);
      setMensaje("Tarjeta eliminada");
    } catch (err: any) {
      setError(err.message ?? "Error al eliminar la tarjeta");
    }
  };

  const handleDeletePaypal = async (idPaypal: string) => {
    resetMessages();
    const user = getUserFromToken();
    if (!user?.id) return setError("Necesitas iniciar sesión");
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/clientes/${user.id}/paypal/${idPaypal}`,
        { method: "DELETE" }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success)
        throw new Error(data?.message || "Error al eliminar PayPal");
      const next = paypals.filter((p) => p.id_paypal !== idPaypal);
      setPaypals(next);
      setMensaje("PayPal eliminado correctamente");
      setShowDeleteConfirm(false);
      setDeleteTargetId(null);
    } catch (err: any) {
      setError(err.message ?? "Error al eliminar el PayPal");
    }
  };

  const handleUpdateCard = async () => {
    resetMessages();
    if (!editCardId) return setError("Tarjeta inválida");
    const user = getUserFromToken();
    if (!user?.id) return setError("Necesitas iniciar sesión");
    const payload: any = {};
    if (editNombre) payload.nombre_titular = editNombre;
    if (editBrand) payload.marca = editBrand;
    if (editMes && editAno) {
      const yyyy = editAno.length === 2 ? `20${editAno}` : editAno;
      const mm = editMes.padStart(2, "0");
      payload.fecha_expiracion = `${yyyy}-${mm}-01`;
    }
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/clientes/${user.id}/tarjetas/${editCardId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success)
        throw new Error(data?.message || "Error al actualizar");
      // actualizar en UI
      setCards((prev) =>
        prev.map((c) =>
          c.id === editCardId
            ? {
                ...c,
                nombre: editNombre || c.nombre,
                brand: editBrand || c.brand,
                mes: editMes || c.mes,
                ano: editAno || c.ano,
              }
            : c
        )
      );
      setMensaje("Tarjeta actualizada");
      setShowEdit(false);
      setEditCardId(null);
    } catch (err: any) {
      setError(err.message ?? "Error al actualizar tarjeta");
    }
  };

  const handleRecharge = async () => {
    resetMessages();
    if (!rechargeCardId) return setError("Tarjeta inválida");
    const amount = Number(rechargeAmount);
    if (Number.isNaN(amount) || amount <= 0) return setError("Monto inválido");
    const user = getUserFromToken();
    if (!user?.id) return setError("Necesitas iniciar sesión");
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/clientes/${user.id}/tarjetas/${rechargeCardId}/recargar`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ monto: amount }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success)
        throw new Error(data?.message || "Error al recargar");
      setCards((prev) =>
        prev.map((c) =>
          c.id === rechargeCardId
            ? { ...c, saldo: Number((c.saldo + amount).toFixed(2)) }
            : c
        )
      );
      setMensaje("Saldo recargado correctamente");
      setShowRecharge(false);
      setRechargeCardId(null);
      setRechargeAmount("");
    } catch (err: any) {
      setError(err.message ?? "Error al recargar saldo");
    }
  };

  return (
    <div className="w-full h-full">
      <div className="grid grid-cols-1 gap-6">
        {/* Left: Tarjetas registradas + botón para abrir formulario */}
        <section className="bg-white/5 rounded-2xl p-6 shadow-card-lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-200">
              Tarjetas registradas
            </h3>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setMethodType("TARJETA");
                  setShowRegister(true);
                  setMensaje(null);
                  setError(null);
                }}
                variant={methodType === "TARJETA" ? "primary" : "ghost"}
              >
                Registrar tarjeta
              </Button>
              <Button
                onClick={() => {
                  setMethodType("PAYPAL");
                  setShowRegister(true);
                  setMensaje(null);
                  setError(null);
                }}
                variant={methodType === "PAYPAL" ? "primary" : "ghost"}
              >
                Registrar PayPal
              </Button>
            </div>
          </div>

          {cards.length === 0 ? (
            <div className="text-sm text-slate-300">
              No hay tarjetas. Presiona "Registrar tarjeta" para agregar una o
              elige el metodo de PAYPAL.
            </div>
          ) : (
            <ul className="space-y-3">
              {cards.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between bg-white/5 rounded-xl p-3 text-slate-300"
                >
                  <div>
                    <div className="font-medium text-slate-200">{c.nombre}</div>
                    <div className="text-xs text-slate-300">
                      {c.brand ? (
                        <span className="font-semibold mr-2 text-slate-200">
                          {c.brand}
                        </span>
                      ) : null}
                      {c.numeroMask || "•••• •••• •••• ••••"} • {c.mes}/
                      {c.ano.slice(-2)}
                    </div>
                    <div className="text-sm mt-1">
                      Saldo:{" "}
                      <span className="font-semibold text-slate-200">
                        {currencyFormat(c.saldo)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        className="px-3 py-1 text-sm flex items-center gap-2"
                        onClick={() => {
                          setRechargeCardId(c.id);
                          setRechargeAmount("");
                          setShowRecharge(true);
                          resetMessages();
                        }}
                      >
                        <PlusIcon className="h-4 w-4" />
                        Aumentar saldo
                      </Button>

                      <Button
                        type="button"
                        variant="socio"
                        className="px-3 py-1 text-sm flex items-center gap-2"
                        onClick={() => {
                          setEditCardId(c.id);
                          setEditNombre(c.nombre || "");
                          setEditMes(c.mes || "");
                          setEditAno(c.ano || "");
                          setEditBrand(c.brand || "VISA");
                          setShowEdit(true);
                          resetMessages();
                        }}
                      >
                        <PencilIcon className="h-4 w-4" />
                        Editar
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        className="px-3 py-1 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                        onClick={() => {
                          setDeleteTargetId(c.id);
                          setDeleteTargetType("TARJETA");
                          setShowDeleteConfirm(true);
                        }}
                      >
                        <TrashIcon className="h-4 w-4" />
                        Eliminar
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {/* PayPals del cliente */}
          <div className="mt-6">
            <h4 className="font-semibold mb-2 text-slate-200">
              PayPals registrados
            </h4>
            {paypals.length === 0 ? (
              <div className="text-sm text-slate-300">
                No hay PayPals registrados
              </div>
            ) : (
              <ul className="space-y-3">
                {paypals.map((p) => (
                  <li
                    key={p.id_paypal || p.id_metodo}
                    className="flex items-center justify-between bg-white/5 rounded-xl p-3 text-slate-300"
                  >
                    <div>
                      <div className="font-medium text-slate-200">
                        {p.email_paypal || p.email}
                      </div>
                      <div className="text-sm text-slate-300"></div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        className="px-3 py-1 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                        onClick={() => {
                          setDeleteTargetId(p.id_paypal);
                          setDeleteTargetType("PAYPAL");
                          setShowDeleteConfirm(true);
                        }}
                      >
                        <TrashIcon className="h-4 w-4" />
                        Eliminar
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Modal: recarga */}
      <Modal show={showRecharge} onClose={() => setShowRecharge(false)}>
        <h3 className="text-lg font-semibold mb-4">Aumentar saldo</h3>
        <div className="space-y-3">
          <Input
            label="Monto (Q)"
            labelClassName="text-slate-200"
            type="number"
            value={rechargeAmount}
            onChange={(e) => setRechargeAmount(e.target.value)}
          />
          {error ? <p className="text-rose-300 text-sm">{error}</p> : null}
          {mensaje ? (
            <p className="text-emerald-300 text-sm">{mensaje}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowRecharge(false)}
            >
              Cancelar
            </Button>
            <Button type="button" variant="primary" onClick={handleRecharge}>
              Recargar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: editar tarjeta */}
      <Modal show={showEdit} onClose={() => setShowEdit(false)}>
        <h3 className="text-lg font-semibold mb-4">Editar tarjeta</h3>
        <div className="mb-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-200 text-sm">
          <strong>Advertencia:</strong>
          <div className="mt-1">
            La acción que estás por realizar es definitiva, Por favor verifique
            con cuidado los siguientes campos.
          </div>
        </div>
        <div className="space-y-3">
          <Input
            label="Nombre titular"
            labelClassName="text-slate-200"
            value={editNombre}
            onChange={(e) => setEditNombre(e.target.value)}
          />
          <div>
            <label className="block text-sm font-semibold text-slate-200">
              MARCA
            </label>
            <select
              value={editBrand}
              onChange={(e) => setEditBrand(e.target.value)}
              className="mt-1 w-full rounded-xl border px-3 py-2 bg-slate-800 text-slate-200 border-slate-700 outline-none focus:ring-2 focus:ring-sky-600"
            >
              {brandOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3">
            <Input
              label="Mes"
              labelClassName="text-slate-200"
              placeholder="MM"
              value={editMes}
              onChange={(e) => setEditMes(e.target.value)}
            />
            <Input
              label="Año"
              labelClassName="text-slate-200"
              placeholder="AA o AAAA"
              value={editAno}
              onChange={(e) => setEditAno(e.target.value)}
            />
          </div>
          {error ? <p className="text-rose-300 text-sm">{error}</p> : null}
          {mensaje ? (
            <p className="text-emerald-300 text-sm">{mensaje}</p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowEdit(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleUpdateCard}
              className="flex items-center gap-2"
            >
              <PencilIcon className="h-4 w-4" />
              Guardar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: confirmar eliminación */}
      <Modal
        show={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
      >
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <TrashIcon className="h-5 w-5 text-rose-600" /> Confirmar eliminación
        </h3>
        <p className="text-sm text-slate-300 mb-4">
          Esta acción es permanente y no se puede deshacer.
        </p>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowDeleteConfirm(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            className="bg-gradient-to-r from-rose-600 to-rose-400 text-white px-4 py-2"
            onClick={async () => {
              if (!deleteTargetId) return;
              if (deleteTargetType === "TARJETA") {
                await handleDelete(deleteTargetId);
              } else {
                await handleDeletePaypal(deleteTargetId);
              }
              setShowDeleteConfirm(false);
              setDeleteTargetId(null);
            }}
          >
            Eliminar
          </Button>
        </div>
      </Modal>

      {/* Modal: formulario flotante (se activa desde el botón) */}
      <Modal show={showRegister} onClose={() => setShowRegister(false)}>
        <h3 className="text-lg font-semibold mb-4">
          {methodType === "TARJETA"
            ? "Registrar tarjeta (ficticia)"
            : "Registrar PayPal"}
        </h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddCard();
          }}
          className="space-y-3"
        >
          {methodType === "TARJETA" ? (
            <>
              <div>
                <label className="block text-sm font-semibold text-slate-200">
                  MARCA
                </label>
                <select
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-slate-800 text-slate-200 border-slate-700 outline-none focus:ring-2 focus:ring-sky-600"
                >
                  {brandOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Nombre titular"
                labelClassName="text-slate-200"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
              <Input
                label="Número de tarjeta"
                labelClassName="text-slate-200"
                placeholder="4111 1111 1111 1111"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
              />
              <div className="flex gap-3">
                <Input
                  label="Mes"
                  labelClassName="text-slate-200"
                  placeholder="MM"
                  value={mes}
                  onChange={(e) => setMes(e.target.value)}
                />
                <Input
                  label="Año"
                  labelClassName="text-slate-200"
                  placeholder="AA o AAAA"
                  value={ano}
                  onChange={(e) => setAno(e.target.value)}
                />
                <Input
                  label="CVC"
                  labelClassName="text-slate-200"
                  placeholder="123"
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value)}
                />
              </div>
            </>
          ) : (
            <Input
              label="Correo PayPal"
              labelClassName="text-slate-200"
              placeholder="email@dominio.com"
              value={paypalEmail}
              onChange={(e) => setPaypalEmail(e.target.value)}
            />
          )}

          {error ? <p className="text-rose-300 text-sm">{error}</p> : null}
          {mensaje ? (
            <p className="text-emerald-300 text-sm">{mensaje}</p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowRegister(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Registrar tarjeta
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
export default TarjetasClientes;
