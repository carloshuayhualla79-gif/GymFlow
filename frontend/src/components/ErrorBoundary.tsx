import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Captura errores de render en cualquier componente hijo y muestra una
 * pantalla de recuperación en vez de dejar la app en blanco.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // En producción esto lo capturaría Sentry; en dev queda en consola.
    console.error("ErrorBoundary atrapó un error:", error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.assign("/dashboard");
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle size={26} className="text-red-600" />
          </div>
          <h1 className="text-lg font-semibold text-slate-800 mb-1">
            Algo salió mal
          </h1>
          <p className="text-sm text-slate-500 mb-6">
            Ocurrió un error inesperado. Puedes volver al inicio e intentar de
            nuevo. Si persiste, contacta al soporte.
          </p>
          <button
            onClick={this.handleReload}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
          >
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }
}
