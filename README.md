# Varaus – shift booking system

Varaus connects clients who need work done with workers who take shifts:

- **Admins** register clients and workers (later admins are supposed to invite users, there is no self-signup yet), and can remove a worker from a job or reassign it to another available worker.
- **Clients** add their sites and post jobs at those sites.
- **Workers** browse open jobs and take the ones they want.

The backend never assigns a job to a worker who already has an overlapping job, and if two workers try to take the same job at once, only one succeeds.

## Development

### Requirements

- Java 25
- Node 24
- Docker (or Podman)

The easiest way to install the development tools is with [nix](https://nixos.org/download/#nix),  `nix develop`.

### Running locally

`scripts/dev-backend.sh` starts the database and the Java backend service.

Install the frontend's Node modules and start the UI dev server:

```sh
cd packages/frontend
yarn install
yarn dev
```

In dev mode (the default `dev` Spring profile), the backend seeds test data and prints these logins on startup:

- Admin: `admin` / `admin123`
- Workers: `<name>` / `user123`
- Clients: `<name>` / `client123`

## Repo structure

- `packages/backend` – Java 25, Spring Boot and PostgreSQL service that validates operations and writes data to the database.
- `packages/frontend` – A simple user interface built with TypeScript, React and MUI components.
- `packages/integration` – Playwright integration tests. Includes an atomicity test that checks only one user can book a job even when two bookings arrive at the same time:

  ```sh
  cd packages/integration
  yarn install
  yarn playwright test tests/take-job-race.spec.ts
  ```
