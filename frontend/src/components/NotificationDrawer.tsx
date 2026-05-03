import React, { useEffect } from "react";
import { BellIcon } from "@heroicons/react/20/solid";
import { useNotificationPanel } from "./NotificacionesPanel";

const NotificationDrawer: React.FC = () => {
  const { open, setOpen, notifications, setHasUnread } = useNotificationPanel();

  useEffect(() => {
    if (open) {
      // al abrir el panel, marcar como vistas (no borrar lista)
      setHasUnread(false);
    }
  }, [open, setHasUnread]);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 right-0 h-full w-[360px] max-w-[90vw] bg-white z-50 shadow-2xl transform transition-transform duration-200
        ${open ? "translate-x-0" : "translate-x-full"}`}
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <BellIcon className="h-5 w-5" /> Notificaciones
          </h3>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-3 py-1 text-sm font-semibold bg-slate-100 hover:bg-slate-200"
          >
            Cerrar
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-auto h-[calc(100%-64px)]">
          {notifications && notifications.length > 0 ? (
            notifications.map((n) => (
              <div key={n.id_solicitud} className="rounded-xl border p-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold">
                    {(() => {
                      const e = (n.estado || "").toString().toLowerCase();
                      if (e.startsWith("aprob")) {
                        return (
                          <span className="text-emerald-600">Aprobado</span>
                        );
                      }
                      return <span className="text-rose-600">Rechazado</span>;
                    })()}
                  </div>
                  <div className="text-xs text-slate-500">
                    {n.fecha_respuesta
                      ? new Date(n.fecha_respuesta).toLocaleString()
                      : ""}
                  </div>
                </div>
                {n.comentario_admin && (
                  <div className="mt-2 text-sm text-slate-700">
                    {n.comentario_admin}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="rounded-xl border p-3">
              <p className="text-sm font-semibold">Sin notificaciones</p>
              <p className="text-sm text-slate-600">
                No hay notificaciones recientes.
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default NotificationDrawer;
