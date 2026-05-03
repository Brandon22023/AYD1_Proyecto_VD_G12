import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import ClienteForm from "./Registro_clientes";
import SocioForm from "./Registros_socios";
import CompaniaForm from "./Registro_compañias";
import Button from "../components/Button";

type TipoRegistro = "cliente" | "socio" | "compania";

const Register: React.FC = () => {
  const [tipoRegistro, setTipoRegistro] = useState<TipoRegistro>("cliente");
  const bgGradient =
    tipoRegistro === "socio"
      ? "from-emerald-100/90 via-emerald-50/80 to-white/95"
      : tipoRegistro === "compania"
      ? "from-purple-100/90 via-pink-50/80 to-white/95"
      : "from-brand-100/90 via-sky-50/80 to-white/95";

  const submitVariant =
    tipoRegistro === "cliente"
      ? "primary"
      : tipoRegistro === "socio"
      ? "socio"
      : "compania";
  const navigate = useNavigate();
  const panelLeft =
    tipoRegistro === "socio"
      ? "from-emerald-200/80 to-emerald-50/40"
      : tipoRegistro === "compania"
      ? "from-purple-200/80 to-pink-100/40"
      : "from-brand-200/80 to-sky-100/40";

  const panelRight =
    tipoRegistro === "socio"
      ? "from-emerald-100/70 to-emerald-50/30"
      : tipoRegistro === "compania"
      ? "from-purple-100/70 to-pink-50/30"
      : "from-sky-100/70 to-white/20";

  return (
    <div
      className={`relative min-h-screen flex items-center justify-center overflow-hidden antialiased text-slate-900 bg-gradient-to-br ${bgGradient} transition-colors duration-700`}
    >
      {/* Decorative full-screen gradient panels (behind card) */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className={`absolute -left-40 -top-40 w-96 h-96 rounded-3xl bg-gradient-to-br ${panelLeft} opacity-40 blur-3xl transform rotate-6 transition-all duration-700`}
        />
        <div
          className={`absolute right-0 -bottom-28 w-[420px] h-[420px] rounded-full bg-gradient-to-br ${panelRight} opacity-30 blur-4xl transform rotate-12 transition-all duration-700`}
        />
      </div>
      <div className="relative z-40 w-full max-w-3xl px-6">
        <div className="w-full rounded-3xl p-6 md:p-8 transform animate-slideUp z-50 relative overflow-hidden shadow-card-lg">
          <div
            className={`absolute inset-0 bg-gradient-to-br ${bgGradient} backdrop-blur-sm`}
          ></div>
          <div className="absolute -left-8 top-6 w-12 h-48 rounded-full bg-gradient-to-b from-brand-500 to-sky-400 opacity-18 blur-3xl transform -rotate-6"></div>
          <div className="absolute right-8 -bottom-12 w-64 h-64 rounded-full bg-gradient-to-br from-sky-200 to-white opacity-30 blur-4xl"></div>
          <div className="relative z-10 rounded-2xl p-6 md:p-8 bg-white/10 backdrop-blur-md border border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-extrabold text-slate-900">
                Registro de usuario
              </h2>
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => navigate("/login")}
                >
                  Volver al login
                </Button>
              </div>
            </div>

            <div className="mb-6">
              <div className="flex gap-3">
                <div className="flex-1">
                  <Button
                    type="button"
                    onClick={() => setTipoRegistro("cliente")}
                    variant={tipoRegistro === "cliente" ? "primary" : "ghost"}
                    full
                  >
                    Cliente
                  </Button>
                </div>
                <div className="flex-1">
                  <Button
                    type="button"
                    onClick={() => setTipoRegistro("socio")}
                    variant={tipoRegistro === "socio" ? "socio" : "ghost"}
                    full
                  >
                    Socio
                  </Button>
                </div>
                <div className="flex-1">
                  <Button
                    type="button"
                    onClick={() => setTipoRegistro("compania")}
                    variant={tipoRegistro === "compania" ? "compania" : "ghost"}
                    full
                  >
                    Compañía
                  </Button>
                </div>
              </div>
            </div>

            <div className="bg-white/95 rounded-xl p-6 shadow-card-sm">
              <div key={tipoRegistro} className="animate-pop">
                {tipoRegistro === "cliente" && (
                  <ClienteForm
                    submitVariant={submitVariant}
                    clearVariant="ghost"
                  />
                )}
                {tipoRegistro === "socio" && (
                  <SocioForm
                    submitVariant={submitVariant}
                    clearVariant="ghost"
                  />
                )}
                {tipoRegistro === "compania" && (
                  <CompaniaForm
                    submitVariant={submitVariant}
                    clearVariant="ghost"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
