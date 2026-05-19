# Kudos System Specification

## Functional Requirements

### User Stories

1. As a user, I can authenticate as a colleague and select my identity.
2. As a user, I can select another user from a dropdown list of colleagues.
3. As a user, I can write a short message of appreciation and submit it as kudos.
4. As a user, I can view a public feed of recent kudos on the main dashboard.
5. As a user, I can only submit kudos when my message is valid and recipients are selected.
6. As an administrator, I can hide inappropriate kudos messages from the public feed.
7. As an administrator, I can delete inappropriate kudos messages entirely.
8. As an administrator, I can see the reason and metadata for moderated messages.

### Acceptance Criteria

- Users can choose themselves from a list of authenticated employees.
- The kudos form requires both a recipient and a message.
- Messages are stored in the database with sender, recipient, text, and timestamps.
- The dashboard displays only visible kudos to standard users.
- Administrators can hide kudos, marking them invisible while preserving moderation metadata.
- Administrators can delete kudos with a separate action.
- All input is validated and any error messages are surfaced clearly.
- The layout is responsive so it works on desktop and tablet screen widths.
- Moderation actions are authorized and only available for administrator accounts.

## Technical Design

### Database Schema

#### users
- `id` INTEGER PRIMARY KEY AUTOINCREMENT
- `display_name` TEXT NOT NULL
- `email` TEXT NOT NULL UNIQUE
- `role` TEXT NOT NULL DEFAULT 'user'
- `created_at` TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP

#### kudos
- `id` INTEGER PRIMARY KEY AUTOINCREMENT
- `sender_id` INTEGER NOT NULL REFERENCES users(id)
- `recipient_id` INTEGER NOT NULL REFERENCES users(id)
- `message` TEXT NOT NULL
- `created_at` TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
- `is_visible` INTEGER NOT NULL DEFAULT 1
- `moderated_by` INTEGER REFERENCES users(id)
- `moderated_at` TEXT
- `moderation_reason` TEXT

### API Endpoints

- `GET /api/users`
  - Returns a list of all users with their id, display name, and role.

- `GET /api/kudos`
  - Query parameters: `visible` (1 or 0, default 1), `page`, `limit`
  - Returns paginated kudos ordered by newest first.
  - Standard users receive only visible kudos.

- `POST /api/kudos`
  - Request body: `{ recipientId, message }`
  - Requires authentication via `X-User-Id` header.
  - Creates a new kudos entry from the authenticated sender.

- `POST /api/kudos/:id/hide`
  - Request body: `{ reason }`
  - Requires authenticated administrator.
  - Marks kudos as not visible and records moderation metadata.

- `DELETE /api/kudos/:id`
  - Requires authenticated administrator.
  - Deletes the specified kudos record.

### Frontend Components

- `UserSelectionPanel`
  - Allows the current user to choose their identity.
  - Displays an administrator badge when the selected user has admin privileges.

- `KudosForm`
  - Contains a recipient dropdown and a message textarea.
  - Validates required fields and enforces a message length limit.

- `PublicFeed`
  - Displays recent kudos with sender, recipient, message, and timestamp.
  - Loads visible kudos from the API.

- `AdminControls`
  - Visible only to administrators.
  - Provides hide and delete buttons for each kudos item.

### Security Considerations

- Authentication is simulated with a header-based current user selection for the demo.
- Authorization checks ensure only admin users can hide or delete kudos.
- Inputs are validated on both client and server paths.
- The API sanitizes and validates `recipientId` and `message` fields.

### Performance Considerations

- The kudos feed supports pagination with `page` and `limit`.
- The server returns only visible kudos by default.
- Static assets are served from a dedicated `public/` folder.

### Error Handling and Logging

- The API returns structured errors with `message` values.
- Frontend displays inline success and error feedback.
- The server logs initialization and request-level failures to the console.

## Implementation Plan

1. Scaffold a Node.js + Express project and define package dependencies.
2. Build the SQLite schema and database initialization logic.
3. Implement authentication and authorization middleware.
4. Create API endpoints for users, kudos creation, moderation hide, and deletion.
5. Develop the single-page frontend with user selection, form, and feed.
6. Add administrator moderation UI and actions.
7. Validate form inputs and handle API errors gracefully.
8. Add responsive styles and test common use cases.
9. Initialize Git, commit the project, and prepare the repository for publishing.

### Testing Strategy

- Manual validation of kudos creation, feed rendering, and moderation flow.
- Verify error states when required fields are missing.
- Confirm admin-only controls are hidden for standard users.
- Test the feed on desktop and narrower view widths.

### Deployment Considerations

- The app can run with `npm install` and `npm start`.
- Persistent storage is provided by SQLite in `data/kudos.db`.
- The public SPA is served from `public/` by Express.
- In production, use a Node host and configure proper request headers for auth.
