# Motion Studio CI recovery

## 16 December 2026

The Web application CI workflow was missing from the default branch, which prevented the corrected Motion Studio test commit from receiving a fresh push-triggered validation run.

The workflow has been restored at `.github/workflows/ci.yml`. It retains the blocking validation sequence for dependency audit, typecheck, production build, bundle budget, project/server-render tests, container health checks, Firestore emulator tests, and Motion export parity (preview PNG, browser WebM, and server MP4). The general browser E2E step remains non-blocking.

The next push is intended to exercise the restored workflow against the current `main` tree. Phase 4 remains open until the blocking run passes and the required portrait/landscape product and three-person export-parity evidence has been inspected. Phase 5 asset expansion remains gated behind that acceptance.
