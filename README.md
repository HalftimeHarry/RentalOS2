# RentalOS2

RentalOS2 is a private web application for managing one residential rental unit. It keeps the property, tenant, and lease context together while tracking rent, expenses, maintenance, vendors, images, and documents.

## Technology

- SvelteKit with Svelte 5
- Strict TypeScript and class-based domain models
- Tailwind CSS v4
- PocketBase JavaScript SDK
- npm, ESLint, and Prettier

## Architecture

The `Property` class is the aggregate root for the one rentable unit. It owns the property identity and operational details plus embedded `Rental`, `RentPayment`, `Expense`, `MaintenanceRecord`, `Vendor`, `RentalImage`, and `RentalDocument` objects. Domain classes do not import PocketBase.

`PropertyRepository` defines the single persistence boundary, `PropertyService` exposes application operations, and `AppContainer` constructs them in one place. PocketBase records are mapped into domain classes by the infrastructure repository.

## PocketBase collections

This app uses `property` as the single root record plus related collections for normalized child records.

Collections are `property`, `rental_details`, `leases`, `payments`, `expenses`, `maintenance`, `vendors`, `utilities`, `images`, and `documents`. Every child record has a `property` relation. Images and documents keep real PocketBase file fields; their metadata is stored on their related records. There are no separate collections for multiple properties, units, or activity events.

## Environment setup

Copy `.env.example` to `.env` and set the PocketBase URL:

```sh
PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090
```

Do not put PocketBase administrator credentials in client-side environment variables. `.env` and `.env.local` are ignored by git.

## Local development

```sh
npm install
npm run check
npm run lint
npm test
npm run dev -- --host 0.0.0.0
```

The dashboard is available at `http://localhost:5173` by default. The initial screens use focused mock data and are ready to connect to the configured PocketBase collections.

## Seed exported CSV data

The repository includes two exports in `temp/`: tenant information and service/vendor records. After creating the single `property` collection in PocketBase, set `POCKETBASE_URL` or `PUBLIC_POCKETBASE_URL` and run:

```sh
npm run seed
```

The importer upserts one property record, uses the latest tenant row for the current rental data, converts rent payment dates into payment records, maps service rows to vendors and maintenance records, and preserves exported document/image URLs as metadata. It does not download remote files or place file contents inside JSON. Actual files can be uploaded later through the PocketBase `images` and `documents` fields.

Seeding is additive and non-destructive. Existing leases, payments, expenses, maintenance records, vendors, utilities, images, documents, and manually edited lease data are preserved. Records are added only when an equivalent property-linked record is not already present.
