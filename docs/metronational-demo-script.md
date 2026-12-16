# MetroNational: demo script v7 (Dec 16 call) and pre-call changes

Internal only. Do not share with the customer.

**Sources:** the Jun 16 account review deck, the Jul 14 call "Understanding MetroNav", the Sep 30 Proposal AI deck, the Oct 16 prep, and the Dec 16 prep doc (Varsha). Figures below come from those decks. Verify them with Varsha before quoting.

**Prototype:** [vts_lookfeel_nav_concept_1-0](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/). Links open the deployed build, which only has what was last committed. A link marked *not built* needs the work in section 5.

## 1. The goal

Frank leaves with something he can take to his own team: one place to run a lease, fewer systems, less to maintain. Brian leaves feeling heard on the thing he is most frustrated about. Dennis leaves with no reason to block it.

**Rules for the room**
- **Never say replace, retire or compete.** Never offer to "connect MetroNav". Frank's own words, "reduce redundancy", carry the point for us.
- **Answer their three asks by showing, not by saying no.** Deal to lease link, proposal PDF, and creating deals and proposals. Section 3 maps each to a screen. Never promise a write API. The answer on the call is the one already agreed: not today, product is changing, updates are easier than creates.
- **Use their words.** One place per persona. Frictionless. No robot. No two answers to one question.
- **Be explicit about live, launching soon and further out.** The prep doc asks for this on every AI item. Anything in this prototype that is not in production is "what we are building".
- **Do not repeat the Oct 16 pattern.** That call was repeated API complaints. Brian asked for a working session. Do not open on APIs. Open on his workflow.

## 2. Who is in the room and what each one needs

| Person | Role and history | What they need from this call | What to highlight |
|---|---|---|---|
| **Frank Ortiz** | COO. Long-time champion. Takes internal heat for VTS. Wants consolidation, tech team buy-in, "reduce redundancy". On Jun 16 he was in the top users: 47 properties, 32 active days. | A story he can defend internally: fewer systems, one workflow, a visible roadmap. | The one-lease thread (beat 3), the Full overview view (beat 2), AI on the work (beat 5). Give him the closing line. |
| **Brian Robinson** | Data VP, Digital. Owns MetroNav now but his knowledge is "okay, not great". Frustrated by months of repeat calls. Most worried about write-back. Wanted a working session in October. | To be heard, not pitched. A clear answer on the write-back ask. A next step that is concrete. | His own quotes, the deal to lease link (beat 4), one budget (beat 4), the working session close. Do not ask him to defend MetroNav. |
| **Dennis Hall** | CTO. Among the largest detractors. Likely to join. | Control over data and no surprise risk. | Honest live versus later labels. Data model and linkage, not slogans. Do not overclaim. Ask him one question: "what would you need to see for this to be safe to run?" |
| **Kimberly Johnson, Harsha, Jack** | Kimberly is MetroNav product manager. Harsha is technical lead (28 active days in VTS). Jack is data lead. | A fair hearing of how MetroNav works today. | Ask them how each step works. Let them name gaps. Harsha is the best ally for the working session. |

**Our team:** Varsha (CSM), Molly, Nicole (now Product), Enrique (platform redesign, shares the presentation with Ted).

## 3. What the calls told us

1. **MetroNav exists because VTS stops at the LOI.** "It's not the end all be all because it's not the lease." (Jul 14)
2. **The requests from the Dec 16 prep and where each one lands in the demo.**
   - *Link executed VTS deals to ERP leases.* VTS cannot expose all of it by API. The answer we are working on is reconciliation and linkage screens: deal, abstracted lease, ERP lease. Show it as the **From deal** link and the lease page (beat 4). Not built in the prototype.
   - *API to retrieve the proposal PDF for a deal.* Possible, open to exploring. Show the proposal and its source document on the deal (beat 3). Say "we are exploring a way to get the PDF out" and nothing more specific.
   - *Write-back to create deals, add proposals, approve deals.* No for now. Maybe professional services. Show that the work happens in VTS so there is less to write back (beats 2 and 3).
