import React from "react";
import ReactDOM from "react-dom";
import { Capacitor } from "@capacitor/core";
import "@fontsource-variable/manrope";
import "@fontsource-variable/sora";
import "./index.css";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import * as serviceWorker from "./serviceWorker";
import { StateProvider } from "./StateProvider";
import reducer, { initialState } from "./reducer";

function rememberError(message) {
  try {
    window.localStorage.setItem(
      "zupper_last_error",
      JSON.stringify({ message: String(message || "Unknown error"), at: Date.now() })
    );
  } catch (error) {
    // Logging is optional.
  }
}

window.addEventListener("error", (event) => {
  rememberError((event && event.message) || "Script error");
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event && event.reason;
  rememberError((reason && reason.message) || reason || "Unhandled promise error");
});

ReactDOM.render(
  <React.StrictMode>
    <ErrorBoundary>
      <StateProvider initialState={initialState} reducer={reducer}>
        <App />
      </StateProvider>
    </ErrorBoundary>
  </React.StrictMode>,
  document.getElementById("root")
);

// Native builds bundle the app shell. On the web, the service worker keeps
// the app working offline and tells open pages when a new version is ready.
if (Capacitor.isNativePlatform()) {
  serviceWorker.unregister();
} else {
  serviceWorker.register({
    onUpdate: () => {
      window.dispatchEvent(new CustomEvent("zupper:update-ready"));
    },
  });
}
