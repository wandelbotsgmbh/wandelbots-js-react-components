import {
  buttonVariants,
  cn,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@wandelbots/hui"
import { Text } from "../../missing-in-hui/Text"

function getBaseUrl(): string {
  const currentUrl = window.location.href
  return currentUrl.substring(
    0,
    currentUrl.indexOf("/", currentUrl.indexOf("//") + 2),
  )
}

export type NoMotionGroupModalProps = {
  baseUrl: string
}

export function NoMotionGroupModal({
  baseUrl = getBaseUrl(),
  ...props
}: NoMotionGroupModalProps) {
  return (
    // No onClose: the modal stays until the cell has a motion group. HUI's
    // default width (xs, 444 px) is the width of the old MUI dialog.
    <Dialog open={true}>
      <DialogTitle>No motion group found</DialogTitle>

      <DialogContent className="mt-12 mb-6 text-center">
        <Text className="text-white">Found no devices to connect to.</Text>
        <Text className="text-white">
          Please ensure a motion group has been created.
        </Text>
      </DialogContent>

      <DialogActions>
        <div className="mx-auto mb-8 flex w-full max-w-[300px] flex-col items-center gap-4">
          <a
            href={`${baseUrl}/settings`}
            className={cn(
              buttonVariants({ variant: "primary" }),
              "w-full no-underline",
            )}
          >
            Go to settings app
          </a>
          <a
            href={`${baseUrl}`}
            className={cn(buttonVariants({ variant: "link" }), "text-xs")}
          >
            Back to Homescreen
          </a>
        </div>
      </DialogActions>
    </Dialog>
  )
}

export default NoMotionGroupModal
