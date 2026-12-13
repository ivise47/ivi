# IVI 3.0.2 – Performance optimization pass

- Removed the remote Google Fonts import; the app now uses installed system fonts and does not wait for a font network request.
- Disabled expensive real-time backdrop blur filters while retaining layered glass-like surfaces and theme styling.
- Reduced both native splash source PNGs from 2048×2048 to 1024×1024 and optimized their palette.
- Reduced the configured native splash hold from 8 seconds to 1.2 seconds to avoid a prolonged blank launch while the web app initializes.
- Bumped the service-worker cache name so updated assets are not hidden behind the old cache.
- Synchronized package.json version metadata to 3.0.2.

No application features, IndexedDB schema, or user data formats were intentionally changed.

Validation performed: Node.js syntax checks passed for app.js, db.js, and the two build scripts. A full Android build and on-device performance test have not yet been run.
