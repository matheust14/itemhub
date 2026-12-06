import { AppRoutes } from "./routes/AppRoutes.js";
import { ToastProvider } from "./components/UI.js";
import { AuthProvider } from "./contexts/AuthContext.js";
import { DeviceProvider } from "./device/DeviceContext.js";
import "./index.css";

function App() {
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
