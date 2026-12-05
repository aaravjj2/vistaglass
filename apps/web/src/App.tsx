import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { EstatePage } from "./pages/EstatePage.js";
import { LandingPage } from "./pages/LandingPage.js";
import { PackagesPage } from "./pages/PackagesPage.js";
import { ProposalPage } from "./pages/ProposalPage.js";
import { TourPage } from "./pages/TourPage.js";

// three.js is only needed in the model room, so it stays out of the main bundle
const ModelPage = lazy(() =>
  import("./pages/ModelPage.js").then((module) => ({ default: module.ModelPage })),
);

function ScrollManager() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, location.hash]);

  return null;
}

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/estate" element={<EstatePage />} />
        <Route
          path="/model"
          element={
            <Suspense
              fallback={
                <p className="route-loading" role="status">
                  Opening the model room
                </p>
              }
            >
              <ModelPage />
            </Suspense>
          }
        />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/proposal" element={<ProposalPage />} />
        <Route path="/tour" element={<TourPage />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
    </>
  );
}
