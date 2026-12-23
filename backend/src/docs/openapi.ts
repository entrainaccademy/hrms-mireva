const objectIdSchema = { type: "string", example: "665f1c2b9c1d4a0012a4b1c1" } as const;

export const openapiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Mireva HRMS API",
    version: "1.0.0",
    description:
      "REST API for Mireva HRMS. All endpoints are prefixed with /api and (except /auth/login and /health) require a Bearer JWT from POST /auth/login. " +
      "This document covers everything the employee-side app needs: auth, your own profile, leave, payslips and attendance check-in/out — plus the admin endpoints for context.",
  },
  servers: [{ url: "/api", description: "API base path (prepend your deployed backend origin)" }],
  tags: [
    { name: "Auth" },
    { name: "Employees" },
    { name: "Designations" },
    { name: "Leave" },
    { name: "Payroll" },
    { name: "Payslips" },
    { name: "Attendance" },
    { name: "Dashboard" },
    { name: "Notifications" },
    { name: "Health" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        properties: {
          message: { type: "string" },
          code: { type: "string", description: "Stable machine-readable code when provided." },
          issues: { type: "array", items: { type: "object" }, nullable: true },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" },
        },
      },
      PhoneLoginRequest: {
        type: "object",
        required: ["phone"],
        properties: {
          phone: { type: "string", description: "10-digit mobile number, no country code or spaces.", example: "9876543210" },
        },
      },
      AuthEmployee: {
        type: "object",
        properties: {
          id: objectIdSchema,
          employeeId: { type: "string", example: "MIR-0001" },
          firstName: { type: "string" },
          lastName: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: ["super_admin", "hr_admin", "manager", "accountant"], description: "System permission level, not the employee's job title. See designation for that." },
          designation: { oneOf: [{ type: "object" }, { type: "null" }], description: "The employee's job title (e.g. Manager, HR, Barista, Staff, Server), populated as { _id, title }. Unrelated to role." },
        },
      },
      LoginResponse: {
        type: "object",
        properties: {
          token: { type: "string", description: "Short-lived access token (JWT). Send as Authorization: Bearer <token>." },
          refreshToken: { type: "string", description: "Long-lived (30-day), one-time-use token. Exchange it at POST /auth/refresh when the access token expires; store the new refreshToken each time (rotated on every use)." },
          employee: { $ref: "#/components/schemas/AuthEmployee" },
        },
      },
      SalaryStructureItem: {
        type: "object",
        properties: {
          component: objectIdSchema,
          amount: { type: "number", minimum: 0 },
        },
      },
      Employee: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          employeeId: { type: "string" },
          firstName: { type: "string" },
          lastName: { type: "string" },
          email: { type: "string", format: "email" },
          phone: { type: "string" },
          photoUrl: { type: "string", nullable: true },
          role: { type: "string", enum: ["super_admin", "hr_admin", "manager", "accountant"] },
          designation: { oneOf: [objectIdSchema, { type: "object" }], nullable: true },
          reportingManager: { oneOf: [objectIdSchema, { type: "object" }], nullable: true },
          joiningDate: { type: "string", format: "date-time" },
          employmentStatus: { type: "string", enum: ["active", "inactive", "terminated", "resigned"] },
          address: { type: "string" },
          city: { type: "string" },
          state: { type: "string" },
          pincode: { type: "string" },
          dateOfBirth: { type: "string", format: "date-time", nullable: true },
          emergencyContact: {
            type: "object",
            nullable: true,
            properties: { name: { type: "string" }, relationship: { type: "string" }, phone: { type: "string" } },
          },
          bankDetails: {
            type: "object",
            nullable: true,
            properties: {
              accountHolderName: { type: "string" },
              accountNumber: { type: "string" },
              bankName: { type: "string" },
              ifscCode: { type: "string" },
            },
          },
          salaryStructure: { type: "array", items: { $ref: "#/components/schemas/SalaryStructureItem" } },
          documents: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, url: { type: "string" }, uploadedAt: { type: "string", format: "date-time" } },
            },
          },
        },
      },
      Designation: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          title: { type: "string" },
          isActive: { type: "boolean" },
        },
      },
      LeaveType: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          name: { type: "string" },
          isPaid: { type: "boolean", description: "false means this leave type is unpaid (counts as Loss of Pay for payroll)" },
          isActive: { type: "boolean" },
        },
      },
      LeaveRequest: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          employee: { oneOf: [objectIdSchema, { type: "object" }] },
          leaveType: { oneOf: [objectIdSchema, { $ref: "#/components/schemas/LeaveType" }] },
          startDate: { type: "string", format: "date-time" },
          endDate: { type: "string", format: "date-time" },
          startSession: { type: "string", enum: ["forenoon", "afternoon"], nullable: true },
          endSession: { type: "string", enum: ["forenoon", "afternoon"], nullable: true },
          days: { type: "number" },
          reason: { type: "string" },
          status: { type: "string", enum: ["pending", "approved", "rejected", "cancelled"] },
          reviewNote: { type: "string", nullable: true },
          reviewedBy: { oneOf: [objectIdSchema, { type: "object" }], nullable: true },
          reviewedAt: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      SalaryComponent: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          name: { type: "string" },
          category: { type: "string", enum: ["earning", "deduction"] },
          isActive: { type: "boolean" },
        },
      },
      PayslipLineItem: {
        type: "object",
        properties: { name: { type: "string" }, amount: { type: "number" } },
      },
      Payslip: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          employee: { oneOf: [objectIdSchema, { type: "object" }] },
          month: { type: "integer", minimum: 1, maximum: 12 },
          year: { type: "integer" },
          earnings: { type: "array", items: { $ref: "#/components/schemas/PayslipLineItem" } },
          grossEarnings: { type: "number" },
          lopDays: { type: "number" },
          lopAmount: { type: "number" },
          deductions: { type: "array", items: { $ref: "#/components/schemas/PayslipLineItem" } },
          totalDeductions: { type: "number" },
          netPay: { type: "number" },
          status: { type: "string", enum: ["draft", "published"] },
          generatedBy: { oneOf: [objectIdSchema, { type: "object" }] },
          generatedAt: { type: "string", format: "date-time" },
          publishedAt: { type: "string", format: "date-time", nullable: true },
        },
      },
      Workplace: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          name: { type: "string" },
          latitude: { type: "number" },
          longitude: { type: "number" },
          radiusMeters: { type: "number" },
          shiftStartTime: { type: "string", example: "09:30" },
          graceMinutes: { type: "number" },
          isActive: { type: "boolean" },
        },
      },
      AttendancePunch: {
        type: "object",
        properties: {
          at: { type: "string", format: "date-time" },
          latitude: { type: "number" },
          longitude: { type: "number" },
          distanceMeters: { type: "number" },
          withinRadius: { type: "boolean" },
          workplaceName: { type: "string" },
        },
      },
      AttendanceCorrection: {
        type: "object",
        properties: {
          field: { type: "string", enum: ["checkIn", "checkOut"] },
          previousValue: { type: "string", format: "date-time", nullable: true },
          newValue: { type: "string", format: "date-time" },
          reason: { type: "string" },
          correctedBy: objectIdSchema,
          correctedAt: { type: "string", format: "date-time" },
        },
      },
      Attendance: {
        type: "object",
        properties: {
          _id: objectIdSchema,
          employee: { oneOf: [objectIdSchema, { type: "object" }] },
          date: { type: "string", format: "date-time" },
          checkIn: { allOf: [{ $ref: "#/components/schemas/AttendancePunch" }], nullable: true },
          checkOut: { allOf: [{ $ref: "#/components/schemas/AttendancePunch" }], nullable: true },
          isLate: { type: "boolean" },
          workingHours: { type: "number", nullable: true },
          corrections: { type: "array", items: { $ref: "#/components/schemas/AttendanceCorrection" } },
        },
      },
      PunchRequest: {
        type: "object",
        required: ["latitude", "longitude"],
        properties: {
          latitude: { type: "number", minimum: -90, maximum: 90 },
          longitude: { type: "number", minimum: -180, maximum: 180 },
        },
      },
    },
    responses: {
      Unauthorized: {
        description: "Missing or invalid JWT",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      Forbidden: {
        description: "Authenticated, but not allowed to perform this action",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      NotFound: {
        description: "Resource not found",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      ValidationError: {
        description: "Request body failed validation",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Liveness check",
        security: [],
        responses: { "200": { description: "OK" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in with email and password",
        security: [],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/LoginRequest" } } } },
        responses: {
          "200": { description: "Login successful", content: { "application/json": { schema: { $ref: "#/components/schemas/LoginResponse" } } } },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { description: "Invalid email or password" },
        },
      },
    },
    "/auth/login-phone": {
      post: {
        tags: ["Auth"],
        summary: "Log in with phone number only, no password",
        description: "No OTP or password is checked \u2014 the phone number alone is the credential. Fails with 409 if more than one active employee shares that phone number (log in with email instead in that case).",
        security: [],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PhoneLoginRequest" } } } },
        responses: {
          "200": { description: "Login successful", content: { "application/json": { schema: { $ref: "#/components/schemas/LoginResponse" } } } },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { description: "No active account found for this phone number" },
          "409": { description: "Multiple accounts share this phone number" },
        },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        summary: "Exchange a refresh token for a new access token (rotates the refresh token)",
        security: [],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["refreshToken"], properties: { refreshToken: { type: "string" } } } } } },
        responses: {
          "200": { description: "New tokens issued", content: { "application/json": { schema: { type: "object", properties: { token: { type: "string" }, refreshToken: { type: "string" } } } } } },
          "401": { description: "Invalid, expired, or already-used refresh token" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Revoke a refresh token (best-effort; always returns 200)",
        security: [],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object", properties: { refreshToken: { type: "string" } } } } } },
        responses: { "200": { description: "Logged out" } },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get the current logged-in employee",
        responses: {
          "200": { description: "Current employee", content: { "application/json": { schema: { type: "object", properties: { employee: { $ref: "#/components/schemas/AuthEmployee" } } } } } },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/auth/me/documents": {
      post: {
        tags: ["Auth"],
        summary: "Upload a document to your own profile",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "url"],
                properties: {
                  name: { type: "string", example: "Aadhaar card" },
                  url: { type: "string", description: "A JPG, PNG, WebP or PDF as a base64 data URL, under ~1.8MB", example: "data:application/pdf;base64,JVBERi0xLjQK..." },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Uploaded", content: { "application/json": { schema: { type: "object", properties: { documents: { type: "array", items: { type: "object" } } } } } } },
          "400": { $ref: "#/components/responses/ValidationError" },
        },
      },
    },
    "/auth/me/documents/{id}": {
      delete: {
        tags: ["Auth"],
        summary: "Delete one of your own uploaded documents",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        responses: { "200": { description: "Deleted", content: { "application/json": { schema: { type: "object", properties: { documents: { type: "array", items: { type: "object" } } } } } } } },
      },
    },
    "/employees": {
      get: {
        tags: ["Employees"],
        summary: "List employees (paginated, searchable)",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "designation", in: "query", schema: { type: "string" } },
          { name: "employmentStatus", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
        ],
        responses: {
          "200": {
            description: "Employee list",
            content: { "application/json": { schema: { type: "object", properties: { employees: { type: "array", items: { $ref: "#/components/schemas/Employee" } }, total: { type: "integer" }, page: { type: "integer" }, limit: { type: "integer" }, pages: { type: "integer" } } } } },
          },
        },
      },
      post: {
        tags: ["Employees"],
        summary: "Create an employee (super_admin, hr_admin)",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "201": { description: "Created", content: { "application/json": { schema: { type: "object", properties: { employee: { $ref: "#/components/schemas/Employee" } } } } } },
          "400": { $ref: "#/components/responses/ValidationError" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/employees/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
      get: {
        tags: ["Employees"],
        summary: "Get one employee",
        responses: { "200": { description: "Employee", content: { "application/json": { schema: { type: "object", properties: { employee: { $ref: "#/components/schemas/Employee" } } } } } }, "404": { $ref: "#/components/responses/NotFound" } },
      },
      patch: {
        tags: ["Employees"],
        summary: "Update an employee, including salaryStructure (super_admin, hr_admin)",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "200": { description: "Updated" }, "400": { $ref: "#/components/responses/ValidationError" }, "403": { $ref: "#/components/responses/Forbidden" }, "404": { $ref: "#/components/responses/NotFound" } },
      },
      delete: {
        tags: ["Employees"],
        summary: "Deactivate an employee (super_admin, hr_admin)",
        responses: { "200": { description: "Deactivated" }, "403": { $ref: "#/components/responses/Forbidden" } },
      },
    },
    "/employees/{id}/permanent": {
      delete: {
        tags: ["Employees"],
        summary: "Permanently delete an employee (super_admin, hr_admin)",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        responses: { "200": { description: "Deleted" }, "403": { $ref: "#/components/responses/Forbidden" } },
      },
    },
    "/designations": {
      get: { tags: ["Designations"], summary: "List designations", responses: { "200": { description: "Designation list", content: { "application/json": { schema: { type: "object", properties: { designations: { type: "array", items: { $ref: "#/components/schemas/Designation" } } } } } } } } },
      post: { tags: ["Designations"], summary: "Create a designation (super_admin, hr_admin)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["title"], properties: { title: { type: "string" } } } } } }, responses: { "201": { description: "Created" }, "403": { $ref: "#/components/responses/Forbidden" } } },
    },
    "/designations/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
      get: { tags: ["Designations"], summary: "Get one designation", responses: { "200": { description: "Designation" }, "404": { $ref: "#/components/responses/NotFound" } } },
      patch: { tags: ["Designations"], summary: "Update a designation (super_admin, hr_admin)", responses: { "200": { description: "Updated" }, "403": { $ref: "#/components/responses/Forbidden" } } },
      delete: { tags: ["Designations"], summary: "Deactivate a designation (super_admin, hr_admin)", responses: { "200": { description: "Deactivated" }, "403": { $ref: "#/components/responses/Forbidden" } } },
    },
    "/designations/{id}/permanent": {
      delete: { tags: ["Designations"], summary: "Permanently delete a designation (super_admin, hr_admin)", parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }], responses: { "200": { description: "Deleted" } } },
    },
    "/dashboard/summary": {
      get: { tags: ["Dashboard"], summary: "Admin dashboard counts", responses: { "200": { description: "Summary" } } },
    },
    "/leave/types": {
      get: { tags: ["Leave"], summary: "List leave types", responses: { "200": { description: "Leave type list", content: { "application/json": { schema: { type: "object", properties: { leaveTypes: { type: "array", items: { $ref: "#/components/schemas/LeaveType" } } } } } } } } },
      post: { tags: ["Leave"], summary: "Create a leave type (super_admin, hr_admin)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name"], properties: { name: { type: "string" }, isPaid: { type: "boolean", default: true } } } } } }, responses: { "201": { description: "Created" } } },
    },
    "/leave/types/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
      patch: { tags: ["Leave"], summary: "Update a leave type (super_admin, hr_admin)", responses: { "200": { description: "Updated" } } },
      delete: { tags: ["Leave"], summary: "Delete a leave type if unused (super_admin, hr_admin)", responses: { "200": { description: "Deleted" }, "409": { description: "In use; deactivate instead" } } },
    },
    "/leave/requests": {
      get: {
        tags: ["Leave"],
        summary: "List leave requests. Non-admins only ever see their own.",
        parameters: [
          { name: "scope", in: "query", schema: { type: "string", enum: ["mine", "approvals"] }, description: "Admin only: 'mine' for their own requests, 'approvals' for everyone else's" },
          { name: "status", in: "query", schema: { type: "string", enum: ["pending", "approved", "rejected", "cancelled"] } },
        ],
        responses: { "200": { description: "Leave request list", content: { "application/json": { schema: { type: "object", properties: { leaveRequests: { type: "array", items: { $ref: "#/components/schemas/LeaveRequest" } } } } } } } },
      },
      post: {
        tags: ["Leave"],
        summary: "Apply for leave (as the logged-in employee)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["leaveType", "startDate", "endDate", "reason"],
                properties: {
                  leaveType: objectIdSchema,
                  startDate: { type: "string", example: "2026-01-15" },
                  endDate: { type: "string", example: "2026-01-16" },
                  startSession: { type: "string", enum: ["forenoon", "afternoon"] },
                  endSession: { type: "string", enum: ["forenoon", "afternoon"] },
                  reason: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Created" }, "400": { $ref: "#/components/responses/ValidationError" }, "409": { description: "Overlaps an existing request" } },
      },
    },
    "/leave/requests/{id}/decision": {
      patch: {
        tags: ["Leave"],
        summary: "Approve or reject a leave request (super_admin, hr_admin)",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["decision"], properties: { decision: { type: "string", enum: ["approved", "rejected"] }, reviewNote: { type: "string" } } } } } },
        responses: { "200": { description: "Updated" }, "403": { $ref: "#/components/responses/Forbidden" } },
      },
    },
    "/leave/requests/{id}/cancel": {
      patch: {
        tags: ["Leave"],
        summary: "Cancel your own pending leave request",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        responses: { "200": { description: "Cancelled" } },
      },
    },
    "/leave/requests/{id}": {
      delete: {
        tags: ["Leave"],
        summary: "Delete a rejected or cancelled leave request",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        responses: { "200": { description: "Deleted" } },
      },
    },
    "/payroll/components": {
      get: { tags: ["Payroll"], summary: "List salary components (earning/deduction types)", responses: { "200": { description: "Component list", content: { "application/json": { schema: { type: "object", properties: { salaryComponents: { type: "array", items: { $ref: "#/components/schemas/SalaryComponent" } } } } } } } } },
      post: { tags: ["Payroll"], summary: "Create a salary component (super_admin, hr_admin, accountant)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name", "category"], properties: { name: { type: "string" }, category: { type: "string", enum: ["earning", "deduction"] } } } } } }, responses: { "201": { description: "Created" } } },
    },
    "/payroll/components/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
      patch: { tags: ["Payroll"], summary: "Update a salary component (super_admin, hr_admin, accountant)", responses: { "200": { description: "Updated" } } },
      delete: { tags: ["Payroll"], summary: "Delete a salary component if unused (super_admin, hr_admin, accountant)", responses: { "200": { description: "Deleted" }, "409": { description: "In use; deactivate instead" } } },
    },
    "/payslips": {
      get: {
        tags: ["Payslips"],
        summary: "List payslips. Non-admins only see their own published payslips.",
        parameters: [
          { name: "employee", in: "query", schema: objectIdSchema, description: "Admin only" },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "status", in: "query", schema: { type: "string", enum: ["draft", "published"] }, description: "Admin only; non-admins are always restricted to published" },
        ],
        responses: { "200": { description: "Payslip list", content: { "application/json": { schema: { type: "object", properties: { payslips: { type: "array", items: { $ref: "#/components/schemas/Payslip" } } } } } } } },
      },
    },
    "/payslips/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
      get: { tags: ["Payslips"], summary: "Get one payslip (owner, or admin)", responses: { "200": { description: "Payslip", content: { "application/json": { schema: { type: "object", properties: { payslip: { $ref: "#/components/schemas/Payslip" } } } } } } }, "403": { $ref: "#/components/responses/Forbidden" }, "404": { $ref: "#/components/responses/NotFound" } },
      delete: { tags: ["Payslips"], summary: "Delete a draft payslip (super_admin, hr_admin, accountant)", responses: { "200": { description: "Deleted" }, "409": { description: "Published payslips cannot be deleted" } } },
    },
    "/payslips/{id}/pdf": {
      get: {
        tags: ["Payslips"],
        summary: "Download a payslip as a PDF (owner, or admin)",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        responses: {
          "200": { description: "PDF file", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/payslips/generate": {
      post: {
        tags: ["Payslips"],
        summary: "Generate (or regenerate a draft) payslip for an employee + month (super_admin, hr_admin, accountant)",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["employee", "month", "year"], properties: { employee: objectIdSchema, month: { type: "integer", minimum: 1, maximum: 12 }, year: { type: "integer" } } } } } },
        responses: { "201": { description: "Generated" }, "200": { description: "Regenerated (was already a draft)" }, "400": { description: "Employee has no salary structure set" }, "409": { description: "Already published; delete first to regenerate" } },
      },
    },
    "/payslips/{id}/publish": {
      patch: {
        tags: ["Payslips"],
        summary: "Publish a draft payslip, making it visible to the employee (super_admin, hr_admin, accountant)",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        responses: { "200": { description: "Published" }, "409": { description: "Already published" } },
      },
    },
    "/attendance/workplaces": {
      get: { tags: ["Attendance"], summary: "List configured workplaces", responses: { "200": { description: "Workplace list", content: { "application/json": { schema: { type: "object", properties: { workplaces: { type: "array", items: { $ref: "#/components/schemas/Workplace" } } } } } } } } },
      post: { tags: ["Attendance"], summary: "Create a workplace (super_admin, hr_admin)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name", "latitude", "longitude", "radiusMeters", "shiftStartTime", "graceMinutes"], properties: { name: { type: "string" }, latitude: { type: "number" }, longitude: { type: "number" }, radiusMeters: { type: "number" }, shiftStartTime: { type: "string", example: "09:30" }, graceMinutes: { type: "number" } } } } } }, responses: { "201": { description: "Created" } } },
    },
    "/attendance/workplaces/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
      patch: { tags: ["Attendance"], summary: "Update a workplace (super_admin, hr_admin)", responses: { "200": { description: "Updated" } } },
      delete: { tags: ["Attendance"], summary: "Delete a workplace (super_admin, hr_admin)", responses: { "200": { description: "Deleted" } } },
    },
    "/attendance/check-in": {
      post: {
        tags: ["Attendance"],
        summary: "Check in for today — employee app endpoint",
        description:
          "Call this with the employee's current GPS position (a live device reading, never a manually typed value). " +
          "The server finds the nearest configured workplace and rejects with 403 if the employee is outside that workplace's radius. One check-in per employee per calendar day (Asia/Kolkata).",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PunchRequest" } } } },
        responses: {
          "201": { description: "Checked in", content: { "application/json": { schema: { type: "object", properties: { attendance: { $ref: "#/components/schemas/Attendance" } } } } } },
          "400": { description: "No workplace configured yet" },
          "403": { description: "Outside the configured workplace radius", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          "409": { description: "Already checked in today" },
        },
      },
    },
    "/attendance/check-out": {
      post: {
        tags: ["Attendance"],
        summary: "Check out for today — employee app endpoint",
        description: "Same rules as check-in: current GPS within the workplace radius. Requires a prior check-in today with no check-out yet.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PunchRequest" } } } },
        responses: {
          "200": { description: "Checked out", content: { "application/json": { schema: { type: "object", properties: { attendance: { $ref: "#/components/schemas/Attendance" } } } } } },
          "400": { description: "No workplace configured yet" },
          "403": { description: "Outside the configured workplace radius", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          "409": { description: "Not checked in yet, or already checked out" },
        },
      },
    },
    "/attendance/me": {
      get: {
        tags: ["Attendance"],
        summary: "Your own recent attendance (last 60 days) — employee app endpoint",
        parameters: [
          { name: "from", in: "query", schema: { type: "string", example: "2026-01-01" } },
          { name: "to", in: "query", schema: { type: "string", example: "2026-01-31" } },
        ],
        responses: { "200": { description: "Attendance list", content: { "application/json": { schema: { type: "object", properties: { attendance: { type: "array", items: { $ref: "#/components/schemas/Attendance" } } } } } } } },
      },
    },
    "/attendance": {
      get: {
        tags: ["Attendance"],
        summary: "List attendance records across employees (super_admin, hr_admin)",
        parameters: [
          { name: "employee", in: "query", schema: objectIdSchema },
          { name: "designation", in: "query", schema: objectIdSchema },
          { name: "status", in: "query", schema: { type: "string", enum: ["late", "not-checked-out"] } },
          { name: "from", in: "query", schema: { type: "string", example: "2026-01-01" } },
          { name: "to", in: "query", schema: { type: "string", example: "2026-01-31" } },
        ],
        responses: { "200": { description: "Attendance list", content: { "application/json": { schema: { type: "object", properties: { attendance: { type: "array", items: { $ref: "#/components/schemas/Attendance" } } } } } } }, "403": { $ref: "#/components/responses/Forbidden" } },
      },
    },
    "/attendance/{id}/correct": {
      patch: {
        tags: ["Attendance"],
        summary: "Manually correct a check-in/check-out time, with a mandatory reason (super_admin, hr_admin)",
        parameters: [{ name: "id", in: "path", required: true, schema: objectIdSchema }],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["field", "value", "reason"], properties: { field: { type: "string", enum: ["checkIn", "checkOut"] }, value: { type: "string", format: "date-time" }, reason: { type: "string" } } } } } },
        responses: { "200": { description: "Corrected" }, "400": { description: "No punch recorded yet for that field" }, "403": { $ref: "#/components/responses/Forbidden" } },
      },
    },
    "/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "Your own notification feed (pending leave to review if you can approve it, leave decisions on your own requests, upcoming birthdays/anniversaries)",
        responses: {
          "200": {
            description: "Notifications",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    notifications: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          key: { type: "string" },
                          title: { type: "string" },
                          description: { type: "string" },
                          href: { type: "string" },
                          category: { type: "string", enum: ["leave", "occasion"] },
                          date: { type: "string", format: "date-time" },
                          read: { type: "boolean" },
                        },
                      },
                    },
                    unreadCount: { type: "integer" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/notifications/read-all": {
      patch: { tags: ["Notifications"], summary: "Mark every current notification as read", responses: { "200": { description: "Marked as read" } } },
    },
    "/notifications/{key}/read": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark one notification as read",
        parameters: [{ name: "key", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Marked as read" }, "404": { $ref: "#/components/responses/NotFound" } },
      },
    },
    "/notifications/{key}": {
      delete: {
        tags: ["Notifications"],
        summary: "Dismiss a notification (hides it; does not affect the underlying leave request/occasion)",
        parameters: [{ name: "key", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Dismissed" }, "404": { $ref: "#/components/responses/NotFound" } },
      },
    },
    "/notifications/devices": {
      post: {
        tags: ["Notifications"],
        summary: "Register this device's Expo push token to receive push notifications (leave decisions, payslip published, new leave requests for approvers)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["token", "platform"],
                properties: {
                  token: { type: "string", description: "An Expo push token, e.g. ExponentPushToken[xxxxxxxx]", example: "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]" },
                  platform: { type: "string", enum: ["ios", "android", "web"] },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Registered" }, "400": { $ref: "#/components/responses/ValidationError" } },
      },
    },
    "/notifications/devices/{token}": {
      delete: {
        tags: ["Notifications"],
        summary: "Unregister this device's push token (call on logout)",
        parameters: [{ name: "token", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Unregistered" } },
      },
    },
  },
} as const;
