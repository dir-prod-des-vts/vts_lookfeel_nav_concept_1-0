# MetroNational: demo script v6 and pre-call changes

Internal only. Do not share with the customer.

Source: "VTS + MetroNational: Understanding MetroNav", Jul 14, 2026. MetroNational: Brian Robinson (Data VP, Digital), Kimberly Johnson (product manager, MetroNav). Their technical lead is Harsha, their data lead is Jack. VTS: Varsha (new CSM), Molly (account manager), Nicole (previous CSM).

**Prototype:** [vts_lookfeel_nav_concept_1-0](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/). Links below open the deployed build, which only has what was last committed. A link marked *not built* needs the pre-call work in section 4.

## 1. The goal

MetroNational should leave believing VTS can run the whole lease, from LOI to signed lease and tenant onboarding, in one place. They should reach "do we still need MetroNav?" on their own.

**Rules for the room**
- **Never say replace, retire or compete.** Never ask them to integrate or "connect MetroNav". No sync badges, integrations page or write API.
- **Use their words.** One place per persona. Frictionless. No second system. No robot. No two answers to one question.
- **Show the lease, not the deal.** Their workflow starts after the LOI. Show that stretch inside VTS, with the people who do the work: TI, finance, legal, leadership.
- **Ask questions whose answers are the case.** "What does each team open today?" and "What does the robot cost you?"
- **Be honest.** Say "this is what we are building" for anything not built. Never claim a capability the product lacks.

## 2. What the call told us

1. **MetroNav is a post-LOI workflow engine.** TI estimate, budget and finance vetting, approvals by size and type, legal drafting and redlines, DocuSign, onboarding. VTS today covers the funnel, proposals, economics and approvals.
2. **They built it because VTS stops at the LOI.** "Because we're driving to a lease."
3. **Their own words list the gaps.** Legal, TI and finance will not open a second system. Email loses decisions. The robot is "terrible". Budgets drift into "two answers to the same question".
4. **They want AI where the work is.** Lease diffs for leadership, auto lease summaries, "Claude do some of this too", "MCP could solve that problem too".
5. **Brian is the opening.** He owns MetroNav now but his knowledge is "okay, not great". Persona, its builder, left the Friday before. Harsha knows it. The CEO mandate is "frictionless experiences".

**Already in the prototype:** six persona views (Full overview, Portfolio management, Asset management, Leasing, Finance, Legal), each a to-do list from live data with an Ask VTS button on every row. Action buttons on the agent cards run a worked, step-by-step result in the chat. The persona cards are sortable tables with Ask VTS on every row, and the top KPIs explain themselves on hover. The deal and lease Docs tabs take uploads, with a type per file. The deal profile has Proposals, Documents and Approval tabs. There is also an abstraction page with a document viewer and AI chat.

**Caveat:** the Deal tag on Rolling leases and the Deals and leases card match by tenant and asset, not a real link. Do not present that as the answer. Beat 4 replaces it.

## 3. Script (about 30 minutes, 7 beats)

Keep the nav expanded for beat 1. Use the quote table as speaker notes. Cut beat 6, then beat 5, if short on time. Never cut beats 3 and 4.

### 1. Start with their words (3 min)
**Say:** "Last time you said people want one place to do a lease. We built the demo around that."
**Ask, then listen:** "Walk us through what legal, TI, finance and leadership each open today." Let Brian list the systems. Do not comment.
**Land:** every system he names is one the next beats will not need.

### 2. One home for each person (5 min)
Open each view in turn: [Legal](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-legal), [Finance](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-finance), [Asset management](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-asset), [Leasing](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-leasing).
**Say:** "Each person lands on their own list, built from live data: what needs my decision, what is stuck, what is expiring. Every row has Ask VTS."
**Their quote:** "Legal doesn't wanna go into VTS and then go somewhere else."
**Ask:** "If legal's list lived here, what would still send them to another tab?" The answers become our build list.

### 3. The lease, LOI to signature, in one thread (8 min)
Open a deal at LOI, for example [Pfizer, LOI](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/deals/hudson-yards?deal=d07&nav=expanded), then its [Documents tab](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/deals/hudson-yards?deal=d07&tab=documents&nav=expanded). Show a file going into the Docs tab with **Upload**. Then open the deal's **Tasks** tab: each stage adds its own tasks with an owning team (TI estimate, finance review, lease draft, redlines, e-signature, onboarding), the newest on top. Advance the deal with the stage bar. Earlier stage tasks complete and new ones appear marked New. Later stages show a lock while required tasks are open, and hovering says how many. The deal can still move. A full lease workflow with steps in parallel and status per step is still *not built*, see P0.
**Their quote:** "This is the workflow for the lease process… it usually starts after there's a letter of intent."
**Say:** "Same deal, same record, from proposal to signature. Each team sees its step, and status updates on its own, so a broker never waits for someone to retype it."
**Ask:** "Which steps do people skip or do out of order today?" ("I want to do five before I do three.") Show steps running in parallel.
**Land:** approvals, drafts, comments and the final lease are on the deal, not in email.

