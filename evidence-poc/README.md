# Evidence Room — scan-only phone POC

Run `npm start`, then open http://127.0.0.1:4173/.

The portal offers local camera capture, the prepared phone model, source-linked front-screen labels and JSON download. Photo/video upload, case history, reviewer assessment and API reconstruction are not part of this flow. Start camera → Capture and show result → Download JSON. **View prepared result** works without a camera.

This is a fixed-result demonstration using the seven previously supplied phone images. New camera captures stay in browser memory and demonstrate the interaction only. They are not analysed, reconstructed or substituted for the evidence in the JSON. The result contains the existing solid model and three reviewed front-screen lines, with no rear/side damage findings. The model was prepared earlier; this runtime performs no model-generation API calls.

The JSON contains complaint, four original embedded photo copies (side, dataUrl, source), three defects (type, severity, photo, x, y, confidence, description), and viewerUrl as a relative Products_models GLB path. Transfer the GLB with the JSON. Labels and photo patches are viewer overlays, not baked into the GLB.

`assets/scan-only.js` implements the camera/result flow. Prepared assets and JSON are in `assets/phone-demo/`. POST /api/jobs, /api/scan and /api/convert-heic return 410; the portal loads none of the legacy upload or API generation scripts. Legacy implementation files remain for reference.

The prepared model is an approximation; source photos remain the evidence. The user identified the front-screen lines as the damage of interest. Depth and the affected glass/protector layer remain unverified. Bundled photos contain background people and screens; review before publishing.

Run `npm test`. Camera permission and hardware availability remain device-dependent. `.env`, `.reconstruction`, `.runtime` and Products_models remain private/ignored as configured. No API key is needed for the scan-only flow.

The portal defaults to the approved solid phone with three photo-traced front-screen lines and no photo texture. Crack width and depth are illustrative. The hollow outline variant is preserved in assets/phone-wireframe/model.glb.

Install dependencies with `npm ci`, then run `npm start` (Node 20.12+). Startup copies the bundled solid model to Products_models/f6e4125ebee5731cb173aa04ec96bc67.glb so the JSON path works on a fresh clone. No credentials are required. The example environment file contains a placeholder only.
