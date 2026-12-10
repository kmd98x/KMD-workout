import { Suspense } from "react";
import { ConnectApproval } from "@/features/food/components/ConnectApproval";

export default function KoppelenPage() {
  return (
    <Suspense>
      <ConnectApproval />
    </Suspense>
  );
}
