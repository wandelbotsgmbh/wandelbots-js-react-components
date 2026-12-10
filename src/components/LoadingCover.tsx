import { cn } from "@wandelbots/hui"
import { lowerFirst } from "lodash-es"
import { useEffect, useState } from "react"
import { CircularProgress } from "../missing-in-hui/Progress"
import { Text, textVariants } from "../missing-in-hui/Text"
import { makeErrorMessage } from "./utils/errorHandling"

export const LoadingCover = (props: {
  message?: string
  error?: unknown
  softTimeout?: number
}) => {
  const softTimeout = props.softTimeout || 3000

  const [showSlowLoadingMessage, setShowSlowLoadingMessage] = useState(false)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setShowSlowLoadingMessage(true)
    }, softTimeout)

    return () => clearTimeout(timeout)
  })

  return (
    <div className="flex size-full flex-col items-center justify-center text-foreground">
      {props.error ? (
        <LoadingErrorMessage
          loadingMessage={props.message}
          error={props.error}
        />
      ) : (
        <>
          <CircularProgress className="mb-6" />
          {!!props.message && <Text variant="body1">{props.message}</Text>}
          <Text
            variant="body2"
            tone="secondary"
            className={cn(
              "mt-4",
              showSlowLoadingMessage ? "visible" : "invisible",
            )}
          >
            {"This is taking longer than expected..."}
          </Text>
        </>
      )}
    </div>
  )
}

export const LoadingErrorMessage = (props: {
  loadingMessage?: string
  error: unknown
}) => {
  const errorMessage = makeErrorMessage(props.error)
  const stack = props.error instanceof Error ? props.error.stack : null

  return (
    <div className="box-border flex max-h-full max-w-[min(100%,800px)] flex-col overflow-auto p-4 text-destructive">
      <Text variant="body1">
        {(props.loadingMessage
          ? `Error while ${lowerFirst(props.loadingMessage)} - `
          : "") + errorMessage}
      </Text>
      {stack && (
        <pre
          className={cn(
            textVariants({ variant: "body2" }),
            "mt-4 pb-12 [font-family:var(--wb-font-family-mono)] break-words whitespace-pre-wrap",
          )}
        >
          {stack}
        </pre>
      )}
    </div>
  )
}

export default LoadingCover
