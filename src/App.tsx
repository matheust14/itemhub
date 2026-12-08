import { AppRoutes } from "./routes/AppRoutes.js";
import { ToastProvider } from "./components/UI.js";
import { AuthProvider } from "./contexts/AuthContext.js";
import { ThemeProvider } from "./contexts/ThemeContext.js";
import { DeviceProvider } from "./device/DeviceContext.js";
import { MotionConfig } from "framer-motion";
import { designTokens } from "./theme/tokens.js";
import "./index.css";

function App() {
  return (
    <ThemeProvider>
      <MotionConfig
        reducedMotion="user"
        transition={{
          duration: designTokens.motion.baseMs / 1000,
          ease: designTokens.motion.easing,
        }}
      >
        <DeviceProvider>
          <ToastProvider>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </ToastProvider>
        </DeviceProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}

export default App;
