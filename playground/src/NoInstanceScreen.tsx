import { cn } from "@wandelbots/hui"
import type { ReactNode } from "react"
import { Card } from "../../src/missing-in-hui/Card"
import { Text } from "../../src/missing-in-hui/Text"

/** Shown when no NOVA instance is set: the playground has no mock mode */
export function NoInstanceScreen() {
  return (
    <div className="box-border flex h-full flex-col items-center justify-center p-6">
      <Card className="max-w-[720px] p-8">
        <div className="flex flex-col gap-4">
          <Text variant="h5" as="h1">
            No NOVA instance
          </Text>
          <Text>
            The playground works only with a real NOVA instance. Set one of
            these values, and then start the playground again:
          </Text>
          <ul className="m-0 pl-6">
            <li>
              <Text>
                <Code>NOVA_INSTANCE_URL</Code> in the environment, and{" "}
                <Code>NOVA_ACCESS_TOKEN</Code> for a cloud instance:
              </Text>
              <Code block>
                NOVA_INSTANCE_URL=http://&lt;ip&gt; pnpm playground
              </Code>
            </li>
            <li>
              <Text>
                <Code>WANDELAPI_BASE_URL=http://&lt;ip&gt;</Code> in{" "}
                <Code>.env.local</Code>
              </Text>
            </li>
          </ul>
          <Text tone="secondary">
            These are the same values as for the e2e tests. The cell is "cell";
            set <Code>CELL_ID</Code> for another cell.
          </Text>
        </div>
      </Card>
    </div>
  )
}

function Code({ children, block }: { children: ReactNode; block?: boolean }) {
  const Element = block ? "pre" : "code"
  return (
    <Element
      className={cn(
        "rounded-lg bg-background px-1 font-mono",
        block && "my-2 overflow-x-auto p-3",
      )}
    >
      {children}
    </Element>
  )
}
