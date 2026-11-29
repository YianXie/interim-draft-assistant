// The page's entry point: React draws into the three parts of index.html, then the saved draft, if any, is loaded.
// First: lets React hot reload while working on the page (npm run dev). Empty in the built page.
import "@vitejs/plugin-react/preamble";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { boot, drawWith, refresh } from "./app/controller";

const head = document.getElementById("top")!, main = document.getElementById("main")!, done = document.getElementById("done")!;
const root = createRoot(main);
drawWith(() => root.render(<App head={head} done={done} />));
refresh();
boot();
