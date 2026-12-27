import React from "react";
import ReactDOM from "react-dom";
import { Capacitor } from "@capacitor/core";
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

// Native Capacitor builds already bundle the app shell. Register the PWA
// service worker on the web so the shell can load with no connection.
if (Capacitor.isNativePlatform()) {
  serviceWorker.unregister();
} else {
  serviceWorker.register();
}
