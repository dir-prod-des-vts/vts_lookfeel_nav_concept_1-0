import * as React from "react"
import { answerPageQuestion, type AssistantScope } from "./answer"

/** A stable `answer` function for usePageChat. It always asks about the latest scope. */
export function usePageAnswer(scope: AssistantScope): (question: string) => Promise<string> {
  const ref = React.useRef(scope)
  ref.current = scope
  return React.useCallback((question: string) => answerPageQuestion(ref.current, question), [])
}
