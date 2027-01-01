# ONE EDITOR

A mobile-responsive browser photo editor starter built with HTML, CSS, JavaScript Canvas and Firebase.

## Included in this starter
- Local image import (JPG, PNG, WEBP; 20 MB client-side limit)
- Brightness, contrast, saturation and blur adjustments
- Grayscale, vintage and warm filters
- Text overlay
- Rotate and flip
- Undo / redo history for committed changes
- PNG export
- Firebase Email/Password authentication
- Private cloud save to Firebase Storage + Firestore metadata
- User-scoped Firestore and Storage rules

## Run locally
ES modules and Firebase imports need an HTTP server (not opening index.html as a file).
For example, in this folder run:
- `python -m http.server 8000`
Then open `http://localhost:8000`.

## Firebase setup
1. Create a project at https://console.firebase.google.com/
2. Add a Web App and copy its Firebase config into `firebase.js`.
3. Enable Authentication > Sign-in method > Email/Password.
4. Create a Firestore database.
5. Create a Storage bucket.
6. Publish the contents of `firestore.rules` in Firestore > Rules.
7. Publish the contents of `storage.rules` in Storage > Rules.
8. For local testing, add your local host to Authentication > Settings > Authorized domains if needed.
9. Deploy the site using Firebase Hosting or another HTTPS static host.

## Important security notes
- Firebase web config is not a secret. Never put service-account JSON, private keys, or admin credentials in browser code.
- Security Rules are the actual access boundary. Keep user-scoped rules; do not publish open read/write rules.
- The Storage rule above restricts each upload to 15 MB and image MIME types. The browser's 20 MB local check is a usability check; server rules remain authoritative.
- Add Firebase App Check, abuse controls, monitoring, and appropriate retention/deletion workflows before a public launch.
- Review and test rules in the Firebase Emulator Suite before production deployment.

## Current limitations
This is a functional editor foundation, not a full Picsart clone. The canvas currently supports a single base image and text overlays; no movable layer UI, crop handles, background removal, AI image generation, stickers catalogue, subscription system, or multi-page project format is included.
AI features require a separate trusted backend/API integration. Never expose a paid AI provider secret in `app.js` or any browser file. Route AI requests through a secured server or Cloud Function with authentication, validation, quotas and abuse protection.

## Production checklist
- Replace placeholder Firebase config.
- Test sign-up, sign-in, sign-out and cloud save.
- Test rules using Emulator Suite with two different users.
- Configure App Check and authorized domains.
- Add privacy policy, terms, account deletion and user data deletion.
- Add server-side rate limits/quotas for any AI endpoints.
- Test on real Android browsers and different screen sizes.
