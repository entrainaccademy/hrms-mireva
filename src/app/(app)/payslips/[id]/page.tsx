import { PayslipDetail } from "./payslip-detail";

export const instant = false;

export default async function PayslipDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PayslipDetail id={id} />;
}
