import Link from "next/link";
import ProfileForm from "@/components/ProfileForm";

export default function NewProfilePage() {
  return (
    <div className="mx-auto max-w-lg pt-4">
      <Link href="/" className="font-bold text-indigo-700">← Back</Link>
      <div className="card mt-3 p-6">
        <h1 className="mb-1 text-3xl font-black">Create your profile</h1>
        <p className="mb-5 text-indigo-900/70">A parent or guardian should help with this step.</p>
        <ProfileForm />
      </div>
    </div>
  );
}
