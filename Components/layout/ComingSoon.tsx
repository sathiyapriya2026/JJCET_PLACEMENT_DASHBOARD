import { Card } from "@/Components/ui/Card";

export function ComingSoon({ items }: { items: string[] }) {
  return (
    <Card title="Coming next">
      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Card>
  );
}