3. **October's complaints still hold.** Unreliable bot integration, inconsistent read APIs, missing budget data and unclear relationships, a 403 on Deal Snapshot, a "Patch" option with no detail. Frank called a data feed from VTS to MetroNav the top priority and asked if VTS is the right solution. Nicole confirmed better data out is a committed roadmap item. Do not defend the old APIs. Say what is committed and that the data model work is part of it.
4. **AI is new to them.** No prior AI discussion. The agreed sequence: three AI pillars, analyst slide, connected data and context layer, model performance, then the live Asset Intelligence demo. Frame as "smart, different, outperforming". Proposal AI stats go in the live demo, not on their own slide.
5. **They already get value from Proposal AI.** Use it as proof. 511 proposals created manually by MetroNational users in the last twelve months, 51 fields captured on average, 440 percent more data, 92 percent time savings (Sep 30 deck). The hours figure in that deck is inconsistent (4 hours versus 51 hours for CBRE IM). Do not quote hours until Varsha confirms.
6. **Adoption is a strength and a gap.** 713 live deals, 47 properties (6.2M SF on the Dec 16 prep, 6.4M SF in the June deck). 57 percent of deals updated in the last 90 days. 76 percent went through Proposal. 81 percent of late stage and executed deals have proposal terms but only 53 percent have budgets. 83 percent of executed deals are approved. The budget gap lines up with Brian's "two answers to the same question".
7. **Data quality is a wedge.** 2,886 tenant records resolve to 1,753 unique tenants, and VTS found 265 parent relationships. That is the answer to "I don't know how to trace this back".

**Already in the prototype:** six persona views with a to-do list per person, each row with Ask VTS. Agent action buttons that run step by step in the chat. Sortable persona tables. Deal and lease Docs tabs with upload and a type per file. Deal tasks by stage with owners, newest first, and a lock on later stages while required tasks are open. An abstraction page with document viewer and AI chat.

**Caveat:** the Deal tag on Rolling leases and the Deals and leases card match by tenant and asset, not by a real link. Do not present it as the answer. Beat 4 replaces it.

## 4. Script (about 40 minutes, 7 beats)

The Dec 16 agenda also has the MetroNav questions, the AI slides, the roadmap and next steps. This script is the demo block. Cut beat 6, then beat 5, if short. Never cut beats 3 and 4.

### 1. Start with their questions (4 min)
**For Frank:** "You told us you want fewer systems. We built this around that."
**Ask, in order:**
- To Kimberly: "Walk us through what happens from inquiry to lease signed, and who uses which system at each step." The Dec 16 prep wants the process across Prophia, MetroNav and VTS.
- "Where does legal redlining happen, and where does tenant counsel get logged?"
Let them list the systems. Do not comment. Every system named is one the next beats shorten.
**Land:** "That is the list we will show on one record."

### 2. One home for each person (5 min)
Open each view: [Full overview](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-full), [Legal](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-legal), [Finance](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-finance), [Asset management](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-asset).
**Highlight for Frank:** the Full overview is a leadership view across all the teams.
**Highlight for Brian:** "Legal doesn't wanna go into VTS and then go somewhere else." Show Legal. Ask: "If this list lived here, what would still send them to another tab?"
**Highlight for Dennis:** every number is built from the deal, lease and space records. Click through a KPI to its source.
**Say:** "Each person starts on what needs them. Every row has Ask VTS."

