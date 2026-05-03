export type AuthUser = {
  id?: string | number;
  email: string;
  role: "admin" | "usuario" | "socio" | "aerolinea";
  name?: string;
};

let inMemoryToken: string | null = null;
let adminCodeToken: string | null = null;
// Intentar recuperar token de verificación admin almacenado (si hay)
try {
  const stored = localStorage.getItem("adminCodeToken");
  if (stored) adminCodeToken = stored;
} catch {}

const mockUsers: Record<
  string,
  {
    email: string;
    role: "admin" | "usuario" | "aerolinea";
    password?: string;
    confirmationCode?: string;
    adminPass?: string;
    hasLogged?: boolean;
    loginCount?: number;
  }
> = {
  "admin@gmail.com": {
    email: "admin@gmail.com",
    role: "admin",
    password: "admin", // contraseña de login solicitada
    confirmationCode: "111111",
    adminPass: "ADMIN", // passphrase adicional (opcional)
    hasLogged: false, // ya ha iniciado antes -> no generar JWT automático
    loginCount: 0,
  },
  "usuario@gmail.com": {
    email: "usuario@gmail.com",
    role: "usuario",
    password: "usuario", // contraseña de login solicitada
    confirmationCode: "222222",
    hasLogged: false, // ya ha iniciado antes -> no generar JWT automático
    loginCount: 0,
  },
};

function createMockJWT(user: { email: string; role: string }) {
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60,
  };
  const signature = "MOCK_SIGNATURE";
  const b64 = (obj: any) => btoa(JSON.stringify(obj));
  return `${b64(header)}.${b64(payload)}.${b64(signature)}`;
}

export async function sendConfirmationCode(
  email: string
): Promise<{ ok: boolean; message?: string }> {
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  if (!mockUsers[email]) {
    console.info(
      `[MOCK AUTH] sendConfirmationCode RECHAZADO ${email}: correo no reconocido (solo admin@gmail.com y usuario@gmail.com)`
    );
    return new Promise((res) =>
      setTimeout(() => res({ ok: false, message: "Correo no reconocido" }), 200)
    );
  }

  mockUsers[email].confirmationCode = code;
  console.info(`[MOCK AUTH] Código actualizado para ${email} => ${code}`);
  console.info(
    `[MOCK AUTH] Estado ${email}: hasLogged=${mockUsers[email].hasLogged} loginCount=${mockUsers[email].loginCount}`
  );
  return new Promise((res) =>
    setTimeout(() => res({ ok: true, message: "Código enviado (mock)" }), 500)
  );
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  user?: {
    id: number;
    email: string;
    role: string;
    verificado: boolean;
    estado?: string;
  };
  requiresPasswordChange?: boolean;
  verificado?: boolean;
  error?: string;
}> {
  try {
    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const res = await fetch(`${apiUrl}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
      }),
    });

    const data = await res.json();

    console.log("📦 Respuesta cruda del backend:", data);

    // Si el backend retorna un token para validación admin, guárdalo
    try {
      const possible = (data &&
        (data.adminCodeToken || data.adminToken || data.codeToken)) as
        | string
        | undefined;
      if (possible) {
        adminCodeToken = possible;
        try {
          localStorage.setItem("adminCodeToken", possible);
        } catch {}
        console.info("[AUTH] adminCodeToken almacenado desde backend");
       

      }
    } catch {}

    if (!res.ok && data.verificado === false) {
      return {
        ok: false,
        verificado: false,
        error: data.message || "Correo no verificado",
      };
    }

    if (!res.ok || !data.success) {
      return {
        ok: false,
        error: data.message || "Error al iniciar sesión",
      };
    }

    if (res.ok && data.success) {
  const userObj: AuthUser = {
    id: data.data.id_usuario,
    email: data.data.email,
    role: data.data.rol,
    name: data.data.nombre ?? data.data.email,
  };

  // Si tu backend trae token, úsalo aquí. Si no, pon null.
  const token = data.token ?? null;

  setAuthenticatedUser(token, userObj);

  // Para admin, opcional guardar pending para el paso de código
  if (userObj.role === "admin") {
    localStorage.setItem("pendingAdminAuth", JSON.stringify(userObj));
  }
}


    return {
      ok: true,
      requiresPasswordChange: Boolean(data.requiresPasswordChange),
      user: {
        id: data.data.id_usuario,
        email: data.data.email,
        role: data.data.rol,
        verificado: Boolean(data.data.verificado),
        estado: data.data.estado,
      },
    };
    

  } catch (err) {
    console.error("Error en loginWithPassword:", err);
    return {
      ok: false,
      error: "No se pudo conectar con el servidor",
    };
  }
}

export async function confirmarCodigo(
  correo: string,
  codigo: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const res = await fetch(`${apiUrl}/confirmar_correo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        correo,
        codigo,
      }),
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      return {
        ok: false,
        error: data.message || "Código inválido",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "No se pudo conectar con el servidor",
    };
  }
}

