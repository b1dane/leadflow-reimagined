# Coming soon page

The public site shows only `coming-soon/index.html`.

To launch the full site:

1. Run `npm install` and commit the new `package-lock.json`. The old one was
   removed on Dec 28, 2026 because it pinned @tanstack/react-start 1.168.49,
   which Vercel blocks for a security hole (CVE-2026-102989). Version 1.168.60
   or later is needed.
2. Replace everything in `vercel.json` with `{ "framework": "tanstack-start" }`.
