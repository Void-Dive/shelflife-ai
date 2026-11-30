
# ShelfLife AI

## Introduction

ShelfLife AI is a mobile-friendly grocery inventory and expiration-date tracking web application. It helps users organize food items, record their labeled dates, and maintain an inventory without relying on handwritten notes or memory.

The project aims to reduce forgotten groceries and make household food tracking easier. ShelfLife AI is being developed as a Progressive Web App (PWA) so it can eventually be used conveniently on mobile devices.

## Alpha Features

### Implemented

- User registration and sign-in with Supabase Authentication.
- Inventory dashboard showing saved grocery items.
- Manual food entry with name, storage location, date type, recorded date, and quantity.
- Editing existing food records.
- Form validation using Zod.
- Supabase persistence across browser refreshes.
- Recoverable database-error messages.
- Responsive mobile layout.

### Planned for Alpha

- Remove an inventory item or mark it consumed.
- Sort items by approaching recorded dates.
- AI-assisted food-label date recognition from photos.
- Review and correction of AI-extracted information before saving.

**AI component:** The planned alpha will use image analysis and text/date extraction to help identify printed food-label dates. Users will review and confirm results before the application records them. This is a significant planned AI feature, but it is not yet implemented in the current development build.

Potential future improvements include reminders and visual produce-condition analysis.

## Technologies

- React 19 — user interface.
- TypeScript — application development.
- Vite 8 — development and production builds.
- Supabase — authentication and PostgreSQL inventory storage.
- Supabase JavaScript client — database and authentication access.
- Zod — data validation.
- Vite PWA plugin — Progressive Web App configuration.
- GitHub — version control.
- Jira — sprint and task management.
- Figma — interface design and prototyping.

No external AI inference API is currently integrated.

## Ethics, Privacy & Security

ShelfLife AI stores account information through Supabase Authentication and inventory records associated with individual users.

- Password authentication is handled by Supabase.
- Database records contain a user identifier and food-related information.
- Row Level Security (RLS) is enabled on the inventory table.
- Database policies restrict access and updates to records associated with the authenticated user.
- The editing feature checks the authenticated account before updating an item.
- Environment configuration is kept outside committed source files.
- Secret database credentials must never be included in the public repository.

The ownership policy has been inspected, but cross-account isolation testing remains an outstanding verification task.

AI label analysis may introduce incorrect dates, uncertainty, and image-privacy concerns. The planned workflow requires human confirmation before saving extracted dates. ShelfLife AI does not determine whether food is safe to consume, and recorded dates must not be treated as food-safety guarantees.

## Installation

ShelfLife AI is currently a development-stage application. A public production deployment and one-click end-user installation are not yet available.

To try the development version, follow the setup instructions below. A configured Supabase project is required.

## Development Setup

### Requirements

- Node.js and npm
- Git
- A code editor such as Visual Studio Code
- An appropriately configured Supabase project

### Steps

1. Clone the repository:

   `git clone https://github.com/Void-Dive/shelflife-ai.git`

2. Enter the project directory:

   `cd shelflife-ai`

3. Check out the development branch:

   `git checkout development`

4. Install dependencies:

   `npm install`

5. Create a `.env.local` file in the project root with these environment variable names:

   `VITE_SUPABASE_URL=your_supabase_project_url`

   `VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key`

6. Configure the Supabase `food_items` table, authentication, database grants, and owner-restricted RLS policies.

7. Start the development server:

   `npm run dev`

   In Windows PowerShell, `npm.cmd run dev` can be used if execution policies prevent `npm.ps1` from running.

8. Open the local address shown by Vite, usually `http://localhost:5173/`.

### Build

Run `npm run build` to compile TypeScript and create the production build.

Run `npm run preview` to preview the build locally.

The repository does not yet provide a fully automated Supabase database setup.

## Food Item Data Model

Inventory records contain:

- Food name — required, 1–100 characters.
- Storage location — Fridge, Freezer, or Pantry.
- Date type — Expiration, Best by, Use by, or Unknown.
- Recorded date — valid calendar date.
- Quantity — positive whole number.

Persisted records also contain an ID, owner ID, creation timestamp, and update timestamp.

## Testing

Sprint 1 verified account authentication, manual inventory entry, database persistence, input validation, error recovery, and a 375px mobile layout.

Sprint 2 testing verified opening an existing record, editing its information, successful Supabase updates, persistence after refresh, Cancel behavior, invalid input rejection, and recoverable save failures.

The production build has completed successfully. Cross-account authorization testing remains outstanding.

Validation tests are available in `tests/foodItem.test.ts`.

Run:

`node --test tests/foodItem.test.ts`

Additional evidence is available in `docs/Sprint-1-Test-Report.md`.

## Known Issues and Limitations

- AI label scanning is not yet implemented.
- Remove/Consumed functionality is not yet implemented.
- Upcoming-date sorting is not yet implemented.
- No public production deployment is available.
- The production build reports a nonblocking JavaScript bundle-size warning.
- Additional authorization and usability tests are needed.

## Roadmap

1. Complete editing and inventory management workflows.
2. Add Remove/Consumed actions.
3. Add upcoming-date sorting.
4. Implement and test AI-assisted food-label date recognition.
5. Improve mobile usability and accessibility.
6. Expand testing and prepare an alpha release.

## Contributors

Developed and maintained by Void-Dive as a solo-capable academic software project.

## License

A software license has not yet been selected. No open-source reuse license is currently granted.

## Project Status

**Active development — Pre-alpha**

The authenticated inventory, manual entry, and editing workflows are functional and have been tested. Additional inventory features and the required AI component remain under development.
