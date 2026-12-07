import { AppRoutes } from "./routes/AppRoutes.js";
import { ToastProvider } from "./components/UI.js";
import { AuthProvider } from "./contexts/AuthContext.js";
import { DeviceProvider } from "./device/DeviceContext.js";
import { MotionConfig } from "framer-motion";
import "./index.css";

function App() {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}>
      <DeviceProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </DeviceProvider>
    </MotionConfig>
  );
}

export default App;
