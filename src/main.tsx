import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Home } from "./pages/Home";
import { NotFound } from "./pages/NotFound";
import { IdentityLab } from "./pages/IdentityLab";
import { Terms } from "./pages/Terms";
import "./styles.css";

// Development-only QA helper for the hero film (window.__chk); never part of the build.
if (import.meta.env.DEV) void import("./dev/heroCheck");

// Echo Panel carries three.js; load it only when someone opens it.
const EchoApp = lazy(() => import("./echo/EchoApp").then((m) => ({ default: m.EchoApp })));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="lab/identity" element={<IdentityLab />} />
          <Route path="terms" element={<Terms />} />
          <Route
            path="lab/echo-panel"
            element={
              <Suspense fallback={<p className="echo-loading">Loading the panel…</p>}>
                <EchoApp />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
