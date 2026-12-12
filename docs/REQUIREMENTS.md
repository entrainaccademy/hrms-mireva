# Mireva Café HRMS — Admin Portal Requirements & Progress

Source of truth for scope. Check an item when it is fully built (backend + frontend + tested in the running app), not just scaffolded.

## Status (2026-12-12)
Foundation in place and verified end-to-end (login → create department → create designation → create employee → view/edit profile, bank details, emergency contact, salary structure → deactivate → dashboard counts update):
- Auth: JWT login, `/auth/me`, role-based middleware (`super_admin`, `hr_admin`, `manager`, `accountant`) enforced on every protected backend route.
- Employee, Department, Designation Mongoose models + full REST CRUD (create/list/get/update/deactivate) on the backend.
- Frontend: login page, protected app shell (collapsible sidebar + topbar, skeleton loading states), dashboard with real counts, employees list (search + add) with a detail page (profile/bank/emergency-contact/salary tabs, edit + deactivate), departments list (add/edit/deactivate-reactivate).
- Seed script `backend/npm run seed:admin` creates the first Super Admin.
- Placeholder "coming soon" pages exist for every other nav item so routing doesn't 404 as new modules land.
- **Fixed bug:** the employee update validator derived `role` via `.partial()` from a schema with `.default("manager")`, so any PATCH that omitted `role` silently reset it to `manager` — this had overwritten the seeded Super Admin's role during testing. Fixed and the account was restored.
Not yet built: employee documents upload UI, reporting-manager assignment UI, and modules 4–12 below (attendance, shifts, leave, payroll, payslips, reports, permissions UI, notifications, settings).

## 1. Dashboard
- [ ] Total employees
- [ ] Active and inactive employees
- [ ] Today's attendance summary
- [ ] Present, absent and late employees
- [ ] Employees on leave
- [ ] Pending leave requests
- [ ] Monthly payroll summary
- [ ] Department-wise employee overview
- [ ] Recent activities
- [ ] Quick access to important HR operations

## 2. Employee Management
- [x] Add, edit, view and deactivate employees
- [x] Auto-generate unique employee IDs
- [x] Personal and contact information
- [ ] Employee profile photos
- [x] Joining date and employment details
- [x] Assign departments and designations
- [ ] Employee documents (upload UI; model/API support exists)
- [x] Emergency contact details
- [x] Bank account details
- [x] Salary structure configuration
- [x] Employment status
- [x] Employee login accounts
- [ ] Employee history (audit trail of changes)

## 3. Department & Designation Management
- [x] Create, edit, manage departments
- [ ] Create, manage designations (backend done; no dedicated frontend page yet — managed via employee form only)
- [x] Assign employees to departments/designations
- [ ] Reporting managers (backend field exists; no assignment UI)
- [ ] Organizational hierarchy

## 4. Attendance Management
- [ ] Daily/monthly attendance records
- [ ] Check-in/check-out times
- [ ] Live selfies view
- [ ] GPS location + accuracy view
- [ ] Workplace-boundary verification (backend-validated)
- [ ] Total working hours calculation
- [ ] Late arrival / early departure monitoring
- [ ] Overtime and half-day handling
- [ ] Missing check-out handling
- [ ] Manual correction with mandatory reason + history
- [ ] Filters (employee/department/status/date)
- [ ] Export reports
- [ ] Backend ready for future mobile app (selfie + GPS capture, camera-only)

## 5. Shift Management
- [ ] Create/manage shifts
- [ ] Start/end times, break durations
- [ ] Assign shifts to employees
- [ ] Daily/weekly/monthly schedules
- [ ] Rotational weekly offs
- [ ] Late arrival grace periods
- [ ] Overtime rules
- [ ] Overnight shift support
- [ ] Shift assignment history

## 6. Leave Management
- [ ] Leave types & policies
- [ ] Employee leave balances
- [ ] Pending leave applications
- [ ] Approve/reject with remarks
- [ ] Paid/unpaid, casual/sick, comp-off
- [ ] Leave history
- [ ] Auto balance updates on approval
- [ ] Duplicate/overlap prevention

## 7. Payroll Management
- [ ] Salary structures (basic, HRA, DA, allowances)
- [ ] Incentives and bonuses
- [ ] Overtime payment calculation
- [ ] Salary advances
- [ ] Loss of pay / deductions
- [ ] PF, ESI, TDS support
- [ ] Monthly calculation from attendance/leave
- [ ] Review/approve/finalize/lock payroll
- [ ] Payment status
- [ ] Payroll history
- [ ] Duplicate payroll prevention

## 8. Payslip Management
- [ ] Generate monthly payslips
- [ ] Preview
- [ ] PDF download
- [ ] Publish to employee accounts
- [ ] Historical records
- [ ] Branding + attendance summary + earnings/deductions/net

## 9. Reports
- [ ] Daily/monthly attendance report
- [ ] Employee report
- [ ] Late arrival / absence / overtime report
- [ ] Leave report
- [ ] Monthly payroll / salary payment report
- [ ] Department-wise report
- [ ] Export (Excel, CSV, PDF)

## 10. Roles & Permissions
- [ ] Super Admin, HR Admin, Manager, Accountant roles
- [ ] Configurable permissions per role
- [ ] Enforcement on frontend
- [ ] Enforcement on backend

## 11. Notifications & Announcements
- [ ] Company announcements
- [ ] Employee notifications
- [ ] Leave approval notifications
- [ ] Shift change notifications
- [ ] Payslip availability notifications
- [ ] Attendance alerts
- [ ] HR reminders

## 12. Settings
- [ ] Company profile & branding
- [ ] Employee ID configuration
- [ ] Workplace GPS lat/long + attendance radius
- [ ] Attendance rules
- [ ] Leave policies
- [ ] Payroll settings
- [ ] Salary components
- [ ] Holiday calendar
- [ ] Working day configuration
- [ ] User roles and permissions
- [ ] Audit logs
- [ ] Data retention settings

## 13. UI/UX
- [ ] Modern, premium, professional interface
- [ ] Clean minimal dashboard
- [ ] Consistent palette/typography
- [ ] Collapsible sidebar navigation
- [ ] Responsive layouts
- [ ] Reusable UI components
- [ ] Advanced search/filtering
- [ ] Sortable, paginated data tables
- [ ] User-friendly forms
- [ ] Confirmation dialogs
- [ ] Loading (skeleton), empty, success, error states on every page
- [ ] Consistent design across modules

## 14. Security
- [ ] Secure auth & authorization
- [ ] Backend role/permission validation
- [ ] Private storage for documents/selfies/payslips
- [ ] Server-side attendance location validation
- [ ] Server-generated attendance timestamps
- [ ] Input validation
- [ ] Audit logs for admin changes
- [ ] Duplicate record prevention
- [ ] DB backup/recovery support
- [ ] Employee data privacy protection
- [ ] Location collected only during attendance submission
- [ ] Restricted access to confidential HR/payroll data

## Ground rules
- Admin web app + backend only, for now. No employee mobile app yet, but backend/DB must support it later.
- Single workplace — no outlet/branch management.
- Workplace location & attendance radius configured via Settings, not hardcoded.
- All policies (attendance, leave, shifts, salary components) dynamically configurable.
- Real DB integration, no hardcoded demo data.
- Build and test each module independently; don't break existing modules.