export async function verifyCode(
  email: string,
  code: string
): Promise<{
  ok: boolean;
  requiresAdmin?: boolean;
  token?: string;
  user?: AuthUser;
  error?: string;
}> {
  console.info(
    `[MOCK AUTH] verifyCode INICIO para ${email} con código ${code}`
  );
  const u = mockUsers[email];
  if (!u) {
    console.info(`[MOCK AUTH] verifyCode ERROR ${email}: correo no reconocido`);
    return { ok: false, error: "Correo no reconocido" };
  }
  if (!u.confirmationCode || u.confirmationCode !== code) {
    console.info(
      `[MOCK AUTH] verifyCode ERROR ${email}: código inválido (esperado=${u.confirmationCode})`
    );
    return { ok: false, error: "Código inválido" };
  }

  if (u.role === "admin") {
    console.info(
      `[MOCK AUTH] verifyCode ${email} -> requiere admin pass. hasLogged=${
        u.hasLogged
      } loginCount=${u.loginCount ?? 0}`
    );
    return { ok: true, requiresAdmin: true };
  }

  if (!u.hasLogged) {
    const token = createMockJWT(u);
    inMemoryToken = token; // solo en memoria
    u.hasLogged = true;
    u.loginCount = (u.loginCount ?? 0) + 1;
    console.info(
      `[MOCK AUTH] verifyCode ${email} primer login por código: token generado. hasLogged=true loginCount=${u.loginCount}`
    );
    return { ok: true, token, user: { email: u.email, role: u.role } };
  }

  u.loginCount = (u.loginCount ?? 0) + 1;
  console.info(
    `[MOCK AUTH] verifyCode ${email} login por código exitoso (sin nuevo token). loginCount=${u.loginCount}`
  );
  return { ok: true, user: { email: u.email, role: u.role } };
}
/* Verificar passphrase admin (backend) */
export async function verifyAdminPass(
  email: string,
  pass: string
): Promise<{ ok: boolean; token?: string; user?: AuthUser; error?: string }> {
  console.info(`[BACKEND AUTH] verifyAdminPass INICIO para ${email}`);

  // El 'pass' que se recibe aquí es el código de verificación admin de 6 dígitos
  // Usamos el adminCodeToken guardado previamente

  if (!adminCodeToken) {
    // Intentar validar directamente contra el backend de confirmación
    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiUrl}/confirmar_correo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: email, codigo: pass }),
      });

      const data = await res.json().catch(() => null);

      if (
        res.ok &&
        data &&
        (data.success || data.message?.toLowerCase()?.includes("confirmado"))
      ) {
        // Código válido según backend
        const mu = mockUsers[email];
        if (mu) {
          mu.hasLogged = true;
          mu.loginCount = (mu.loginCount ?? 0) + 1;
        }
        const token = inMemoryToken ?? (mu ? createMockJWT(mu) : undefined);
        if (token) inMemoryToken = token;
        console.info(
          `[AUTH] verifyAdminPass: código validado por backend para ${email}`
        );
let pending: AuthUser | null = null;
try {
  const raw = localStorage.getItem("pendingAdminAuth");
  pending = raw ? (JSON.parse(raw) as AuthUser) : null;
} catch {}

return { ok: true, token, user: { id: pending?.id, email, role: "admin", name: pending?.name } };
      }
    } catch (err) {
      console.warn("verifyAdminPass: error al llamar confirmar_correo:", err);
    }

    // Fallback para modo mock: si en mockUsers existe `adminPass` y coincide,
    // aceptar la verificación localmente (útil para desarrollo sin backend de códigos).
    const mu = mockUsers[email];
    if (mu && mu.adminPass && mu.adminPass === pass) {
      const token = createMockJWT(mu);
      inMemoryToken = token;
      mu.hasLogged = true;
      mu.loginCount = (mu.loginCount ?? 0) + 1;
      console.info(
        `[MOCK AUTH] verifyAdminPass ${email} validado por adminPass local. token generado.`
      );
let pending: AuthUser | null = null;
try {
  const raw = localStorage.getItem("pendingAdminAuth");
  pending = raw ? (JSON.parse(raw) as AuthUser) : null;
} catch {}

return { ok: true, token, user: { id: pending?.id, email: mu.email, role: "admin", name: pending?.name } };

    }

    return { ok: false, error: "No hay código de verificación activo" };
  }

  try {
    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const res = await fetch(`${apiUrl}/validar_codigo_admin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        token: adminCodeToken,
        codigo: pass,
      }),
    });

    if (!res.ok) {
      try {
        const errorData = await res.json();
        return { ok: false, error: errorData.error || "Código inválido" };
      } catch {
        return { ok: false, error: `Error del servidor: ${res.status}` };
      }
    }

    const data = await res.json();

    if (data.success) {
      // Código verificado correctamente
      let storedUser: AuthUser | null = null;
      let pendingAdminUser: AuthUser | null = null;
      try {
        const raw = localStorage.getItem("authUser");
        storedUser = raw ? (JSON.parse(raw) as AuthUser) : null;
      } catch {}
      if (!storedUser) {
        try {
          const raw = localStorage.getItem("pendingAdminAuth");
          pendingAdminUser = raw ? (JSON.parse(raw) as AuthUser) : null;
        } catch {}
      }

      const user: AuthUser = {
        id: storedUser?.id ?? pendingAdminUser?.id,
        email: storedUser?.email ?? pendingAdminUser?.email ?? email,
        role: "admin",
        name: storedUser?.name ?? pendingAdminUser?.name,
      };

      // Limpiar el token del código después de usarlo
      adminCodeToken = null;
      try {
        localStorage.removeItem("pendingAdminAuth");
      } catch {}

      return {
        ok: true,
        token: inMemoryToken || undefined,
        user,
      };
    }

    return { ok: false, error: data.error || "Error en la verificación" };
  } catch (err) {
    console.error("Error en verifyAdminPass:", err);
    return { ok: false, error: "Error al conectar con el servidor" };
  }
}

/* Logout */
export function logout() {
  inMemoryToken = null;
  adminCodeToken = null;
  console.info("[AUTH] logout: tokens cleared");
  try {
    localStorage.removeItem("authToken");
    localStorage.removeItem("adminCodeToken");
    localStorage.removeItem("authUser");
  } catch {}
}

export function hasUserLogged(email: string): boolean {
  const u = mockUsers[email];
  console.info(
    `[MOCK AUTH] hasUserLogged ${email} => ${
      !!u && !!u.hasLogged
    } (loginCount=${u?.loginCount ?? 0})`
  );
  return !!u && !!u.hasLogged;
}

/* Helper: marcar manualmente que un usuario ya inició sesión (opcional, útil desde UI/tests) */
export function markUserAsLogged(email: string) {
  const u = mockUsers[email];
  if (u) {
    u.hasLogged = true;
    u.loginCount = (u.loginCount ?? 0) + 1;
    console.info(
      `[MOCK AUTH] markUserAsLogged ${email}: hasLogged=true loginCount=${u.loginCount}`
    );
  }
}

/* Extraer usuario del token simulado */
export function getUserFromToken(): AuthUser | null {
  const readStoredUser = (): AuthUser | null => {
    try {
      const rawUser = localStorage.getItem("authUser");
      if (rawUser) return JSON.parse(rawUser) as AuthUser;
    } catch {}
    return null;
  };

  // Al recargar, inMemoryToken vuelve a null => fuerza login cada vez
  if (!inMemoryToken) {
    // Intentar recuperar desde localStorage
    try {
      const storedToken = localStorage.getItem("authToken");
      if (storedToken) inMemoryToken = storedToken;
      const storedUser = readStoredUser();
      if (storedUser) return storedUser;
    } catch {}
    console.info("[MOCK AUTH] getUserFromToken => null (sin token en memoria)");
    return null;
  }

  const storedUser = readStoredUser();
  if (storedUser) return storedUser;

  try {
    const parts = inMemoryToken.split(".");
    if (parts.length < 2) {
      console.info("[MOCK AUTH] getUserFromToken => token mal formado");
      return null;
    }
    const payload = JSON.parse(atob(parts[1]));
    if (payload.exp && Date.now() > payload.exp) {
      logout();
      console.info(
        "[MOCK AUTH] getUserFromToken => token expirado, logout realizado"
      );
      return null;
    }
    console.info(
      `[MOCK AUTH] getUserFromToken => ${payload.email} role=${payload.role}`
    );
    return { email: payload.email, role: payload.role };
  } catch {
    console.info("[MOCK AUTH] getUserFromToken => error parse token");
    return null;
  }
}

/* Función de depuración: obtener info de login para un correo */
export function debugLoginInfo(email: string) {
  const u = mockUsers[email];
  const info = {
    exists: !!u,
    hasLogged: !!u?.hasLogged,
    loginCount: u?.loginCount ?? 0,
    confirmationCode: u?.confirmationCode ?? null,
    role: u?.role ?? null,
  };
  console.info(`[MOCK AUTH] debugLoginInfo ${email} =>`, info);
  return info;
}

/* Función de depuración: listar todos los usuarios mock */
export function debugAllUsers() {
  console.info(
    "[MOCK AUTH] debugAllUsers =>",
    JSON.parse(JSON.stringify(mockUsers))
  );
  return JSON.parse(JSON.stringify(mockUsers));
}
export function resetUserLoginState(email: string) {
  const u = mockUsers[email];
  if (!u) {
    console.info(`[MOCK AUTH] resetUserLoginState: ${email} no existe`);
    return;
  }
  u.hasLogged = false;
  u.loginCount = 0;
  // opcional: eliminar confirmationCode para forzar reenvío
  u.confirmationCode = undefined;
  console.info(
    `[MOCK AUTH] resetUserLoginState ${email}: hasLogged=false loginCount=0`
  );
}

export function clearInMemoryToken() {
  inMemoryToken = null;
  adminCodeToken = null;
  console.info("[AUTH] clearInMemoryToken: tokens eliminados");
}

/**
 * Guardar usuario autenticado y token (opcional) en memoria y localStorage.
 * Normaliza el rol a los valores usados por la UI: 'admin' | 'usuario'.
 */
export function setAuthenticatedUser(
  token: string | null,
  user: AuthUser | null
) {
  inMemoryToken = token;
  try {
    if (token === null) {
      localStorage.removeItem("authToken");
    } else {
      localStorage.setItem("authToken", token);
    }

    if (user === null) {
      localStorage.removeItem("authUser");
    } else {
      // normalizar rol
      const normalizedRole = (user.role || "").toString().toLowerCase();
      const normalized: AuthUser = {
        ...user,
        role:
          normalizedRole === "admin"
            ? "admin"
            : normalizedRole === "socio"
            ? "socio"
            : normalizedRole === "aerolinea"
            ? "aerolinea"
            : "usuario",
      };
      localStorage.setItem("authUser", JSON.stringify(normalized));
    }
  } catch (err) {
    console.warn(
      "[AUTH] setAuthenticatedUser: no se pudo acceder a localStorage",
      err
    );
  }
}

/* =====================
   FUNCIONES PARA TARJETAS
   ===================== */

export interface TarjetaData {
  id_tarjeta?: number;
  id_usuario: number;
  numero: string;
  tipo_tarjeta: string;
  fecha_expiracion: string;
  nombre_en_tarjeta: string;
  fecha_creado?: string;
}

export interface TarjetaResponse {
  success: boolean;
  message?: string;
  data?: TarjetaData[];
  id_tarjeta?: number;
  count?: number;
}

const API_BASE_URL = (typeof window !== "undefined" ? (window as any).VITE_API_URL : (import.meta as any).env?.VITE_API_URL) || "http://localhost:4000";

/* Crear una nueva tarjeta */
export async function crearTarjeta(
  tarjeta: Omit<TarjetaData, "id_tarjeta" | "fecha_creado">
): Promise<TarjetaResponse> {
  try {
    console.log(
      "[DEBUG] Fecha ORIGINAL:",
      tarjeta.fecha_expiracion,
      "Tipo:",
      typeof tarjeta.fecha_expiracion,
      "Longitud:",
      String(tarjeta.fecha_expiracion).length
    );

    let fechaFormateada = String(tarjeta.fecha_expiracion).trim();

    if (fechaFormateada.length === 7 && fechaFormateada.includes("-")) {
      fechaFormateada = `${fechaFormateada}-01`;
    }

    const payload = {
      id_usuario: Number(tarjeta.id_usuario),
      numero: String(tarjeta.numero),
      tipo_tarjeta: String(tarjeta.tipo_tarjeta),
      fecha_expiracion: fechaFormateada,
      nombre_en_tarjeta: String(tarjeta.nombre_en_tarjeta),
    };

    console.log("[API] Creando tarjeta - Datos a enviar:", payload);
    console.log("[API] Tipo de id_usuario:", typeof payload.id_usuario);

    console.log("[API] JSON stringified:", JSON.stringify(payload));

    const res = await fetch(`${API_BASE_URL}/tarjetas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    console.log("[API] Respuesta status:", res.status);
    const data = await res.json();
    console.log("[API] Respuesta del servidor:", data);
    return data;
  } catch (error) {
    console.error("[API] Error al crear tarjeta:", error);
    return { success: false, message: "Error al conectar con el servidor" };
  }
}

