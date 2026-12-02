import { Sparkles } from "lucide-react";

export function AiExplanationCard({
  explanation,
  recommendations,
}: {
  explanation: string;
  recommendations: string[];
}) {
  return (
    <section className="rounded-xl border border-[#cde6e0] bg-[#eef7f4] p-5">
      <h2 className="text-teal flex items-center gap-2 text-[16px] font-bold">
        <Sparkles className="size-4" />
        AI explanation
      </h2>
      <p className="text-ink-soft mt-3 text-[14.5px] leading-[1.6]">{explanation}</p>
      <h3 className="text-teal mt-4 text-[13.5px] font-bold">AI recommendations</h3>
      <ul className="text-ink-soft mt-2 list-disc space-y-1 pl-5 text-[13.5px] leading-[1.5]">
        {recommendations.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </section>
  );
}
