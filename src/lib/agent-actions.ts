// What the chat shows when someone runs an action from an agent card: a short list of steps that complete one by one,
// then a summary of what was done. These are scripted for the prototype.

export interface AgentAction {
  /** Shown as the user's message. */
  title: string
  steps: string[]
  /** Written once every step is done. Markdown bold is supported. */
  result: string
  followUps: string[]
}

interface Script {
  steps: (who: string) => string[]
  result: (who: string, n: number) => string
  followUps: string[]
}

const SCRIPTS: Record<string, Script> = {
  "Draft outreach": {
    steps: who => [`Reading recent activity on ${who}`, "Checking contact history and open questions", "Drafting a re-engagement email for each deal", "Saving drafts to each deal"],
    result: (who, n) => `I drafted ${n === 1 ? "an outreach email" : `${n} outreach emails`} for **${who}** and saved ${n === 1 ? "it" : "them"} as drafts on the deal. Nothing has been sent.`,
    followUps: ["Show me the drafts", "Send them to the deal leads", "Create follow-up tasks"],
  },
  "Plan recovery": {
    steps: who => [`Reviewing risk signals on ${who}`, "Comparing against competing buildings", "Modeling concessions that keep NER near budget", "Writing a recovery plan for each deal"],
    result: (who, n) => `I added a recovery plan to ${n === 1 ? "the deal" : `each of the ${n} deals`}: **${who}**. Each one lists the risk, the options and the NER impact.`,
    followUps: ["Show the recovery plans", "Create tasks from the plans", "Model the worst case"],
  },
  "Draft follow-ups": {
    steps: who => [`Checking where ${who} stand`, "Finding open items and next steps", "Drafting a follow-up for each", "Saving drafts and adding tasks"],
    result: (who, n) => `I drafted ${n === 1 ? "a follow-up" : `${n} follow-ups`} for **${who}** and added a task to review ${n === 1 ? "it" : "each"}. Nothing has been sent.`,
    followUps: ["Show me the drafts", "Send them now", "Remind me tomorrow"],
  },
  "Start renewals": {
    steps: who => [`Pulling lease terms for ${who}`, "Checking renewal options and notice dates", "Creating a renewal deal for each lease", "Assigning the deal leads"],
    result: (who, n) => `I opened ${n === 1 ? "a renewal deal" : `${n} renewal deals`} for **${who}**, linked to the existing ${n === 1 ? "lease" : "leases"} and assigned to the deal lead.`,
    followUps: ["Open the new deals", "Draft opening proposals", "Pull comps for the renewals"],
  },
  "Draft proposals": {
    steps: who => [`Reading renewal terms for ${who}`, "Pulling comps and budget NER", "Building an opening proposal", "Saving the proposals to each deal"],
    result: (who, n) => `I built ${n === 1 ? "an opening proposal" : `${n} opening proposals`} for **${who}**, priced against budget NER. They are saved as drafts.`,
    followUps: ["Show the proposals", "Model a lower rent", "Send for approval"],
  },
  "Draft notices": {
    steps: who => [`Reading the option and rights language for ${who}`, "Checking notice windows and deadlines", "Drafting a notice for each", "Saving to the lease documents"],
    result: (who, n) => `I drafted ${n === 1 ? "a notice" : `${n} notices`} for **${who}** and saved ${n === 1 ? "it" : "them"} with the lease documents for review.`,
    followUps: ["Show the notices", "Send to counsel", "Add the deadlines to reminders"],
  },
  "Draft updates": {
    steps: who => [`Comparing ${who} with similar past deals`, "Finding what usually moves them forward", "Drafting a status update for each", "Saving to the deals"],
    result: (who, n) => `I wrote ${n === 1 ? "a status update" : `${n} status updates`} for **${who}**, with the typical next step from similar deals.`,
    followUps: ["Show the updates", "Post them to the deals", "Nudge the deal leads"],
  },
  "Nudge leads": {
    steps: who => [`Finding the lead on each of ${who}`, "Checking when each deal was last updated", "Writing a short nudge", "Sending to the deal leads"],
    result: (who, n) => `I sent a nudge to the ${n === 1 ? "lead" : "leads"} on **${who}** asking for an update. I'll flag any deal that stays quiet for another week.`,
    followUps: ["Show what I sent", "Flag quiet deals again in 7 days", "Create tasks for the leads"],
  },
  "Close deals": {
    steps: who => [`Checking activity on ${who}`, "Confirming nothing is in flight", "Marking each deal closed", "Logging the reason on each deal"],
    result: (who, n) => `I closed ${n === 1 ? "the deal" : `${n} deals`}: **${who}**. Each one has a note saying it was closed as stale, and you can reopen it from the deal.`,
    followUps: ["Show the closed deals", "Undo", "Check for more stale deals"],
  },
  "Merge deals": {
    steps: who => [`Comparing the duplicate records for ${who}`, "Choosing the most complete record", "Moving tasks, documents and notes across", "Removing the duplicate"],
    result: (who, n) => `I merged ${n === 1 ? "the duplicate" : `${n} duplicates`} for **${who}**. Tasks, documents and notes are on the remaining deal.`,
    followUps: ["Open the merged deals", "Undo the merge", "Check for more duplicates"],
  },
  "Close out deals": {
    steps: who => [`Matching ${who} to their leases`, "Linking each deal to its lease", "Moving the deals to Executed", "Updating the records"],
    result: (who, n) => `I linked ${n === 1 ? "the deal" : `${n} deals`} to the lease and marked ${n === 1 ? "it" : "them"} Executed: **${who}**.`,
    followUps: ["Open the leases", "Undo", "Check for more"],
  },
}

/** Builds the scripted run for an agent button. `who` is the comma separated names from the card. Null for an unknown action. */
export function buildAgentAction(actionLabel: string, who: string): AgentAction | null {
  const script = SCRIPTS[actionLabel]
  if (!script) return null
  const names = who.trim() || "these deals"
  const n = who.trim() ? who.split(",").length : 0
  return {
    title: who.trim() ? `${actionLabel}: ${names}` : actionLabel,
    steps: script.steps(names),
    result: script.result(names, Math.max(n, 1)),
    followUps: script.followUps,
  }
}
