import { useEffect } from "react";
import { AppRoutes } from "./routes/AppRoutes.js";
import { ToastProvider } from "./components/UI.js";
import { AuthProvider } from "./contexts/AuthContext.js";
import { DeviceProvider } from "./device/DeviceContext.js";
import "./index.css";

function App() {
  useEffect(() => {
    const handleCopyCut = (e: ClipboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isInput = activeEl && (
        activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.isContentEditable ||
        activeEl.classList.contains("allow-select")
      );
      if (!isInput) {
        e.preventDefault();
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable ||
        target.classList.contains("allow-select")
      );
      if (!isInput) {
        e.preventDefault();
      }
    };

    document.addEventListener("copy", handleCopyCut);
    document.addEventListener("cut", handleCopyCut);
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      document.removeEventListener("copy", handleCopyCut);
      document.removeEventListener("cut", handleCopyCut);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, []);

  return (
    <DeviceProvider>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </DeviceProvider>
  );
}

export default App;
