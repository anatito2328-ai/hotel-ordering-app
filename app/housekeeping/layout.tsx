import PinGuard from "../../components/PinGuard";

export default function HousekeepingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PinGuard
      role="housekeeping"
      title="🧹 የጽዳት ክፍል መግቢያ"
      subtitle="የHousekeeping ሰራተኛ PIN ያስገቡ (ነባሪ፡ 3333)"
      defaultPin="3333"
    >
      {children}
    </PinGuard>
  );
}