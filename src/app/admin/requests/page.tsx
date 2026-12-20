import { requireProfile } from "@/lib/auth";
import RequestList from "@/components/RequestList";

export default async function Requests() {
  await requireProfile("admin");
  return (<><h1>Edit requests</h1><RequestList /></>);
}