### 4. The deal becomes the lease, with no matching (4 min)
Execute the deal. The lease and abstract are created from it, with a **From deal** link (*not built*). Then open the [Leases page](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/leases/all?nav=expanded).
**Their quote:** "All we really need is a screen, which on the lease lets me pick which deal this was related to."
**Say:** "You should never have to pick. The lease knows where it came from, and so do the budget, the proposal and the approvals."
**Ask:** "What do you do by hand today to connect them?"

### 5. One answer for budgets (4 min)
Open [Budgets](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/budgets/vts-tower?nav=expanded) and a deal's Proposals tab: one set of numbers, TI estimate, change history, who changed what.
**Their quote:** "We end up with two answers to the same question, neither of which sync."
**Say:** "One budget, one place to edit. If the economics change in the lease draft, the deal economics change with it."
**Ask:** "How many places does a TI change get typed today?"

### 6. AI doing the work (4 min)
Show the Deal monitor and Deal hygiene agents on the [Asset management view](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-asset) and [Legal view](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-legal). Click an action button such as Draft outreach and let the chat work through its steps. Then open the [abstraction page](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/abstraction/vts-tower?nav=expanded) for the document viewer with AI chat. The **lease diff** and **lease summary** are *not built*.
**Their quotes:** "Compare the diffs from beginning to end so we can highlight for leadership." and "Claude do some of this too."
**Say:** "These run on the same record as the work, so there is no robot in the middle."
**Ask:** "Which of these would your leadership use first?"

### 7. Close with a next step (2 min)
**Say:** "You told us what you want: one place, no friction. What would you need to see to pilot a lease end to end here?"
Agree one thing: a working session with Harsha and legal using one real MetroNational lease. Do not ask for write APIs, sandboxes or webhooks. If Brian raises them, say "that is useful, we are taking it to product."

## 4. Changes before the call

Ordered by how much each helps. The point is to show the post-LOI lease inside VTS. Recommend a convincing clickable mock for P0 steps 1 to 6, using the real data already in the prototype.

### P0, build before the call
1. **Lease workflow on the deal profile (medium to large).** *Partly built as tasks with owners, see below.* A Lease stage after LOI: TI estimate, budget and finance review, approvals, drafting and redlines, DocuSign, execution, onboarding. Each step has an owner, status, date and comments, and steps can run in parallel. Native, never labelled external.
2. **Approvals routed by size and type (medium).** Extend the existing Approval tab: approvers change with deal size and type (office or retail, new or expansion), with a comment trail and a generated routing summary.
3. **Deal becomes lease (small to medium).** On execution, create the lease and abstract from the deal with a "From deal" chip. Replace the tenant and asset heuristic on Rolling leases and Deals and leases with the real link.
4. **Draft versions and redlines in Documents (medium).** Upload exists on the deal and lease Docs tabs, but files are not saved and have no versions. Add lease versions with who changed what, an e-signature step with signers and status, and a final copy that files itself. Answers "which one's the latest one depends on how they name it".
5. **TI step with estimate and budget impact (small to medium).** TI allotment, estimate, and the effect on NER on the deal economics.
6. **Lease diff and lease summary (medium).** First draft to final, ranked for leadership, plus an auto summary for legal. Mock data is fine.

### P1
1. **Onboarding trigger (small).** On execution: create the tenant for accounting, tell marketing, notify the team.
2. **Generic legal workflow (small to medium).** The same flow for an NDA, a janitorial contract, a consulting extension.
3. **Lease steps in persona views (small).** Tasks exist per deal now. Still to do: "TI estimate due" and similar rows on Legal, Finance and Asset management.
4. **Deal checkpoints.** Covered by required tasks and the stage lock. A legacy style admin page to choose required data per stage is not built.
5. **Doc vault filing (small).** Executed lease files to the right tenant and building, with a path like their SharePoint structure.
6. **Outside broker view (small).** A limited view of the funnel and status, read only.

### P2, polish and data
- The Leases page may still show dates that disagree with months remaining. The Rolling leases card now shows months only.
- Make demo data look like MetroNational: retail and office assets, outside broker firms, realistic deal sizes.
- NER vs budget: add a market comparison.
- One-line description per persona view in the View menu.

