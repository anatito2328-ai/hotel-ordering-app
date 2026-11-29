import PinGuard from "../../components/PinGuard";

export default function WaiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PinGuard
      role="waiter"
      title="🧑‍🍳 የአስተናጋጆች መግቢያ"
      subtitle="የአስተናጋጅ PIN ያስገቡ (ነባሪ፡ 4444)"
      defaultPin="4444"
    >
      {children}
    </PinGuard>
  );
}