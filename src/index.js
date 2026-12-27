import React from "react";
import ReactDOM from "react-dom";
import { Capacitor } from "@capacitor/core";
import "@fontsource-variable/manrope";
import "@fontsource-variable/sora";
import "./index.css";
import App from "./App";
import * as serviceWorker from "./serviceWorker";
import { StateProvider } from "./StateProvider";
import reducer, { initialState } from "./reducer";

ReactDOM.render(
  <React.StrictMode>
    <StateProvider initialState={initialState} reducer={reducer}>
      <App />
    </StateProvider>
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
