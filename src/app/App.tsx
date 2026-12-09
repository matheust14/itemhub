import "@/index.css";

import { MotionConfig } from "framer-motion";

import { AuthProvider } from "@/contexts/AuthContext.js";
import { ThemeProvider } from "@/contexts/ThemeContext.js";
import { DeviceProvider } from "@/device/DeviceContext.js";
import { ToastProvider } from "@/shared/components";
import { designTokens } from "@/theme/tokens.js";

import { AppRoutes } from "./routes/AppRoutes.js";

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