export async function obtenerTarjetasUsuario(
  idUsuario: number
): Promise<TarjetaResponse> {
  try {
    console.log("[API] Obteniendo tarjetas para usuario:", idUsuario);
    const res = await fetch(`${API_BASE_URL}/tarjetas/usuario/${idUsuario}`, {
      method: "GET",
    });

    console.log("[API] Status obtener tarjetas:", res.status);
    const data = await res.json();
    console.log("[API] Tarjetas obtenidas:", data);
    return data;
  } catch (error) {
    console.error("[API] Error al obtener tarjetas:", error);
    return { success: false, message: "Error al conectar con el servidor" };
  }
}

/* Editar una tarjeta existente */
export async function editarTarjeta(
  idTarjeta: number,
  tarjeta: Omit<TarjetaData, "id_tarjeta" | "fecha_creado">
): Promise<TarjetaResponse> {
  try {
    // Convertir formato YYYY-MM a YYYY-MM-DD (primer día del mes)
    let fechaFormateada = String(tarjeta.fecha_expiracion);
    if (fechaFormateada && fechaFormateada.length === 7) {
      fechaFormateada = `${fechaFormateada}-01`;
    }

    // Asegurar que todos los datos sean del tipo correcto
    const payload = {
      id_usuario: Number(tarjeta.id_usuario),
      numero: String(tarjeta.numero),
      tipo_tarjeta: String(tarjeta.tipo_tarjeta),
      fecha_expiracion: fechaFormateada,
      nombre_en_tarjeta: String(tarjeta.nombre_en_tarjeta),
    };

    console.log("[API] Editando tarjeta:", idTarjeta, "Datos:", payload);

    const res = await fetch(`${API_BASE_URL}/tarjetas/${idTarjeta}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    console.log("[API] Respuesta editar:", data);
    return data;
  } catch (error) {
    console.error("[API] Error al editar tarjeta:", error);
    return { success: false, message: "Error al conectar con el servidor" };
  }
}

/* Eliminar una tarjeta */
export async function eliminarTarjeta(
  idTarjeta: number
): Promise<TarjetaResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/tarjetas/${idTarjeta}`, {
      method: "DELETE",
    });

    const data = await res.json();
    return data;
  } catch (error) {
    console.error("[API] Error al eliminar tarjeta:", error);
    return { success: false, message: "Error al conectar con el servidor" };
  }
}
