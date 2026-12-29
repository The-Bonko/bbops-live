// The Content-Security-Policy of the pages of bbops live (the studio, the Player, the home and the library pages), as
// they carry it in a <meta> tag: scripts only from this site and from blob: addresses (the models, the workers, the
// sandbox of page code, which runs its one inline script by its hash), WebAssembly, no plugins, no other base.
// Connections, pictures, styles, fonts and frames stay open (a Table from an address, Mesh In, the room relay, a ?page=).
// tools/policy.mjs checks that every page carries exactly this, and that the hash is that of the sandbox (sandbox.js).
export const PAGE_POLICY = "script-src 'self' blob: 'wasm-unsafe-eval' 'sha256-0Ttlb8HnrLF0TeT1lbTkfevz4gjJFEEu8EuRBoDBa/E='; object-src 'none'; base-uri 'self'; worker-src 'self' blob:";
export const PAGE_POLICY_META = `<meta http-equiv="Content-Security-Policy" content="${PAGE_POLICY}">`;
