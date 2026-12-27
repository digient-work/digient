import { createRoot } from "react-dom/client";
import { useState } from "react";
import { I18nProvider } from "../hooks/useI18n";
import { FileViewer } from "../components/FileViewer";

function Fixture() {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState("example.md");
  return <I18nProvider>
    <button onClick={() => setOpen(!open)}>Switch tab</button>
    <button onClick={() => setName("script.ts")}>Code</button>
    <button onClick={() => setName("example.md")}>Markdown</button>
    <button onClick={() => setName("report.xlsx")}>Binary</button>
    <div style={{ height: "85vh" }}>
      {open && <FileViewer cwd="/project" aiModel={{ provider: "fixture", modelId: "editor" }} onFileSaved={() => {}} key={name} filePath={"/project/" + name} watchEnabled={false} />}
    </div>
  </I18nProvider>;
}

createRoot(document.getElementById("root")!).render(<Fixture />);
