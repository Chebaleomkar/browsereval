import "@fontsource-variable/geist-mono";
import "@fontsource-variable/schibsted-grotesk";
import { createRoot } from "react-dom/client";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);
root.render(<p className="plain">Loading the results…</p>);
// The app reads the results as it loads, so a failed download is caught here.
import("./App.tsx").then(
  ({ App }) => root.render(<App />),
  (error: unknown) => {
    console.error(error);
    root.render(<main className="plain"><h1>The results didn't load</h1><p>Check your connection, then reload the page. The same data is <a href="https://github.com/Chebaleomkar/browsereval/tree/master/leaderboard">on GitHub</a>.</p></main>);
  },
);
