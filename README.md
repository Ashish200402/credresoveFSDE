# Relay | AI sales desk for Trello

An independent FDE assignment project. Try new conversations, qualify a lead, compare plans, book an internal discovery call and inspect daily reports. Synthetic data only.

## Portable edition

Double-click **Relay Portable.html** in a modern desktop browser. The whole app runs offline, including intent classification, booking, follow-ups and reports. No installation, server or sign-in is needed. On a narrow screen use the menu beside the customer name to add a lead.

Use **Save copy** and **Download HTML** to move the current workspace to another device. Open the newly downloaded file there. Each copy includes its own snapshot of the fictional customer data. Changes normally persist in the same browser at the same path. Private browsing and file storage restrictions may prevent this, so save a copy before closing. The original file is never rewritten.

The portable edition works independently of the hosted and Node editions. It catches up on missed reminders and reports when reopened. The optional Trello pricing link requires internet access. To regenerate the portable file after source changes, run **npm run install:ci** and **npm run portable**.

## Optional local server

Use Node.js 22.13 or higher. No installation of project packages, API keys or external accounts is needed for the standalone version.

1. On Windows double-click **Start Relay.cmd**, or run **node local.mjs** from this folder.
2. Open **http://127.0.0.1:4173** and keep the terminal running. If the port is busy, use **$env:PORT=4185** in PowerShell before starting the server and use the corresponding URL.
3. Select **New lead**. In a narrow window open the menu beside the lead name first. Enter a fictional name and company. Choose a reminder channel only with permission.
4. Send **We have 14 people and need dashboards**. Use **Book call** to reserve a slot. Use **Insights** to see the booking and the management inbox. Follow the [demonstration guide](docs/DEMO.md) to test the other scenarios.

The standalone server writes state to .local/state.json and generates briefs in .local/management/. For a clean practice workspace use a fresh extracted copy of the source. Each copy must run on a separate port. There is no email delivery, real calendar, payment, or Trello account change.

## Submission guide

- [Business case, architecture, model selection, evaluation and economics](docs/ENGINEERING.md)
- [Live demonstration and recovery scenarios](docs/DEMO.md)
- [Automatically generated management brief](docs/sample-report.txt)
- [Measured results including misclassifications](docs/benchmark.json)
- [Product source](https://trello.com/pricing)

## Verify or change the implementation

Run from the repository root.

~~~sh
node --test test/workflows.test.mjs test/portable.test.mjs
node test/benchmark.mjs
~~~

The first command checks the sales workflows and the shipped HTML bundle, including saving and reopening a copy. The second refreshes the JSON results and sample report. Expect timing differences. The saved analysis describes the original run.

| Change | File |
|---|---|
| Change prices or training phrases | core/model.mjs |
| Change consent, objections or time windows | core/agent.mjs |
| Change reporting, summary or booking policy | core/desk.mjs |
| Inspect concurrency and validation | core/api.mjs |
| Inspect standalone storage and timer | local.mjs |
| Inspect hosted storage | db/schema.ts and app/api/desk/route.ts |
| Change UI and styling | public/desk.js and public/desk.css |

Restart the standalone server after changing server code. Reload the browser after editing browser files. Changing prices affects future responses. Historical messages retain the original quote. If an endpoint fails, verify the JSON response at /api/desk, inspect the server terminal and reproduce the turn in a workflow test. Avoid sharing raw transcripts.

## Hosted build

The optional private Sites project uses a Vinext Worker and D1 binding DB. The standalone path above remains independent of the build toolchain. For the Worker, install locked dependencies with npm run install:ci, run npm run db:generate only after schema changes and build with npm run build. Apply the tracked Drizzle migration before serving the Worker. Keep the hosted audience private. A production deployment must protect both reads and writes before extending access.

The standalone timer handles due events even when the browser closes, as long as Node is running. The hosted version can process due work on opening the desk or through an authenticated request to /api/desk. An external scheduler can use a JSON POST containing {"type":"tick"} and verify the latest reports and delivery log in the returned state. No real-world messages are sent. The demo clock advances all records and cannot be reversed in the UI.
