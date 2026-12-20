import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "@/components/layout";
import { HomePage } from "@/pages/home-page";
import { SearchPage } from "@/pages/search-page";
import { ComparePage } from "@/pages/compare-page";
import { HistoryPage } from "@/pages/history-page";
import { EmptyState } from "@/components/loading";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="buscar" element={<SearchPage />} />
          <Route path="comparar" element={<ComparePage />} />
          <Route path="historial" element={<HistoryPage />} />
          <Route path="*" element={<EmptyState title="Esta página no existe" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
