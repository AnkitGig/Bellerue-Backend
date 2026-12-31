export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Bellerue API',
    version: '1.0.0',
    description:
      'REST API documentation for Bellerue — Super Admin, Operator, Driver App, and Customer App.',
  },
  servers: [
    {
      url: process.env.SWAGGER_BASE_URL || 'https://node.aitechnotech.in/bellerue/api/v1',
      description: 'Production Server',
    },
    {
      url: 'http://localhost:5008/api/v1',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Admin' },
    { name: 'Operator' },
    { name: 'Driver App' },
    { name: 'Customer App' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'API Health Check',
        security: [],
        responses: { 200: { description: 'Service is running' } },
      },
    },
    '/vehicle-categories': {
      get: {
        tags: ['Customer App'],
        summary: 'List active vehicle categories (public / ride picker)',
        security: [],
        responses: { 200: { description: 'Active vehicle categories sorted by sortOrder' } },
      },
    },
    '/auth/operator/plans': {
      get: {
        tags: ['Auth'],
        summary: 'List operator subscription plans (Basic, Pro, Premium)',
        security: [],
        responses: { 200: { description: 'Plan definitions with capacity & earn-first amounts' } },
      },
    },
    '/auth/operators/search': {
      get: {
        tags: ['Auth'],
        summary: 'Public privacy-safe operator search (returns id, name, city only)',
        security: [],
        parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string', example: 'Senne' } }],
        responses: { 200: { description: 'Matching operators list' } },
      },
    },
    '/auth/operator/lookup': {
      get: {
        tags: ['Auth'],
        summary: 'Lookup company by VAT or registration number',
        security: [],
        parameters: [{ name: 'vat', in: 'query', required: true, schema: { type: 'string', example: 'BE 0478.123.456' } }],
        responses: { 200: { description: 'Lookup result' } },
      },
    },
    '/auth/operator/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register operator account (5-step onboarding)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['companyName', 'vatNumber', 'name', 'email', 'password', 'acceptedTerms'],
                properties: {
                  companyName: { type: 'string', example: 'Technorizen Mobility BV' },
                  vatNumber: { type: 'string', example: 'BE 0999.111.222' },
                  companyAddress: { type: 'string', example: 'Rue Royale 10, 1000 Brussels' },
                  alsoDriver: { type: 'boolean', default: false },
                  plan: { type: 'string', enum: ['BASIC', 'PRO', 'PREMIUM'], default: 'BASIC' },
                  name: { type: 'string', example: 'Ankit Chouhan' },
                  phone: { type: 'string', example: '+32 470 00 00 99' },
                  email: { type: 'string', example: 'operator@example.be' },
                  password: { type: 'string', example: 'demo1234' },
                  vehicleCount: { type: 'integer', default: 1 },
                  invitedDriverIds: { type: 'string', example: '[]' },
                  licenseRegions: { type: 'string', example: '[{"region":"Brussels","dueDate":"2027-06-12"}]' },
                  acceptedTerms: { type: 'boolean', example: true },
                  companyRegDoc: { type: 'string', format: 'binary', description: 'Company registration image/PDF (max 10 MB)' },
                  brusselsLicenseDoc: { type: 'string', format: 'binary', description: 'Brussels license image/PDF' },
                  flandersLicenseDoc: { type: 'string', format: 'binary', description: 'Flanders license image/PDF' },
                  walloniaLicenseDoc: { type: 'string', format: 'binary', description: 'Wallonia license image/PDF' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Operator application submitted (status: PENDING)' } },
      },
    },
    '/auth/driver/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register driver account (5-step onboarding with documents)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['firstName', 'email', 'password', 'acceptedTerms'],
                properties: {
                  firstName: { type: 'string', example: 'Shesh' },
                  lastName: { type: 'string', example: 'Singh' },
                  phone: { type: 'string', example: '+32 470 00 00 01' },
                  email: { type: 'string', example: 'newdriver@bellerue.be' },
                  password: { type: 'string', example: 'demo1234' },
                  hasOperator: { type: 'boolean', default: false },
                  operatorId: { type: 'string' },
                  acceptedTerms: { type: 'boolean', example: true },
                  idDoc: { type: 'string', format: 'binary', description: 'Document ID (PDF/PNG/JPG, max 10 MB)' },
                  drivingLicenceDoc: { type: 'string', format: 'binary', description: 'Driving licence document' },
                  driverCardDoc: { type: 'string', format: 'binary', description: 'Driver card document' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Driver application submitted for review' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login (Admin, Operator, Driver, Customer)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@demo.be' },
                  password: { type: 'string', example: 'demo1234' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Returns user + accessToken + refreshToken' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register Customer or Driver',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['firstName', 'email', 'password'],
                properties: {
                  firstName: { type: 'string', example: 'Thomas' },
                  lastName: { type: 'string', example: 'Peeters' },
                  email: { type: 'string', example: 'you@example.com' },
                  phone: { type: 'string', example: '+32 470 12 34 56', description: 'Optional' },
                  password: { type: 'string', example: 'secret123' },
                  companyName: { type: 'string', example: 'Acme BV', description: 'Optional (for invoicing)' },
                  vatNumber: { type: 'string', example: 'BE0123456789', description: 'Optional (for invoicing)' },
                  role: { type: 'string', enum: ['CUSTOMER', 'DRIVER'], default: 'CUSTOMER' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Account created (returns user object, without tokens)' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access token',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'New tokens issued' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get logged-in user profile',
        responses: { 200: { description: 'Current user' } },
      },
    },
    '/auth/profile': {
      patch: {
        tags: ['Auth'],
        summary: 'Update logged-in user profile (supports avatar upload)',
        requestBody: {
          required: false,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Jay' },
                  email: { type: 'string', example: 'jay@gmail.com' },
                  phone: { type: 'string', example: '+32 470 12 34 56' },
                  gender: { type: 'string', enum: ['Female', 'Male', 'Other'] },
                  companyName: { type: 'string', example: 'Bellerue SPRL' },
                  companyAddress: { type: 'string', example: 'Avenue Louise 149, 1050 Bruxelles' },
                  vatNumber: { type: 'string', example: 'BE0123456789' },
                  avatar: { type: 'string', format: 'binary', description: 'Profile photo (PNG/JPG)' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Profile updated successfully' } },
      },
    },
    '/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Change password (logged-in user)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string', example: 'oldpass123' },
                  newPassword: { type: 'string', example: 'newpass123' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Password changed successfully' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Request password reset OTP (currently static OTP: 0000)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', example: 'jay@gmail.com' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'OTP sent to email (static: 0000)' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset password using OTP (static: 0000)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'otp', 'newPassword'],
                properties: {
                  email: { type: 'string', example: 'jay@gmail.com' },
                  otp: { type: 'string', example: '0000' },
                  newPassword: { type: 'string', example: 'newpass123' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Password reset successfully' } },
      },
    },

    // ADMIN
    '/admin/operators': {
      get: {
        tags: ['Admin'],
        summary: 'List operators (paginated)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Operators list' } },
      },
      post: {
        tags: ['Admin'],
        summary: 'Create operator',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'contact', 'vat', 'city'],
                properties: {
                  name: { type: 'string', example: 'Antwerp Mobility BV' },
                  contact: { type: 'string', example: 'Luc Janssens' },
                  email: { type: 'string', example: 'info@antwerp-mobility.be' },
                  phone: { type: 'string', example: '+32 475 11 22 33' },
                  vat: { type: 'string', example: 'BE 0412.345.678' },
                  city: { type: 'string', example: 'Antwerp' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Operator created' } },
      },
    },
    '/admin/operators/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get operator details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Operator details' } },
      },
    },
    '/admin/operators/{id}/status': {
      patch: {
        tags: ['Admin'],
        summary: 'Update operator status',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: {
                    type: 'string',
                    enum: ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED', 'REUPLOAD_REQUESTED'],
                  },
                  reason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Operator status updated' } },
      },
    },
    '/admin/vehicles': {
      get: {
        tags: ['Admin'],
        summary: 'List all vehicles',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'fuel', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Vehicles list' } },
      },
    },
    '/admin/vehicles/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get vehicle details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Vehicle details' } },
      },
    },
    '/admin/vehicles/{id}/status': {
      patch: {
        tags: ['Admin'],
        summary: 'Approve / reject / request docs for vehicle',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['APPROVED', 'REJECTED', 'UNDER_REVIEW', 'REUPLOAD_REQUESTED'] },
                  reason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Vehicle status updated' } },
      },
    },
    '/admin/vehicle-categories': {
      get: {
        tags: ['Admin'],
        summary: 'List all vehicle categories (active & inactive)',
        responses: { 200: { description: 'Vehicle categories list' } },
      },
      post: {
        tags: ['Admin'],
        summary: 'Create vehicle category (supports image upload)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Bellerue Taxi' },
                  description: { type: 'string', example: 'Licensed Brussels taxi' },
                  minSeats: { type: 'integer', default: 1 },
                  maxSeats: { type: 'integer', default: 4 },
                  baseFare: { type: 'number', example: 2.5 },
                  perKm: { type: 'number', example: 1.8 },
                  perMin: { type: 'number', example: 0.35 },
                  minFare: { type: 'number', example: 6.0 },
                  commissionPercent: { type: 'number', example: 0 },
                  sortOrder: { type: 'integer', example: 1 },
                  isActive: { type: 'boolean', default: true },
                  image: { type: 'string', format: 'binary', description: 'Category vehicle image (PNG/JPG/WEBP)' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Vehicle category created' } },
      },
    },
    '/admin/vehicle-categories/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get vehicle category by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Vehicle category details' } },
      },
      patch: {
        tags: ['Admin'],
        summary: 'Update vehicle category (supports image upload)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: false,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  minSeats: { type: 'integer' },
                  maxSeats: { type: 'integer' },
                  baseFare: { type: 'number' },
                  perKm: { type: 'number' },
                  perMin: { type: 'number' },
                  minFare: { type: 'number' },
                  commissionPercent: { type: 'number' },
                  sortOrder: { type: 'integer' },
                  isActive: { type: 'boolean' },
                  image: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Vehicle category updated' } },
      },
      delete: {
        tags: ['Admin'],
        summary: 'Delete vehicle category (if no vehicles assigned)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Vehicle category deleted' } },
      },
    },
    '/admin/documents/{id}/status': {
      patch: {
        tags: ['Admin'],
        summary: 'Approve / reject / request re-upload for a document',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['APPROVED', 'REJECTED', 'UNDER_REVIEW', 'REUPLOAD_REQUESTED'] },
                  reason: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Document status updated' } },
      },
    },
    '/admin/drivers': {
      get: {
        tags: ['Admin'],
        summary: 'List all drivers',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Drivers list' } },
      },
    },
    '/admin/drivers/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get driver details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Driver details' } },
      },
    },
    '/admin/trips': {
      get: { tags: ['Admin'], summary: 'List all trips', responses: { 200: { description: 'Trips list' } } },
    },
    '/admin/trips/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get trip details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Trip details' } },
      },
    },
    '/admin/revenue/summary': {
      get: { tags: ['Admin'], summary: 'Platform revenue summary', responses: { 200: { description: 'Totals' } } },
    },
    '/admin/notifications': {
      get: { tags: ['Admin'], summary: 'Admin notifications', responses: { 200: { description: 'List' } } },
    },
    '/admin/notifications/read-all': {
      patch: { tags: ['Admin'], summary: 'Mark all admin notifications read', responses: { 200: { description: 'Done' } } },
    },
    '/admin/settings': {
      get: { tags: ['Admin'], summary: 'Get platform settings', responses: { 200: { description: 'Settings' } } },
      patch: { tags: ['Admin'], summary: 'Update platform settings', responses: { 200: { description: 'Updated' } } },
    },

    // OPERATOR
    '/operator/company': {
      get: { tags: ['Operator'], summary: 'Get own company profile', responses: { 200: { description: 'Profile' } } },
      patch: { tags: ['Operator'], summary: 'Update own company profile', responses: { 200: { description: 'Updated' } } },
    },
    '/operator/vehicles': {
      get: { tags: ['Operator'], summary: 'List own vehicles', responses: { 200: { description: 'Vehicles' } } },
      post: { tags: ['Operator'], summary: 'Add vehicle', responses: { 201: { description: 'Created' } } },
    },
    '/operator/vehicles/{id}': {
      get: {
        tags: ['Operator'],
        summary: 'Get own vehicle details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Vehicle' } },
      },
      delete: {
        tags: ['Operator'],
        summary: 'Delete vehicle (if no trips/assignments)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Deleted' } },
      },
    },
    '/operator/driver-requests': {
      get: { tags: ['Operator'], summary: 'List driver join requests', responses: { 200: { description: 'Requests' } } },
    },
    '/operator/driver-requests/{id}/status': {
      patch: {
        tags: ['Operator'],
        summary: 'Approve / reject / suspend driver request',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Updated' } },
      },
    },
    '/operator/assignments': {
      get: { tags: ['Operator'], summary: 'List vehicle assignments', responses: { 200: { description: 'Assignments' } } },
      post: { tags: ['Operator'], summary: 'Assign vehicle to driver', responses: { 201: { description: 'Assigned' } } },
    },
    '/operator/assignments/{id}/end': {
      patch: {
        tags: ['Operator'],
        summary: 'End active assignment today',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Ended' } },
      },
    },
    '/operator/assignments/{id}': {
      delete: {
        tags: ['Operator'],
        summary: 'Cancel future scheduled assignment',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Cancelled' } },
      },
    },
    '/operator/trips': {
      get: { tags: ['Operator'], summary: 'List operator trips', responses: { 200: { description: 'Trips' } } },
    },
    '/operator/earnings/summary': {
      get: { tags: ['Operator'], summary: 'Operator earnings summary', responses: { 200: { description: 'Earnings' } } },
    },

    // DRIVER APP
    '/driver/status': {
      patch: {
        tags: ['Driver App'],
        summary: 'Toggle driver online/offline (optionally pass initial GPS location)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['isOnline'],
                properties: {
                  isOnline: { type: 'boolean', example: true },
                  lat: { type: 'number', example: 50.8503, description: 'Optional initial latitude' },
                  lng: { type: 'number', example: 4.3517, description: 'Optional initial longitude' },
                  heading: { type: 'number', example: 90, description: 'Optional heading' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Status updated' } },
      },
    },
    '/driver/location': {
      patch: {
        tags: ['Driver App'],
        summary: 'Update driver live GPS location (saved in memory + PostgreSQL + Socket broadcast)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['lat', 'lng'],
                properties: {
                  lat: { type: 'number', example: 50.8503 },
                  lng: { type: 'number', example: 4.3517 },
                  heading: { type: 'number', example: 90 },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Location updated' } },
      },
    },
    '/driver/memberships/apply': {
      post: {
        tags: ['Driver App'],
        summary: 'Apply to join an operator',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['operatorId'],
                properties: { operatorId: { type: 'string' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Application submitted' } },
      },
    },
    '/driver/rides/requests': {
      get: { tags: ['Driver App'], summary: 'List incoming ride requests', responses: { 200: { description: 'Requests' } } },
    },
    '/driver/rides/{tripId}/accept': {
      post: {
        tags: ['Driver App'],
        summary: 'Accept ride request (stops sequential dispatch & notifies customer)',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Accepted' } },
      },
    },
    '/driver/rides/{tripId}/reject': {
      post: {
        tags: ['Driver App'],
        summary: 'Reject ride request (immediately dispatches to next nearest driver)',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Rejected and forwarded to next nearest driver' } },
      },
    },
    '/driver/rides/{tripId}/arrived': {
      post: {
        tags: ['Driver App'],
        summary: 'Mark arrived at pickup',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Arrived' } },
      },
    },
    '/driver/rides/{tripId}/start': {
      post: {
        tags: ['Driver App'],
        summary: 'Start trip',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'In progress' } },
      },
    },
    '/driver/rides/{tripId}/complete': {
      post: {
        tags: ['Driver App'],
        summary: 'Complete trip & calculate earnings',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Completed' } },
      },
    },
    '/driver/rides/{tripId}/cancel': {
      post: {
        tags: ['Driver App'],
        summary: 'Cancel ride',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  reason: { type: 'string', example: 'Driver cancelled' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Cancelled' } },
      },
    },
    '/driver/trips': {
      get: { tags: ['Driver App'], summary: 'Driver trip history', responses: { 200: { description: 'Trips' } } },
    },

    // CUSTOMER APP
    '/customer/services': {
      get: {
        tags: ['Customer App'],
        summary: 'Get active services (vehicle categories) for customer dashboard',
        responses: { 200: { description: 'Active services list with pricing, seats & images' } },
      },
    },
    '/customer/booking/estimate': {
      post: {
        tags: ['Customer App'],
        summary: 'Estimate ride fare for all active vehicle categories',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  km: { type: 'number', example: 5.2, description: 'Optional if coordinates provided' },
                  durationMinutes: { type: 'number', example: 12, description: 'Optional: auto-estimated from km if omitted' },
                  pickupLat: { type: 'number', example: 50.8357 },
                  pickupLng: { type: 'number', example: 4.3366 },
                  destLat: { type: 'number', example: 50.8503 },
                  destLng: { type: 'number', example: 4.3517 },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Fare estimates for all active categories' } },
      },
    },
    '/customer/booking/nearby-drivers': {
      get: {
        tags: ['Customer App'],
        summary: 'Get nearby online drivers (filtered & sorted by distance when lat/lng passed)',
        parameters: [
          { name: 'lat', in: 'query', required: false, schema: { type: 'number', example: 50.8503 } },
          { name: 'lng', in: 'query', required: false, schema: { type: 'number', example: 4.3517 } },
          { name: 'radiusKm', in: 'query', required: false, schema: { type: 'number', default: 10, example: 10 } },
        ],
        responses: { 200: { description: 'Nearby online drivers sorted nearest first (with distanceKm)' } },
      },
    },
    '/customer/booking/request': {
      post: {
        tags: ['Customer App'],
        summary: 'Create an instant ride booking with live category pricing',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['categoryId', 'pickup', 'destination'],
                properties: {
                  categoryId: { type: 'string', example: 'cmy8nlcbe0000qssrxgtf1hag' },
                  pickup: { type: 'string', example: 'Brussels Midi' },
                  destination: { type: 'string', example: 'Zaventem Airport' },
                  pickupLat: { type: 'number', example: 50.8357 },
                  pickupLng: { type: 'number', example: 4.3366 },
                  destLat: { type: 'number', example: 50.9014 },
                  destLng: { type: 'number', example: 4.4844 },
                  km: { type: 'number', example: 17.6, description: 'Optional if coordinates provided' },
                  durationMinutes: { type: 'number', example: 25, description: 'Optional: auto-estimated if omitted' },
                  paymentMethod: { type: 'string', enum: ['card', 'cash', 'wallet'], default: 'card' },
                  notes: { type: 'string', example: 'Near Gate 3' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Ride requested successfully' } },
      },
    },
    '/customer/booking/active': {
      get: { tags: ['Customer App'], summary: 'Get active ongoing ride', responses: { 200: { description: 'Active ride' } } },
    },
    '/customer/booking/{tripId}/cancel': {
      post: {
        tags: ['Customer App'],
        summary: 'Cancel ride (stops sequential dispatch timer immediately)',
        parameters: [{ name: 'tripId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  reason: { type: 'string', example: 'Changed plans' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Ride cancelled successfully' } },
      },
    },
    '/customer/trips': {
      get: {
        tags: ['Customer App'],
        summary: 'Customer ride history (includes startedAt, completedAt, driver, vehicle, operator, category, passengerCount, invoiceStatus, myRating)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Paginated customer trips with driver, vehicle, operator, category, timing & rating metadata' } },
      },
    },
    '/customer/trips/{id}': {
      get: {
        tags: ['Customer App'],
        summary: 'Customer trip details & receipt (startedAt, completedAt, driver.user, vehicle, operator, category, passengerCount, invoiceStatus, myRating, payment, ratings)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Full trip details & receipt data' } },
      },
    },
    '/customer/notifications': {
      get: {
        tags: ['Customer App'],
        summary: 'List customer notifications (latest first)',
        responses: {
          200: {
            description: 'Notifications list with id, title, message, type, isRead, createdAt',
          },
        },
      },
    },
    '/customer/notifications/read-all': {
      patch: {
        tags: ['Customer App'],
        summary: 'Mark all customer notifications as read',
        responses: { 200: { description: 'All notifications marked as read' } },
      },
    },
    '/customer/addresses': {
      get: {
        tags: ['Customer App'],
        summary: 'Get customer saved places/addresses',
        responses: { 200: { description: 'List of saved addresses' } },
      },
      post: {
        tags: ['Customer App'],
        summary: 'Add a new saved place/address',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['label', 'address'],
                properties: {
                  category: { type: 'string', enum: ['Home', 'Work', 'Airport', 'Other'], default: 'Other' },
                  label: { type: 'string', example: 'Home' },
                  address: { type: 'string', example: 'Rue Neuve 12, 1000 Bruxelles' },
                  lat: { type: 'number', example: 50.8503, description: 'Optional' },
                  lng: { type: 'number', example: 4.3517, description: 'Optional' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Saved address added successfully' } },
      },
    },
    '/customer/addresses/{id}': {
      patch: {
        tags: ['Customer App'],
        summary: 'Update a saved place/address',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  category: { type: 'string', enum: ['Home', 'Work', 'Airport', 'Other'] },
                  label: { type: 'string', example: 'Home' },
                  address: { type: 'string', example: 'Rue Neuve 12, 1000 Bruxelles' },
                  lat: { type: 'number', example: 50.8503 },
                  lng: { type: 'number', example: 4.3517 },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Saved address updated successfully' } },
      },
      delete: {
        tags: ['Customer App'],
        summary: 'Delete a saved place/address',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Saved address deleted successfully' } },
      },
    },
  },
};
