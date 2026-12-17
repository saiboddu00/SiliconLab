# SiliconLab Admin User Guide

1. Open `/admin` (`Admin Console`).
2. **RBAC Enforcement**: Only `admin` role sessions can modify configuration. In production, enforce Supabase JWT role claims on server routes.
3. **Feature Flags**: Enable or disable modules (`academy`, `playground`, `sdcStudio`, `staLab`, `physicalDesign`, `teluguMode`).
4. **Schema-Driven Calculators**: Add new calculator definitions bound to validated compute kernels.
5. **Draft → Preview → Publish → Rollback**: Create announcement/content drafts, publish them to users, or roll back any version to `draft`.
6. **System Health**: Click `Check System Health` to verify frontend and EDA worker connectivity.
