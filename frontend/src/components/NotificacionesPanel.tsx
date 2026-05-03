import React, { createContext, useContext, useState } from "react";

type NotificationItem = {
  id_solicitud: number;
  tipo_usuario: string;
  id_usuario: number;
  estado: string;
  fecha_respuesta?: string | null;
  comentario_admin?: string | null;
};

type Ctx = {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggle: () => void;
  notifications: NotificationItem[];
  setNotifications: React.Dispatch<React.SetStateAction<NotificationItem[]>>;
  hasUnread: boolean;
  setHasUnread: React.Dispatch<React.SetStateAction<boolean>>;
};

const NotificacionesPanelContext = createContext<Ctx | null>(null);

export const NotificationPanelProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [hasUnread, setHasUnread] = useState(false);
  const toggle = () => setOpen((v) => !v);

  return (
    <NotificacionesPanelContext.Provider
      value={{
        open,
        setOpen,
        toggle,
        notifications,
        setNotifications,
        hasUnread,
        setHasUnread,
      }}
    >
      {children}
    </NotificacionesPanelContext.Provider>
  );
};

export const useNotificationPanel = () => {
  const ctx = useContext(NotificacionesPanelContext);
  if (!ctx)
    throw new Error(
      "useNotificationPanel debe usarse dentro de NotificationPanelProvider"
    );
  return ctx;
};
