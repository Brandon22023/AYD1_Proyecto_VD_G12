import React from "react";
import { getUserFromToken } from "../util/auth";

const PanelCliente: React.FC = () => {
  const user = getUserFromToken();
  const name = (user as any)?.name ?? user?.email ?? "Cliente";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-100 to-white">
      <div className="w-full max-w-6xl mx-auto px-6 pt-16 pb-12">
        <div className="rounded-[36px] border border-white/60 bg-white/90 shadow-[0_40px_120px_rgba(15,23,42,0.15)] backdrop-blur-2xl p-10 space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.5em] text-slate-400">
              Panel del cliente
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900">
                Bienvenido, {name}
              </h1>
              <span className="inline-flex items-center rounded-full bg-emerald-500/90 px-3 py-1 text-xs font-semibold text-white">
                Verificado
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span>{user?.email}</span>
              <span className="text-[10px] uppercase tracking-[0.4em] text-sky-500 font-semibold">
                Cliente
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PanelCliente;
