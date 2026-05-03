import React, { useState } from "react";
import Button from "../components/Button";
import Input from "../components/input";
import { Link, useNavigate } from "react-router-dom";
import * as auth from "../util/auth"; // comentado por ahora (simulación)
import type { AuthUser } from "../util/auth";

type Props = {
  onAuthenticate: (user?: AuthUser | null) => void;
};

const Login: React.FC<Props> = ({ onAuthenticate }) => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code" | "admin">("email");
  const [code, setCode] = useState("");
  const [adminPass, setAdminPass] = useState("");

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const completeLogin = (user: AuthUser, destination: string) => {
    console.info("[LOGIN] navegando a", destination);
    navigate(destination, { replace: true });
    console.info(
      "[LOGIN] navegación realizada, location:",
      window.location.pathname
    );

    try {
      auth.setAuthenticatedUser(null, user);
    } catch (err) {
      console.warn("No se pudo guardar usuario en auth util:", err);
    }

    console.info("[LOGIN] llamando onAuthenticate con", user);
    onAuthenticate(user);

    setTimeout(() => {
      console.info("[LOGIN] reafirmando navegación a", destination);
      navigate(destination, { replace: true });
    }, 50);
  };

  // FUNCIONES COMENTADAS / SIMULADAS: se mantienen pero sin llamadas reales a API
  const sendCode = async () => {
    setError(null);
    setMsg(null);
    setLoading(true);

    if (!email.trim() || !password.trim()) {
      setLoading(false);
      setError("Ingresa email y contraseña");
      return;
    }

    let res;
    try {
      res = await auth.loginWithPassword(email, password);
    } catch {
      setLoading(false);
      setError("Error inesperado al iniciar sesión");
      return;
    }

    setLoading(false);

    if (!res.ok && res.verificado === false) {
      setMsg(
        "Tu correo no está verificado. Te enviamos un código de confirmación."
      );
      setStep("code");
      return;
    }

    if (!res.ok) {
      setError(res.error ?? null);
      return;
    }

    if (!res.user) {
      setError("Respuesta inválida del servidor");
      return;
    }

    // si el correo NO está verificado -> paso código
    if (!res.user.verificado) {
      setMsg(
        "Tu correo no está verificado. Te enviamos un código de confirmación."
      );
      setStep("code");
      return;
    }

    const backendRole = (res.user.role || "").toString();
    const normalizedRole = backendRole.toUpperCase();
    const isAdminRole = normalizedRole === "ADMIN";
    const isSocioRole = normalizedRole === "SOCIO";
    const isAerolineaRole = normalizedRole === "AEROLINEA";
    const roleForApp: AuthUser["role"] = isAdminRole
      ? "admin"
      : isSocioRole
      ? "socio"
      : isAerolineaRole
      ? "aerolinea"
      : "usuario";

    const authUser: AuthUser = {
      id: res.user.id,
      email: res.user.email,
      role: roleForApp,
    };

    if (isAdminRole) {
      try {
        localStorage.setItem("pendingAdminAuth", JSON.stringify(authUser));
      } catch {}
      setMsg(
        "Se requiere verificación adicional para administradores. Revisa tu correo."
      );
      setStep("admin");
      return;
    }

    if (isSocioRole) {
      const estadoRaw = (res.user.estado || "").toString().toUpperCase();
      if (estadoRaw !== "ACTIVO") {
        try {
          auth.setAuthenticatedUser(null, authUser);
        } catch (err) {
          console.warn("No se pudo guardar el socio pendiente:", err);
        }
        navigate("/cambio", {
          replace: true,
          state: { pendingSocio: authUser },
        });
        return;
      }
    }

    let destino = "/home";
    if (normalizedRole === "CLIENTE" && res.user.verificado) {
      destino = "/alojamientos_clientes";
    } else if (isAdminRole) {
      destino = "/admin";
    } else if (isSocioRole) {
      destino = "/panel_socio";
    } else if (isAerolineaRole) {
      destino = "/vuelos_aerolinea";
    }

    completeLogin(authUser, destino);
  };

  const submitCode = async () => {
    setError(null);
    setMsg(null);
    setLoading(true);

    if (!code.trim()) {
      setLoading(false);
      setError("Ingresa el código");
      return;
    }

    const res = await auth.confirmarCodigo(email, code);

    setLoading(false);

    if (!res.ok) {
      setError(res.error ?? null);
      return;
    }

    setMsg("Correo verificado correctamente");
    setStep("email");
    await sendCode();
  };

  const submitAdmin = async () => {
    setError(null);
    setMsg(null);
    setLoading(true);

    if (!adminPass.trim()) {
      setLoading(false);
      setError("Ingresa el código de verificación");
      return;
    }

    // Usar verifyAdminPass para validar passphrase/código admin
    const res = await auth.verifyAdminPass(email, adminPass);

    setLoading(false);

    if (!res.ok) {
      setError(res.error ?? null);
      return;
    }

    // Al validar, guardar token/usuario y notificar a la App
    try {
      auth.setAuthenticatedUser(
        res.token ?? null,
        res.user ?? { email, role: "admin" }
      );
    } catch (err) {
      console.warn("No se pudo guardar usuario en auth util:", err);
    }

    onAuthenticate({
      id: res.user?.id,
      email: res.user?.email ?? email,
      role: "admin",
    });
    navigate("/admin", { replace: true });
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden antialiased text-slate-900">
      <div className="relative z-40 w-full max-w-lg px-6">
        <div className="w-full rounded-3xl p-6 md:p-8 transform animate-slideUp z-50 relative overflow-hidden shadow-card-lg">
          <div className="absolute inset-0 bg-gradient-to-br from-brand-100/90 via-sky-50/80 to-white/95 backdrop-blur-sm"></div>

          <div className="absolute -left-8 top-6 w-12 h-48 rounded-full bg-gradient-to-b from-brand-500 to-sky-400 opacity-18 blur-3xl transform -rotate-6"></div>
          <div className="absolute right-8 -bottom-12 w-64 h-64 rounded-full bg-gradient-to-br from-sky-200 to-white opacity-30 blur-4xl"></div>

          <div className="relative z-10 rounded-2xl p-6 md:p-8 bg-white/10 backdrop-blur-md border border-white/10">
            <div className="flex items-start gap-4 mb-6">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center font-extrabold text-white
                              bg-gradient-to-br from-brand-500 to-sky-400 shadow-lg
                              transform animate-fadeIn delay-75"
              ></div>

              <div className="flex-1">
                <h1 className="text-2xl font-extrabold text-slate-900 animate-fadeIn delay-150">
                  Inicio Sesion
                </h1>
                <p className="mt-1 text-sm text-slate-500 animate-fadeIn delay-250">
                  Ingresa tu correo para recibir un código de confirmación.
                </p>
              </div>
            </div>

            <div className="mb-4">
              {step === "email" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendCode();
                  }}
                  className="space-y-4"
                >
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    label="Correo"
                    labelClassName="text-center"
                    placeholder="correo@ejemplo.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    shadow
                    className="transition-transform focus:scale-[1.01] animate-fadeIn delay-200"
                  />
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    label="Contraseña"
                    labelClassName="text-center"
                    placeholder="Contraseña"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    shadow
                    className="transition-transform focus:scale-[1.01] animate-fadeIn delay-200"
                  />

                  <div className="animate-pop delay-300">
                    <Button type="submit" variant="primary" full>
                      {loading ? "Enviando..." : "Iniciar sesión"}
                    </Button>
                  </div>
                </form>
              )}

              {step === "code" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitCode();
                  }}
                  className="space-y-4"
                >
                  <Input
                    id="code"
                    name="code"
                    type="text"
                    label="Código de confirmación"
                    labelClassName="text-center"
                    placeholder="123456"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    shadow
                    className="transition-transform focus:scale-[1.01] animate-fadeIn delay-150"
                  />

                  <div className="flex gap-3 animate-fadeIn delay-200">
                    <Button type="submit" variant="primary" full>
                      {loading ? "Verificando..." : "Verificar código"}
                    </Button>
                  </div>

                  <div className="flex justify-between mt-2 text-xs text-slate-400">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("email");
                        setMsg(null);
                        setError(null);
                      }}
                      className="underline"
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      onClick={() => sendCode()}
                      className="underline"
                    >
                      Reenviar
                    </button>
                  </div>
                </form>
              )}

              {step === "admin" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitAdmin();
                  }}
                  className="space-y-4"
                >
                  <Input
                    id="adminPass"
                    name="adminPass"
                    type="text"
                    label="Código de verificación (enviado a tu correo)"
                    labelClassName="text-center"
                    placeholder="Clave secreta"
                    autoComplete="current-password"
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    shadow
                    className="transition-transform focus:scale-[1.01] animate-fadeIn delay-150"
                  />

                  <div className="flex gap-3 animate-fadeIn">
                    <Button type="submit" variant="primary" full>
                      {loading ? "Verificando..." : "Verificar administrador"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        // auth.logout(); // comentado para no usar autenticación real
                        setStep("email");
                        setMsg(null);
                        setError(null);
                      }}
                      className="bg-white/60 border border-slate-200 rounded-lg px-4 py-2 text-sm"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>

            {msg && (
              <div className="mt-2 text-sm text-green-600 text-center animate-pop">
                {msg}
              </div>
            )}
            {error && (
              <div className="mt-2 text-sm text-red-600 text-center animate-shake">
                {error}
              </div>
            )}

            <div className="mt-6 border-t border-white/30 pt-4 flex flex-col items-center gap-2">
              <p className="text-sm text-slate-500 text-center w-full">
                ¿Aún no te registrás?{" "}
                <Link to="/register" className="text-indigo-600 font-medium">
                  Regístrate
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
