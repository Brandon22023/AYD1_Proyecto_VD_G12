import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Button from "../components/Button";
import Input from "../components/input";
import * as auth from "../util/auth";
import type { AuthUser } from "../util/auth";

type Props = {
  onAuthenticate?: (user?: AuthUser | null) => void;
};

type PendingSocioState = {
  pendingSocio?: {
    id: number;
    email: string;
    role: "socio";
  };
};

const CambioContrasena: React.FC<Props> = ({ onAuthenticate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pendingSocio = (location.state as PendingSocioState | null)
    ?.pendingSocio;
  const storedUser = auth.getUserFromToken();
  const targetUser =
    pendingSocio ?? (storedUser?.role === "socio" ? storedUser : undefined);

  const userId = targetUser?.id;
  const userEmail = targetUser?.email;

  const validate = () => {
    setError(null);
    const pwd = newPassword || "";
    // mínimo 8, al menos una mayúscula, una minúscula, un dígito y un símbolo
    const pwdRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!pwd.trim()) {
      setError("Nueva contraseña requerida");
      return false;
    }
    if (!pwdRegex.test(pwd)) {
      setError(
        "Contraseña inválida: mínimo 8 caracteres, debe incluir mayúsculas, minúsculas, dígitos y símbolos"
      );
      return false;
    }
    if (newPassword !== newPasswordConfirm) {
      setError("Las contraseñas no coinciden");
      return false;
    }
    return true;
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validate()) return;

    // crear objeto con las contraseñas y mostrar en consola
    const payload = {
      newPassword,
      newPasswordConfirm,
    };
    console.log("Cambio de contraseña:", payload);

    if (!userId) {
      setError(
        "No se pudo determinar el socio al que pertenece la contraseña."
      );
      return;
    }

    setLoading(true);
    setMsg(null);

    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    fetch(`${apiUrl}/usuarios/${userId}/contrasena`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(data?.message ?? "Error al actualizar la contraseña");
        }

        const authUser: AuthUser = {
          id: userId,
          email: userEmail ?? "",
          role: "socio",
        };

        try {
          auth.setAuthenticatedUser(null, authUser);
        } catch (err) {
          console.warn("No se pudo guardar el usuario autenticado:", err);
        }

        onAuthenticate?.(authUser);

        setMsg("Contraseña actualizada. Redirigiendo al panel de socio...");
        setNewPassword("");
        setNewPasswordConfirm("");
        setError(null);
        navigate("/panel_socio", { replace: true });
      })
      .catch((err) => {
        console.error("Cambio de contraseña falló:", err);
        setError(err.message ?? "No se pudo comunicar con el servidor");
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden antialiased text-slate-900">
      <div className="relative z-40 w-full max-w-lg px-6">
        <div className="w-full rounded-3xl p-6 md:p-8 transform animate-slideUp z-50 relative overflow-hidden shadow-card-lg">
          <div className="absolute inset-0 bg-gradient-to-br from-brand-100/90 via-sky-50/80 to-white/95 backdrop-blur-sm"></div>

          <div className="relative z-10 rounded-2xl p-6 md:p-8 bg-white/10 backdrop-blur-md border border-white/10">
            <div className="flex items-start gap-4 mb-6">
              <div className="flex-1">
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Cambio de contraseña
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Ingresa la nueva contraseña y confirma.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                label="Nueva contraseña"
                placeholder="Nueva contraseña"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                shadow
              />
              <Input
                id="newPasswordConfirm"
                name="newPasswordConfirm"
                type="password"
                label="Confirmar nueva contraseña"
                placeholder="Repetir nueva contraseña"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                shadow
              />

              <div className="flex gap-3">
                <Button type="submit" variant="primary" full>
                  {loading ? "Guardando..." : "Cambiar contraseña"}
                </Button>
              </div>
            </form>

            {msg && (
              <div className="mt-4 text-sm text-green-600 text-center animate-pop">
                {msg}
              </div>
            )}
            {error && (
              <div className="mt-4 text-sm text-red-600 text-center animate-shake">
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CambioContrasena;
