// Utilidad mínima para bloquear y desbloquear el scroll del body
export const lockScroll = () => {
  try {
    document.body.style.overflow = "hidden";
  } catch (e) {
    // no-op en entornos sin DOM
  }
};

export const unlockScroll = () => {
  try {
    document.body.style.overflow = "";
  } catch (e) {
    // no-op en entornos sin DOM
  }
};

export default { lockScroll, unlockScroll };
