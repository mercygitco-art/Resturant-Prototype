# Security Review

**Review date:** 2026-10-24
**Scope:** Read-only review of the current repository state. The ignored local `.env` was checked without recording or displaying its values. No live deployment or dependency-advisory scan was performed.

## Findings

### 1. Placeholder secrets in local environment configuration

- **Severity:** Medium
- **Confidence:** 9/10
- **Location:** `.env` lines 6, 7, and 9; `compose.yaml` lines 11, 34, and 38; `Resturant Backend/Sorrel.Api/Data/StaffAccountSeeder.cs` lines 24–32
- **Finding:** The local, Git-ignored `.env` contains placeholder-like values for the database password, JWT signing key, and bootstrap administrator password. Compose passes these values into the services, and application startup accepts them if they meet minimum length checks. If used in a reachable deployment, predictable credentials could expose the database or administrator account.
- **Evidence limitation:** The review did not establish whether the local `.env` is used by a deployment. Its secret values are intentionally not included in this report.
- **Remediation:** Replace all placeholder values with unique, randomly generated secrets before deployment. Rotate any values already used in a reachable environment. Consider adding deployment-time validation that rejects the example placeholders.

## Coverage limitations

- No live deployment was tested.
- No dependency-advisory scan was run.
- No other actionable finding was reported in the reviewed scope.