### 3. The lease, from proposal to signature, on one deal (9 min)
Open [Pfizer, LOI](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/deals/hudson-yards?deal=d07&nav=expanded), then its [Documents tab](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/deals/hudson-yards?deal=d07&tab=documents&nav=expanded).
1. Show the proposal and the source document, then upload a file with **Upload**. This is the nearest answer to the proposal PDF ask: the PDF lives on the deal.
2. Open **Tasks**. Each stage adds tasks with an owning team: TI estimate, finance review, lease draft, redlines, e-signature, onboarding.
3. Advance the stage bar. Earlier tasks complete. New ones show as New. Later stages show a lock with the count of required tasks open. The deal can still move.
4. Open the Approval tab for who approved what. A full lease workflow with parallel steps and approvals routed by size is *not built*, see P0.
**Say:** "Same record from proposal to signature. Each team sees its step. Nobody retypes it into another system."
**Highlight for Frank:** this is the redundancy he wants gone.
**Highlight for Brian:** "I want to be able to do five before I do three." Show a later stage task done early.
**Ask Kimberly:** "Which steps do people skip or do out of order today?"
**For the creating deals ask:** "Deals and proposals start here, and Proposal AI fills in 51 fields from the LOI, so there is little to create from outside." That is the honest answer to write-back, and it uses the Sep 30 result.

### 4. The deal becomes the lease, and one budget (6 min)
Execute the deal. The lease and abstract are created with a **From deal** link (*not built*). Then show the [Leases page](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/leases/all?nav=expanded) and [Budgets](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/budgets/vts-tower?nav=expanded).
**Their quote:** "All we really need is a screen, which on the lease lets me pick which deal this was related to."
**Say:** "You should never have to pick. The lease knows where it came from, and so do the budget and the approvals."
**Highlight for Brian and Dennis:** this is the linkage request answered inside VTS: deal, abstracted lease, and the ERP lease reference as the third link. Say "we are building linkage and reconciliation screens". Do not say API.
**Highlight the gap:** 53 percent of late stage and executed deals have budgets. "One budget removes the second answer."
**Ask Dennis and Harsha:** "What identifier ties the ERP lease to the deal today?" Their answer is the data model we need.