### Built since v5
- **Lease tasks with owners.** LOI, Legal, Lease Out and Executed now include TI estimate, finance review, lease draft, redline confirmation, lease summary, e-signature, lease diff review and onboarding tasks (accounting, marketing, property team, doc vault filing), each with an owning team. This covers P0 item 5 in part and P1 items 1 and 3 as tasks, not as a separate workflow.
- **Tasks read newest first.** The current stage is on top, earlier stages follow, and the latest task in each stage comes first. Future stages are hidden until the deal reaches them.
- **A deal starts with its earlier required tasks done.** A deal at LOI shows the Inquiry, Touring and Proposal required tasks complete.
- **Moving a deal forward completes earlier stage tasks** and adds the new stage's tasks marked New.
- **Required tasks act as the checkpoints.** Later stages show a lock while required tasks before them are open, with a hover warning that gives the count. Clicking still moves the deal. There is no separate checkpoint list or dialog.

### Built since v4
- Docs tab upload dialog with drop zone, a type per file, progress and a confirmation, on deals and leases.
- Agent action buttons run a scripted, step-by-step result in the chat (Draft outreach, Plan recovery, Start renewals and others).
- Persona cards rebuilt as sortable tables, with the Deal monitor row now "Slower than similar deals".
- Leases page expiry filter now has 6, 12 and 18 month options, matching the Rolling leases card links.
- Hover hints on the top KPIs and on the asset cards, including the map popups. KPI links no longer open a lease left open earlier.

### Decide before building
- **How much is real versus mock?** See the recommendation above.
- **Deal to lease: one to one or one to many?** A lease can follow several deals. Ask in beat 4.
- **Rename two persona views?** "Portfolio management" and "Asset management" read like job titles next to Leasing, Finance and Legal. Proposed: "Portfolio" and "Operations". Not applied.
- **Who attends?** If Harsha does, expect deeper questions on integrations and APIs. Keep the answer that does not commit.

## 5. Likely questions

| They ask | Say |
|---|---|
| "Is this replacing MetroNav?" | "We built this around what you told us you want: one place, no friction. How would you want to evaluate it?" |
| "Can it connect to MetroNav?" | "We can look at that. What would you want it to do for you?" Then steer back to the work in VTS. |
| "When will this ship?" | "We are building it now. We will bring dates to the roadmap review." |
| "Does it do X?" (not built) | "That is on the concept we are testing. How would your team use it?" Never say it exists. |
| "What about the robot and MRI?" | "What does it do today? Let's map it." The list becomes our scope. |
| "Is DocuSign supported?" | Answer only what is true. If not: "what do you use it for?" |

## 6. Cautions and follow-ups
- **Do not mislead.** "Concept", "prototype" and "what we are building" are honest and still work. Prototype data is mock, so say so when showing counts.
- **Brian is new to MetroNav.** Do not ask him to defend it. Ask Kimberly and Harsha how the steps work and what they would change.
- **Do not criticize MetroNav or Persona.** Let them name the flaws.
- **They said** "I wouldn't get too caught up in the order of some of these things." Do not present their workflow back to them as fact.
- **No roadmap dates.** The roadmap review is still owed.

**We owe them:** roadmap review once finalized; the deal checkpoints list and the super admin list (Frank, Anne, Marie, Sherilyn, Eric as of the call); whether a suite can be required at proposal; MCP timing and write scope.
**Ask them for:** the lease workflow steps by team and deal type (size, office or retail); one real lease to walk through; what the robot does today; who approves what at each size.

## Quote table (speaker notes)

| Theme | Quote | Speaker |
|---|---|---|
| Role of VTS today | "It's not the end all be all because it's not the lease." | Brian |
| One place | "It's really because people wanna go one place to do a lease." | Brian |
| Legal | "The legal team doesn't wanna go into VTS and then go somewhere else." | Brian |
| Robot | "We do write backs through a robot which is terrible." | Brian |
| Sync | "We end up with two answers to the same question, neither of which sync." | Brian |
| Sync philosophy | "Who cares where they edit. The idea is it's in sync." | Brian |
| MCP | "Claude do some of this too instead of having to rely on our robot." and "MCP could solve that problem too." | Brian |
| CEO mandate | "Create frictionless experiences… We have friction." | Brian |
| Rigidity | "The more rigidity, the more consistency. Also the more pushback." | Brian |
| Order | "I want to be able to do five before I do three." | Brian |
| Email black hole | "We're trying to get out of the email fun." | Brian |
| Drafts | "Which one's the latest one depends on how they name it." | Brian |
| Deal to lease | "All we really need is a screen, which on the lease lets me pick which deal this was related to." | Brian |
| Data quality | "Without that piece of information, I get data and I'm like, I don't know how to trace this back." | Brian |
| AI on leases | "Comparing the diffs to beginning and end so that we can highlight better for our leadership teams." | Brian |
| Handoff | "Transfer the data we've collected directly into MRI… letting the marketing team know." | Brian |
| Legal for everything | "They wanted that for everything… the janitorial services contract, an NDA." | Brian |
| Outside brokers | "The outside brokers are using the VTS process more of what I would call as a real sales funnel." | Brian |
| Abstraction | "The legal team wants to know that they did it." | Brian |
