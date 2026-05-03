import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "./index.css";
import App from "./App";
import { NotificationPanelProvider } from "./components/NotificacionesPanel";
import NotificationDrawer from "./components/NotificationDrawer";

const root = createRoot(document.getElementById("root")!);

root.render(
  <React.StrictMode>
    <BrowserRouter>
      <NotificationPanelProvider>
        <App />
        {/* Drawer global de notificaciones: permite abrir la campana desde cualquier rol */}
        <React.Suspense>
          {/* Import sincronizado para simplicidad; componente es ligero */}
          <NotificationDrawer />
        </React.Suspense>
      </NotificationPanelProvider>
    </BrowserRouter>
  </React.StrictMode>
);
