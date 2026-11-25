import { redirect } from "next/navigation";
import { routes } from "@/config/routes";
import { isMonth } from "@/lib/billing";
export default async function Page({searchParams}:{searchParams:Promise<{mes?:string}>}) {
  const {mes}=await searchParams;
  redirect(routes.platform.admin.finance+(isMonth(mes)?"?mes="+mes:""));
}
