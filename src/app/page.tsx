import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentKid } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export default async function Home() {
  const kid = await getCurrentKid();
  if (kid) redirect("/subjects");

  return (
    <div className="grid gap-8 pt-6 md:grid-cols-2">
      <section className="flex flex-col justify-center gap-4">
        <h1 className="text-4xl font-black leading-tight text-indigo-900 sm:text-5xl">
          Learn. Play. <span className="text-pink-500">Wonder.</span>
        </h1>
        <p className="text-lg text-indigo-900/80">
          Quizzes on Science, Geography, Computers and Maths made just for you. Get hints, learn why an answer is
          right, and see how you are getting better.
        </p>
        <div className="flex flex-wrap gap-2 text-3xl" aria-hidden>
          <span>🔬</span><span>🌍</span><span>💻</span><span>🔢</span>
        </div>
      </section>

      <section className="card flex flex-col gap-5 p-6">
        <div>
          <h2 className="text-2xl font-black">Welcome back!</h2>
          <p className="text-indigo-900/70">Type your username to keep going.</p>
        </div>
        <LoginForm />
        <hr className="border-indigo-100" />
        <div>
          <h2 className="text-xl font-black">New here?</h2>
          <p className="mb-3 text-indigo-900/70">Ask a parent to help you make a profile. It only takes a minute.</p>
          <Link href="/profile/new" className="btn btn-ghost">Create my profile ✨</Link>
        </div>
      </section>
    </div>
  );
}
