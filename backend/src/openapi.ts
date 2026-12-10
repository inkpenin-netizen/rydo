const response = { description: "JSON result; errors use { error, issues? }" };
const body = (schema: unknown) => ({
  required: true,
  content: { "application/json": { schema } },
});
const object = (
  properties: Record<string, unknown>,
  required = Object.keys(properties),
) => ({ type: "object", additionalProperties: false, properties, required });
const text = { type: "string" };
const operation = (description: string, requestBody?: unknown) => ({
  description,
  ...(requestBody ? { requestBody } : {}),
  responses: {
    "200": response,
    "400": response,
    "401": response,
    "403": response,
    "409": response,
    "503": response,
  },
});
export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Pickus administration foundation",
    version: "0.1.0",
    description:
      "Implemented routes only. Cookie mutations require Origin matching ADMIN_ORIGIN. Mobile APIs require Firebase bearer authentication; legacy Captain sessions are not accepted.",
  },
  servers: [{ url: "/" }],
  security: [{ adminCookie: [] }],
  components: {
    securitySchemes: {
      adminCookie: { type: "apiKey", in: "cookie", name: "pickus_access" },
      firebaseBearer: { type: "http", scheme: "bearer" },
    },
    schemas: {
      Campaign: {
        type: "object",
        required: [
          "name",
          "title",
          "description",
          "category",
          "application",
          "audience",
          "destination",
          "expiresAt",
        ],
        properties: {
          name: text,
          title: text,
          description: text,
          category: text,
          application: { enum: ["CAPTAIN", "MEDICAL"] },
          audience: {
            type: "object",
            properties: {
              ids: { type: "array", items: { type: "string", format: "uuid" } },
              city: text,
              zone: text,
              vehicle: text,
              availability: { enum: ["ONLINE", "OFFLINE", "BUSY"] },
              kycStatus: text,
            },
            additionalProperties: false,
          },
          destination: text,
          externalUrl: { type: ["string", "null"], format: "uri" },
          mediaId: { type: ["string", "null"], format: "uuid" },
          expiresAt: { type: "string", format: "date-time" },
          priority: { enum: ["NORMAL", "HIGH"] },
        },
      },
    },
  },
  paths: {
    "/health": { get: { ...operation("Database health probe"), security: [] } },
    "/api/auth/login": {
      post: {
        ...operation(
          "Sign in; sets HTTP-only access and refresh cookies",
          body(
            object({
              email: { type: "string", format: "email" },
              password: text,
            }),
          ),
        ),
        security: [],
      },
    },
    "/api/auth/refresh": {
      post: {
        ...operation(
          "Atomically rotate the refresh cookie; old session becomes invalid",
        ),
        security: [],
      },
    },
    "/api/auth/logout": {
      post: operation("Revoke refresh session and clear cookies"),
    },
    "/api/auth/me": {
      get: operation("Read current identity and effective permissions"),
    },
    "/api/auth/sessions": { get: operation("List your active sessions") },
    "/api/auth/logout-all": { post: operation("Revoke all your sessions") },
    "/api/auth/change-password": {
      post: operation(
        "Change password and revoke all sessions",
        body(
          object({
            currentPassword: text,
            password: { type: "string", minLength: 12, maxLength: 72 },
          }),
        ),
      ),
    },
    "/api/dashboard": {
      get: operation("Administration counts; requires dashboard.view"),
    },
    "/api/permissions": {
      get: operation("Supported permission registry; requires roles.view"),
    },
    "/api/roles": {
      get: operation("List roles; requires roles.view"),
      post: operation(
        "Create role; Super Admin only",
        body(
          object({ name: text, permissions: { type: "array", items: text } }),
        ),
      ),
    },
    "/api/roles/{id}": {
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      patch: operation(
        "Edit role; Super Admin only",
        body(
          object({ name: text, permissions: { type: "array", items: text } }),
        ),
      ),
    },
    "/api/admins": {
      get: operation(
        "Paginated administrators; search and page query parameters; admins.view",
      ),
      post: operation(
        "Create administrator; Super Admin only",
        body(
          object({
            name: text,
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 12, maxLength: 72 },
            roleIds: {
              type: "array",
              items: { type: "string", format: "uuid" },
            },
          }),
        ),
      ),
    },
    "/api/admins/{id}": {
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      patch: operation(
        "Change account activation and roles; requires Super Admin password reauthentication",
        body(
          object({
            active: { type: "boolean" },
            roleIds: {
              type: "array",
              items: { type: "string", format: "uuid" },
            },
            currentPassword: text,
          }),
        ),
      ),
    },
    "/api/audit": {
      get: operation("Paginated immutable audit history; audit.view"),
    },
    "/api/admin/notifications": {
      get: operation(
        "Paginated campaigns; search and page; notifications.view",
      ),
      post: operation(
        "Create draft; notifications.create",
        body({ $ref: "#/components/schemas/Campaign" }),
      ),
    },
    "/api/admin/notifications/summary": {
      get: operation(
        "Submission/open counts and provider configuration; notifications.analytics",
      ),
    },
    "/api/admin/notifications/preview-audience": {
      post: operation(
        "Eligible opted-in accounts and active-device estimates; notifications.view",
        body(
          object({
            application: { enum: ["CAPTAIN", "MEDICAL"] },
            audience: { type: "object" },
          }),
        ),
      ),
    },
    "/api/admin/media": {
      get: operation(
        "List first 20 reusable images; page query; notifications.view",
      ),
    },
    "/api/admin/notifications/upload-image": {
      post: operation(
        "Validate, center-crop and compress raster image, then store in Supabase Storage; notifications.upload",
        {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { image: { type: "string", format: "binary" } },
                required: ["image"],
              },
            },
          },
        },
      ),
    },
    "/api/admin/notifications/{id}": {
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      get: operation("Read campaign; notifications.view"),
      patch: operation(
        "Replace editable draft; notifications.edit",
        body({ $ref: "#/components/schemas/Campaign" }),
      ),
    },
    ...Object.fromEntries(
      [
        "submit",
        "approve",
        "send",
        "schedule",
        "cancel",
        "retry",
        "analytics",
      ].map((action) => [
        `/api/admin/notifications/{id}/${action}`,
        {
          parameters: [
            {
              in: "path",
              name: "id",
              required: true,
              schema: { type: "string", format: "uuid" },
            },
          ],
          [action === "analytics" ? "get" : "post"]: operation(
            {
              submit:
                "Submit draft for independent approval; notifications.send",
              approve:
                "Approve another administrator’s submitted campaign; notifications.approve",
              send: "Queue independently approved campaign now; notifications.send and notifications.bulk",
              schedule:
                "Schedule independently approved campaign; notifications.schedule and notifications.bulk",
              cancel:
                "Cancel draft, submitted or scheduled campaign; notifications.cancel",
              retry:
                "Retry explicit transient provider rejections; never UNKNOWN submissions; notifications.send and notifications.bulk",
              analytics:
                "Recipient and provider counts; notifications.analytics",
            }[action]!,
            action === "schedule"
              ? body(
                  object({
                    scheduledAt: { type: "string", format: "date-time" },
                  }),
                )
              : undefined,
          ),
        },
      ]),
    ),
    "/api/devices/register-token": {
      post: {
        ...operation(
          "Register or refresh a device token for provisioned Firebase identity",
          body(object({ token: text, platform: { enum: ["ANDROID", "IOS"] } })),
        ),
        security: [{ firebaseBearer: [] }],
      },
      delete: {
        ...operation("Deactivate own token", body(object({ token: text }))),
        security: [{ firebaseBearer: [] }],
      },
    },
    "/api/notifications/preferences": {
      patch: {
        ...operation(
          "Update your promotional opt-in",
          body(object({ promotionalOptIn: { type: "boolean" } })),
        ),
        security: [{ firebaseBearer: [] }],
      },
    },
    "/api/captains/notifications": {
      get: {
        ...operation(
          "Paginated own inbox, including notifications whose push failed",
        ),
        security: [{ firebaseBearer: [] }],
      },
    },
    "/api/captains/notifications/read-all": {
      patch: {
        ...operation("Mark own inbox read"),
        security: [{ firebaseBearer: [] }],
      },
    },
    "/api/captains/notifications/{id}/read": {
      parameters: [
        {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      patch: {
        ...operation("Mark own notification read"),
        security: [{ firebaseBearer: [] }],
      },
    },
    "/api/notifications/events": {
      post: {
        ...operation(
          "Idempotent own OPEN/CLICK event",
          body(
            object({
              campaignId: { type: "string", format: "uuid" },
              event: { enum: ["OPEN", "CLICK"] },
            }),
          ),
        ),
        security: [{ firebaseBearer: [] }],
      },
    },
  },
};
