import React from "react";
import { useState } from "react";
import TarjetasClientes from "./tarjetas_clientes";
import {
  CreditCardIcon,
  BanknotesIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline";
import FormularioReembolso from "./FormularioReembolsos";

const GestionPagosClientes: React.FC = () => {
  const [selectedOption, setSelectedOption] = useState<string | null>(
    "tarjetas"
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white">
      <div className="max-w-6xl mx-auto p-6">
        <header className="mb-6">
          <h1 className="text-3xl md:text-4xl font-extrabold text-gradient">
            Gestión de Pagos
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Menú de acciones. Selecciona una opción para ver o gestionar.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-stretch">
          {/* Styled sidebar */}
          <aside className="rounded-3xl overflow-hidden bg-slate-900/60 shadow-card-lg w-full h-full">
            <div className="p-6 bg-slate-900/70 backdrop-blur-sm rounded-2xl h-full">
              <h3 className="font-semibold text-lg mb-4 text-slate-200">
                Menú
              </h3>
              <ul className="flex flex-col gap-3 text-sm">
                <li>
                  <button
                    onClick={() => setSelectedOption("tarjetas")}
                    className="w-full text-left flex items-center gap-3 p-3 rounded-lg transition hover:translate-x-1 cursor-pointer"
                  >
                    <span className="flex items-center justify-center h-9 w-9 rounded-full bg-gradient-to-tr from-emerald-100 to-emerald-50">
                      <CreditCardIcon className="h-5 w-5 text-emerald-600" />
                    </span>
                    <div>
                      <div className="font-medium text-slate-200">
                        Crear tarjeta
                      </div>
                      <div className="text-xs text-slate-300">
                        Agregar y administrar tarjetas
                      </div>
                    </div>
                  </button>
                </li>

                <li>
                  <button
                    onClick={() => setSelectedOption("reembolso")}
                    className="w-full text-left flex items-center gap-3 p-3 rounded-lg transition hover:translate-x-1 cursor-pointer"
                  >
                    <span className="flex items-center justify-center h-9 w-9 rounded-full bg-gradient-to-tr from-rose-100 to-rose-50">
                      <ArrowPathIcon className="h-5 w-5 text-rose-600" />
                    </span>
                    <div>
                      <div className="font-medium text-slate-200">
                        Reembolso
                      </div>
                      <div className="text-xs text-slate-300">
                        Solicitar y gestionar reembolsos
                      </div>
                    </div>
                  </button>
                </li>
              </ul>
            </div>
          </aside>

          {/* Main panel: show tarjeta admin when selected */}
          <main className="h-full">
            {selectedOption === "tarjetas" && (
              <div className="h-full">
                <TarjetasClientes />
              </div>
            )}

            {selectedOption === "reembolso" && (
              <div>
                <FormularioReembolso />
              </div>
            )}

            {!selectedOption && (
              <div className="bg-white/5 rounded-2xl p-6 shadow-card-lg h-64 flex items-center justify-center text-slate-300">
                Selecciona una opción del menú
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default GestionPagosClientes;
