# Customer review feedback: Crest Point, Dec 1, 2026

Source: Zoom transcript `GMT20261201-203016_Recording.transcript.vtt` (59 minutes).
Customer: Alanna Mayers (asset management, Crest Point) and Ed (data and architecture).
VTS: Nick led the walkthrough, with Enrique on design.
Times are minutes into the recording.

## What landed well (keep it)

- **Encumbrance clearing:** Alanna liked the prioritization and the notice letters, saying it "looks official" (23 to 24). The response capture and history audit trail got a nod too.
- **Stacking plan time slider:** "quite rare" (30).
- **Contacts and CRM:** "widely used by our team" (38).
- **Proposal AI:** they are enabling it now.

## Suggested changes, in priority order

### 1. Make approvals the center of the workflow (10, 16, 17)
- Alanna's first ask was workflow KPIs: how many deals are out for approval, how many are approved and ready to move, how many need an approval drafted.
- Approvers also want "my pending approvals".
- The deal profile now has an approval tab, but nothing rolls it up.
- **Add:** approval KPIs on the overview and portfolio pages, and a "My approvals" list.

### 2. Add a personal action page, separate from the portfolio page (12, 28)
- Everyone agreed it matters, and Nick framed it as two separate pages.
- Portfolio page: a health check for fund and portfolio managers, with a per-user layout.
- Action page: a to-do list aggregated across assets, such as proposals expiring tomorrow, leases out for a week, approvals waiting, encumbrances to clear.
- Role-based landing pages were confirmed as per user.

### 3. Turn the right pane into one "what do I need to do and when" view (26 to 28)
- Alanna said tasks on the right are often encumbrances and suggested a shared view.
- Encumbrances is currently a separate tab beside Tasks.
- **Add:** one list sorted by due date that includes tasks, encumbrance steps, critical dates, reminders and proposal expiry.

### 4. Add a "valid until" date to proposals (27)
- Alanna said almost no manually entered proposals carry the void-by date, though Crest Point requires it on every lease document.
- **Add:**
  - A field on the proposal form.
  - Proposal AI extracting it.
  - A reminder or critical date created from it.
  - A visible "expires in 3 days" on the proposal card.

### 5. Rebuild compare around a baseline you choose (19 to 22)
- Today you can add reference cards, but there is no choice of what to compare against.
- **Add:**
  - A baseline selector: budget, previous proposal, underwriting, market comp, in-place lease. Alanna said different roles use different benchmarks.
  - Landlord-favorable differences in green and unfavorable in red.
  - Checkboxes to compare two or three proposals.
  - A drill-down variance view, so the main view stays uncluttered.

### 6. Make the current proposal obvious (19)
- Alanna said she sometimes loses track of which card is the latest one.
- We tried a primary border and then a "Latest" tag, and both were rolled back.
- Next to try: pin the current proposal first with a subtle tint, or a "Current" marker built into the header row.

### 7. Show space, size and tenant at the top of the deal, then proposals (25)
- Once you are negotiating you want the economics first, with a compact strip of space and size above.
- Defaulting to Proposals is done. The summary strip is not.

### 8. Stacking plan and space flyout (34, 35 to 36, 31 to 32)
- **Short description:** show a one-line description of each encumbrance or deal on hover or in the popover. This saves a click, especially for retail and restrictive covenants.
- **KPIs:** let the user pick three KPIs, for example NER and term, for active deals in the flyout.
- **Days vacant:** a portfolio KPI for spaces vacant over a configurable threshold, such as 90 or 180 days.
- **Data source:** Ed did not know the difference between abstracted lease data and ERP data. Label it clearly and hide the toggle when no ERP is connected. Crest Point is abstraction only. A tray for abstracted leases with no space was also discussed.

### 9. Pipeline chart clarity (15)
- Alanna asked what green meant. Add a legend and tooltip.
- For portfolio managers, show a simple count per stage: proposals, LOIs, leases out.

### 10. Tenant profile (38 to 40)
- Add an internal relationship owner, usually an asset manager. Today there is a star.
- Keep global search. Alanna said it is the dominant way people navigate.

### 11. AI controls settings page (41 to 42)
- Crest Point has a conservative stance on exposing portfolio data to AI.
- **Add:** an admin settings screen with a master AI switch, a separate chat switch, and a per-agent toggle for each agent.

### 12. Comps (43 to 46)
- Drag-and-drop import of broker spreadsheets, the same pattern as Proposal AI.
- Assign comps to an asset or a submarket.
- Let the user define a configurable competitive set per asset, since the asset manager's view can differ from the default.

### 13. The gap between signed LOI and executed lease (52 to 56)
- **Second approval:** they will have an LOI approval and a separate signature approval. The prototype has one approval type, so add an approval type selector.
- **Export:** Alanna's team exports a VTS report and emails it to the signing officers, so add an approval packet export.
- **Legal summary:** an agent action that drafts a lease summary for legal.
- **Property management updates:** an agent action that updates property management.
- **Doc vault:** a sync status for SharePoint, contract management and legal AI.

### 14. Rollout (51)
- Add an old and new experience toggle in the profile menu, like the Gmail transition Nick described, plus a preview mode for training.

## Not UI, but worth tracking
- MCP access in Q1, write-back later, and a new API set. Ed asked about all three.

## Questions to take back
- How do they want the approval KPIs to roll up: per asset, per person, or per fund?
- What are the standard days-vacant thresholds?
- How should a signing officer see and approve a lease outside the platform?

## Suggested first builds
Items 4, 5 and 3: the "valid until" date, the compare baseline, and the combined to-do pane. Each is a contained change.
