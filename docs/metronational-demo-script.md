# MetroNational: call review, demo script and VTS suggestions

Source: "VTS + MetroNational: Understanding MetroNav", Jul 14, 2026. MetroNational: Brian Robinson (Data VP, Digital), Kimberly Johnson (product manager, MetroNav). Their technical lead is Harsha and their data lead is Jack. VTS: Varsha (new CSM), Molly (account manager), Nicole (previous CSM).

## What the call told us

1. **MetroNav is where the lease gets done. VTS is the view.** MetroNav is an internal workflow engine for the post-LOI lease process: TI estimate, budget and finance vetting, approvals, legal drafting and redlines, DocuSign, signature, onboarding. VTS holds the deal funnel (mostly outside brokers) and the asset management view.
2. **Their north star is one place per persona.** Legal, TI and finance will not open a second system.
3. **The pain is sync.** A "robot" writes data into VTS because there is no write API. Budgets get edited in both systems and drift. There is no UAT environment, no data dictionary, and the API looks stale.
4. **There is no deal to lease link in VTS.** They match records by hand.
5. **They are an AI and MCP customer.** They want diff highlights on leases, and Claude or MCP to replace the robot.

## Quotes to use, in the order you will need them

| Theme | Quote | Speaker |
|---|---|---|
| Role of VTS | "What we really want to be able to do is have VTS be involved but it's not the end all be all because it's not the lease." | Brian |
| One place | "It's really because people wanna go one place to do a lease." | Brian |
| Why not VTS approvals | "The legal team doesn't wanna go into VTS and then go somewhere else." | Brian |
| Robot | "We do write backs through a robot which is terrible, which is why we want the ability to write directly in data." | Brian |
| Sync | "We end up with two answers to the same question, neither of which sync." | Brian |
| Sync philosophy | "Who cares where they edit. The idea is it's in sync." | Brian |
| MCP | "Claude do some of this too instead of having to rely on our robot." and "MCP could solve that problem too." | Brian |
| CEO mandate | "Create frictionless experiences, and this today. We have friction." | Brian |
| API docs | "There is no data dictionary." and "I've spent more hours than I will ever admit trying to figure out how to calculate things that show up in your dashboards." | Brian |
| Stale API | "It's abundantly clear the API sat for almost two years." | Brian |
| No sandbox | "You guys don't have a UAT environment… if you want to be in an ecosystem, it takes two sides." | Brian |
| Deal to lease | "All we really need is a screen, which on the lease lets me pick which deal this was related to." | Brian |
| Checkpoints | "It would be nice to know what all those might be because maybe this could enforce some things in the future." | Brian |
| Data quality | "Without that piece of information, I get data and I don't know how to trace this back." | Brian |
| AI on leases | "Comparing the diffs from beginning to end so we can highlight for our leadership teams what happened to the lease… and what do they need to be most aware of." | Brian |
| Flexibility | "The more rigidity, the more consistency. Also the more pushback: I want to do five before I do three." | Brian |
| Email black hole | "We're trying to get out of the email fun… and then nobody actually saved that." | Brian |
| Handoff | "Transfer the data we collected directly into MRI… letting the marketing team know." | Brian |
| Abstraction | "The legal team wants to know that they did it." (Prophia plus legal's own abstracts) | Brian |

## Demo script (about 35 minutes, 8 beats)

Open the prototype on a portfolio, not an asset. Keep the left nav expanded for the first beat.

### 0. Frame it as a partner, not a replacement (2 min)
**Say:** "You told us VTS 'is not the end all be all because it's not the lease'. We agree. What you will see is built so VTS is the best place to *see* the asset and a clean place to *connect* MetroNav, MRI and your agents."
**Ask:** "As we go, tell us which of these would let you retire a step of the robot."

### 1. Overview and personalization (4 min)
Show the card, table and map views, the "View" menu and Ask VTS.
**Their quote to land:** "People wanna go one place to do a lease."
**Say:** "Each persona gets its own landing view. Leasing sees deals and approvals. Asset management sees health. Finance sees budgets."
**Ask:** What would legal, TI and finance each need to see here so they never need a second tab?
**Gap to be honest about:** the role presets are not built yet.

### 2. Deal profile: proposals, economics, approval tab (6 min)
Open a deal. Show the proposal compare, the economics, the Approval tab and the encumbrance sequence.
**Their quote:** "There is an approval process where it goes through the internal side… very similar to what VTS does."
**Say:** "Approvals can stay in MetroNav. We want the status to show up here without anyone retyping it."
**Ask:** If MetroNav pushed status changes (lease out, in legal, executed) and VTS showed them in a timeline here, would your brokers still need a robot to update VTS?
**Gap:** a read-only "lease workflow" timeline on the deal does not exist yet.

### 3. Deal to lease link (3 min)
Go to Leases and open a lease.
**Their quote:** "All we really need is a screen, which on the lease lets me pick which deal this was related to."
**Say:** "That is a field we are adding. Show a Linked deal chip on the lease, and a Linked lease chip on the deal, with the API behind both."
**Gap:** not in the prototype. This is the highest value quick add. Build it before the call.

### 4. Budgets: one answer (5 min)
Open Budgets for an asset.
**Their quote:** "Two answers to the same question, neither of which sync."
**Say:** "A sync badge would show the source of each value (VTS, MetroNav, MRI) and when it last synced. If they conflict, you see both and pick."
**Ask:** Who is the system of record for suite-level budgets: MRI, MetroNav or VTS? (Brian said the budget for suite 100 is built outside both systems.)
**Gap:** the sync indicator is not built.

### 5. Ask VTS and agents: take action, not just answer (6 min)
Show Ask VTS and the Deal Monitor, Approval Readiness and Document agents.
**Their quotes:** "Claude do some of this too instead of having to rely on our robot." and "MCP could solve that problem too."
**Say:** "MCP lands in Q1. First version may be read-only. We want your robot's job list to decide the first write actions."
**Ask:** Can Harsha send us the list of fields the robot edits today? That becomes our first write scope.
Then show the lease diff idea: a before and after summary of what changed in negotiation.
**Their quote:** "What do they need to be most aware of in that change?"

### 6. Site plan, stack, options and rights, critical dates (4 min)
Quick pass, since this is MetroNational's retail and office mix. Show encumbrances in context and the Options and rights page.
**Say:** "Encumbrances and options come straight from abstracts, so you do not hunt for them before a proposal."
**Ask:** Is Prophia your abstract source, and do you want legal's own abstracts to sit next to it?

### 7. Comps, tenants, doc vault (3 min)
Keep this short. Mention SharePoint sync: "We are integrating via API so the lease is in both places."
**Their quote:** "We save it to the appropriate place out on our data share location… in SharePoint."

### 8. Close with the asks, not the features (2 min)
Read the list back and ask for owners:
1. Write API for deal status and budgets.
2. Data dictionary and API refresh.
3. A sandbox or UAT environment.
4. Deal to lease link.
5. Events or webhooks when a deal or lease changes.
**Say:** "None of these are 'never'. It is timing and sequencing." (Varsha's words on the call. Keep that promise.)

## Suggested changes to VTS

### Product, in order of leverage
1. **Deal to lease link.** A picker on the lease, a linked-lease field on the deal, exposed in the API. Today the only link is the global tenant id, which "doesn't always work".
2. **Write API for deals and budgets**, starting with deal status and budget edits. This is the thing the robot exists to do.
3. **Webhooks and events** (deal stage change, proposal, lease abstracted) so MetroNav does not have to poll.
4. **Sandbox or UAT environment** for integrators. This blocks any serious partner ecosystem.
5. **Published data dictionary** and calculation docs (how NER, budgets and group budgets are derived), and a refresh of the API.
6. **Budget sync model.** One system of record per field, visible source and last-synced time, conflict surface instead of silent drift.
7. **Deal checkpoints in the open.** Show the list of checkpoints to admins and to integrators. Consider requiring a suite at proposal. MetroNational has none on, so their data is hard to trace.
8. **Post-LOI lifecycle gap.** The same gap came up on the Crestpoint call: the space between signed LOI and executed lease. A "lease workflow" status on the deal, fed by an external system, solves it for both customers.
9. **MCP with write scopes** for deal status and notes, on a feature flag per agent.
10. **Lease diff summary agent** (start vs end of negotiation) and an auto-drafted lease summary for legal. Both came up independently from Brian and from Crestpoint.
11. **Onboarding trigger.** An event when a lease executes so MetroNational can open the tenant in MRI and tell marketing.
12. **Admin visibility.** Super admins see and control checkpoints. Brian did not know the list existed.

### Prototype changes to make before this demo
- Linked deal and Linked lease chips (Leases and Deal profile).
- A "lease workflow" timeline on the deal profile, labelled as external (MetroNav).
- Sync badge on Budgets: source, last synced, conflict state.
- A simple Integrations page: MetroNav, MRI, DocuSign, SharePoint, Prophia, with direction of data flow and status.
- A deal checkpoints settings view.
- Role presets on the overview (leasing, asset management, finance, legal).

## Risks and cautions
- Brian is new to MetroNav (Persona left the Friday before) and said his knowledge is "okay, not great". Confirm details with Harsha and Kimberly before promising anything.
- They said "I wouldn't get too caught up in the order of some of these things", so keep the demo flexible. Do not present their workflow back to them as fact.
- Do not give roadmap dates. Varsha promised an updated roadmap review.

## Follow-ups we owe them
- Roadmap review once finalized.
- The list of deal checkpoints and the super admin list (Frank, Anne, Marie, Sherilyn, Eric as of the call).
- Check whether a suite can be required at the proposal stage.
- MCP timing and write scope.

## Follow-ups they owe us
- Harsha's write-up of what the robot pushes and edits.
- Preferred first write actions.
