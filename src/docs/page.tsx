// The whole /docs file, drawn once by vite.config.mjs (at build, and for each request under npm run dev). The head is written out as it is: the policy must stay its first element.
import { renderToStaticMarkup } from "react-dom/server";
import { Docs } from "./Docs";

const HEAD = `<!doctype html>
<html lang="en">
<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Documentation · Interim Draft Assistant</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/docs.css">
</head>
<body class="docs">
`;

export const docsPage = () => `${HEAD}${renderToStaticMarkup(<Docs />)}
</body>
</html>
`;