### 5. AI on the work (6 min)
Show Deal monitor and Deal hygiene on the [Asset management view](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-asset) and [Legal view](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/dashboard/all?nav=expanded&pvView=pv-legal). Click an action button such as Draft outreach and let the chat work through its steps. Then the [abstraction page](https://dir-prod-des-vts.github.io/vts_lookfeel_nav_concept_1-0/#/abstraction/vts-tower?nav=expanded).
**Bridge to the Asset Intelligence demo:** this is where the AI slides finish and the live product starts. Label each item live, launching soon, or further out.
**Their quotes:** "Compare the diffs from beginning to end so we can highlight for leadership." and "Claude do some of this too."
**Highlight for Frank:** AI that works on the record, not in a side tool. Lease diff and lease summary are *not built*: call them "what we are building".
**Highlight for Dennis:** "The agents run on the same data as the work, with the steps visible."

### 6. Market and the tenant picture (4 min)
Short. Use only if Frank asks. 19 properties and 59 listings on VTS Market, 318 companies identified, 11K views. 29 listings live with no content, 21 smart avail spaces not on market. This is an easy win and a clean story for the leasing team, but it is not the post-LOI thread.

### 7. Close with a working session (3 min)
**Say to Brian:** "You asked for a working session. Let's do it with one real MetroNational lease, with Harsha and legal."
**Say to Frank:** "That gives you something concrete to take to your team."
**Say to Dennis:** "You decide what has to be true for you to be comfortable."
Agree one date. Roadmap review and next steps go on the agenda after this.

## 5. Changes before the call

### P0, build before the call
1. **Lease workflow on the deal profile (medium to large).** *Partly built as tasks with owners.* Lease stage after LOI with parallel steps, status and comments.
2. **Approvals routed by size and type (medium).** Extend the Approval tab: approvers change with deal size and type, with a comment trail.
3. **Deal becomes lease with a From deal link (small to medium).** Also shows the ERP lease reference as a placeholder field. Replaces the tenant and asset heuristic on Rolling leases and Deals and leases. This is the top item for Brian and Dennis.
4. **Versions, redlines and e-signature in Documents (medium).** Files are not saved and have no versions yet.
5. **TI step with estimate and budget impact (small to medium).**
6. **Lease diff and lease summary (medium).** Mock data is fine.
7. **Proposal source document on the deal (small).** Show the original LOI PDF next to the extracted fields. Supports the proposal PDF ask.

### P1
- Onboarding trigger on execution (tenant for accounting, notify marketing).
- Generic legal workflow for an NDA or service contract.
- Lease steps in persona views, such as "TI estimate due".
- Doc vault filing with a path like their SharePoint structure.
- Outside broker view, read only.
- A legacy style admin page for choosing required data per stage. Not built; required tasks cover it for now.

### P2
- Leases page dates disagree with months remaining in places.
- Demo data that looks like MetroNational: retail and office, outside broker firms, realistic sizes.
- NER vs budget market comparison.
- One-line description per persona view.

### Decide before building
- **How much is real versus mock?** Recommend clickable mock for P0 using existing data.
- **Deal to lease: one to one or one to many?** A lease can follow several deals. Ask in beat 4.
- **Rename two persona views?** "Portfolio management" and "Asset management" read like job titles. Proposed: "Portfolio" and "Operations". Not applied.
- **Who attends?** Dennis raises the stakes on integrations and data. Keep every answer true and uncommitted.

## 6. Likely questions

| They ask | Say |
|---|---|
| "Can you create deals, proposals and approvals from MetroNav?" (Brian) | "Not today. The product is changing a lot with the redesign and Asset Intelligence, and updates are easier than creates. Here is how little you would need to create from outside." Then show Proposal AI. |
| "Can you link an executed deal to our ERP lease?" | "We cannot expose all of it by API. We are building linkage and reconciliation screens: deal, abstracted lease, ERP lease." Show beat 4. |
| "Can we pull the proposal PDF?" | "Possible. We are exploring it." Show the PDF on the deal. |
| "Is VTS the right solution?" (Frank, Dennis) | "That is why we built this around what you told us: one place, no friction. What would you need to see?" |
| "Why is the data out of VTS unreliable?" | "That is a committed roadmap item. Nicole's team is working on the data model and relationships. We will bring the plan." Do not defend the old APIs. |
| "Is this replacing MetroNav?" | "We built this around what you told us you want. How would you want to evaluate it?" |
| "When will this ship?" | "We are building it now. We will bring dates to the roadmap review." |
| "Does it do X?" (not built) | "That is on the concept we are testing. How would your team use it?" Never say it exists. |
| "Is the AI live?" | Say which: live, launching soon, or further out. Never blur them. |

## 7. Cautions and follow-ups
- **Do not mislead.** "Concept" and "what we are building" are honest. Prototype data is mock, so say so when showing counts.
- **Brian is new to MetroNav.** Do not ask him to defend it. Ask Kimberly and Harsha how the steps work.
- **Do not criticize MetroNav or Persona.** Let them name the flaws.
- **Do not repeat October.** If the call turns into API complaints, say "let's put that on the working session agenda" and return to the screen.
- **Protect Frank.** He takes heat for VTS. Give him one thing to say upward.
- **No roadmap dates.** The roadmap review is still owed.

**We owe them:** roadmap review once finalized; the deal checkpoints list and the super admin list; whether a suite can be required at proposal; MCP timing and write scope; the data model and relationships plan for data out of VTS; an answer on the Deal Snapshot 403 and the "Patch" docs.
**Ask them for:** the lease workflow steps by team and deal type; one real lease to walk through; what the robot does today; who approves what at each size; what ties the ERP lease to a deal.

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
| Consolidation | Wants fewer systems and less redundancy (Dec 16 prep, not a verbatim quote) | Frank |
| Data feed priority | A data feed from VTS to MetroNav is the top priority (Oct 16 prep, paraphrase) | Frank |
