import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import FeedbackProvider from "./components/FeedbackProvider.jsx";
import "./index.css"; // <-- BARIS INI WAJIB ADA

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <FeedbackProvider>
      <App />
    </FeedbackProvider>
  </StrictMode>,
);
