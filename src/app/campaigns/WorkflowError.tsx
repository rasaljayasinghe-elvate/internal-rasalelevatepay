import Link from "next/link";

export default function WorkflowError({ operator }: { operator: boolean }) {
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      Couldn’t load these records. Try again later.{" "}
      {operator && <Link className="underline" href="/data-health">Check Data health</Link>}
    </p>
  );
}
