import PinGuard from "../../components/PinGuard";

export default function KitchenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PinGuard
      role="kitchen"
      title="👨‍🍳 የኩሽና መግቢያ"
      subtitle="የኩሽና ሰራተኛ PIN ያስገቡ (ነባሪ፡ 2222)"
      defaultPin="2222"
    >
      {children}
    </PinGuard>
  );
}