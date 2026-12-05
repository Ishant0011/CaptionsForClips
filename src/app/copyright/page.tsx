import { PolicyReview } from "@/components/PolicyReview";
import { PRIVATE_PAGE_ROBOTS } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Copyright", robots: PRIVATE_PAGE_ROBOTS };

export default function Page() {
  return <PolicyReview kind="copyright" />;
}
