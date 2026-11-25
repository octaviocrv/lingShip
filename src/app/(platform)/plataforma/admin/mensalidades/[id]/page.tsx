import { notFound } from "next/navigation";
import { PlanPanel } from "@/features/platform/billing/plan-panel";
import { currentMonth,isMonth } from "@/lib/billing";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{mes?:string}>}) {
  const [{id},{mes}]=await Promise.all([params,searchParams]);
  if(!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return <PlanPanel studentId={id} month={isMonth(mes)?mes:currentMonth()}/>;
}
